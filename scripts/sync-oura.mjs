import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";

export const agent = "FlexSpaceOura/1.0 (household analytics)";
export const endpoints = [
  "daily_sleep",
  "sleep",
  "daily_readiness",
  "daily_activity",
  "daily_spo2",
  "workout",
  "enhanced_tag",
];
const base = "https://api.ouraring.com";
const iso = (d) => d.toISOString().slice(0, 10);
export function shift(day, n) {
  return iso(new Date(Date.parse(day + "T12:00:00Z") + n * 86400000));
}
export function validDay(day) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    shift(day, 0) === day
  );
}
export function range(args) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const read = (k) =>
    args.find((v) => v.startsWith("--" + k + "="))?.split("=")[1];
  const days = Number(read("days") ?? 4),
    end = read("end") ?? today;
  if (!Number.isInteger(days) || days < 1 || days > 3650 || !validDay(end))
    throw Error("Invalid sync range");
  const start = read("start") ?? shift(end, 1 - days);
  if (
    !validDay(start) ||
    start > end ||
    end > today ||
    start < shift(end, -3649)
  )
    throw Error("Invalid date range");
  return { start, end };
}
const clean = (o) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));
export async function rotate(
  refresh,
  persist,
  request = fetch,
  env = process.env,
) {
  const res = await request(base + "/oauth/token", {
    method: "POST",
    redirect: "error",
    headers: { "User-Agent": agent },
    signal: AbortSignal.timeout(30000),
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refresh,
      client_id: env.OURA_CLIENT_ID,
      client_secret: env.OURA_CLIENT_SECRET,
    }),
  });
  if (!res.ok) throw Error("OAuth refresh HTTP " + res.status);
  const t = await res.json();
  if (typeof t.refresh_token !== "string" || !t.refresh_token)
    throw Error("OAuth response missing rotated token");
  await persist(t.refresh_token);
  if (typeof t.access_token !== "string" || !t.access_token)
    throw Error("OAuth response missing access token");
  return t.access_token;
}
async function readPages(endpoint, start, end, token) {
  const url = new URL(base + "/v2/usercollection/" + endpoint);
  url.search = new URLSearchParams({
    start_date: start,
    end_date: shift(end, 1),
  }).toString();
  const rows = [],
    seen = new Set();
  for (;;) {
    const res = await fetch(url, {
      headers: { "User-Agent": agent, Authorization: "Bearer " + token },
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw Error("HTTP " + res.status);
    const data = await res.json();
    if (!Array.isArray(data.data)) throw Error("Invalid API response");
    for (const item of data.data) {
      const day =
        endpoint === "enhanced_tag" ? (item.start_day ?? item.day) : item.day;
      if (day >= start && day <= end) rows.push({ ...item, day });
    }
    if (!data.next_token) return rows;
    if (seen.has(data.next_token)) throw Error("Repeated page token");
    seen.add(data.next_token);
    url.searchParams.set("next_token", data.next_token);
  }
}
export function normalize(endpoint, rows) {
  const days = new Map(),
    workouts = [];
  for (const r of rows) {
    if (!validDay(r.day)) continue;
    const d = days.get(r.day) ?? { day: r.day };
    days.set(r.day, d);
    if (endpoint === "daily_sleep")
      Object.assign(
        d,
        clean({
          sleep_score: r.score,
          sleep_contributors: r.contributors && clean(r.contributors),
        }),
      );
    if (endpoint === "daily_activity")
      Object.assign(
        d,
        clean({
          activity_score: r.score,
          steps: r.steps,
          active_calories: r.active_calories,
          activity_contributors: r.contributors && clean(r.contributors),
        }),
      );
    if (endpoint === "daily_readiness")
      Object.assign(
        d,
        clean({
          readiness_score: r.score,
          temperature_deviation: r.temperature_deviation,
          readiness_contributors: r.contributors && clean(r.contributors),
        }),
      );
    if (endpoint === "daily_spo2")
      Object.assign(d, clean({ spo2: r.spo2_percentage?.average }));
    if (
      endpoint === "sleep" &&
      r.type === "long_sleep" &&
      (!d.session_id || (r.total_sleep_duration ?? 0) > (d.total_sleep ?? 0))
    ) {
      days.set(
        r.day,
        clean({
          day: r.day,
          session_id: r.id,
          total_sleep: r.total_sleep_duration,
          deep_sleep: r.deep_sleep_duration,
          rem_sleep: r.rem_sleep_duration,
          light_sleep: r.light_sleep_duration,
          awake: r.awake_time,
          efficiency: r.efficiency,
          latency: r.latency,
          bedtime: r.bedtime_start,
          waketime: r.bedtime_end,
          hrv: r.average_hrv,
          rhr: r.lowest_heart_rate,
          hypnogram: r.sleep_phase_5_min,
        }),
      );
    }
    if (
      endpoint === "workout" &&
      typeof r.id === "string" &&
      !r.id.includes("/")
    ) {
      const duration =
        (Date.parse(r.end_datetime) - Date.parse(r.start_datetime)) / 1000;
      const w = clean({
        id: r.id,
        day: r.day,
        activity: r.activity,
        start_datetime: r.start_datetime,
        end_datetime: r.end_datetime,
        duration_sec:
          Number.isFinite(duration) && duration >= 0 ? duration : undefined,
        calories: r.calories,
        distance: r.distance,
        intensity: r.intensity,
      });
      workouts.push(w);
      (d.workouts ??= []).push(w);
    }
    if (endpoint === "enhanced_tag") {
      const name =
        r.custom_name ||
        r.tag_type_code?.replace(/^tag_/, "").replaceAll("_", " ");
      if (name) d.tags = [...new Set([...(d.tags ?? []), name])];
    }
  }
  return { days, workouts };
}
export async function collectChunk(start, end, read, save) {
  const errors = [],
    statuses = {},
    days = new Map(),
    workouts = [];
  for (const e of endpoints) {
    try {
      const result = normalize(e, await read(e, start, end));
      for (const [day, data] of result.days)
        days.set(day, { ...days.get(day), ...data });
      workouts.push(...result.workouts);
      statuses[e] = "ok";
    } catch (err) {
      const reason =
        /^(HTTP \d{3}|Invalid API response|Repeated page token)$/.test(
          err.message,
        )
          ? err.message
          : "Request failed";
      statuses[e] = "error";
      errors.push(e + " · " + reason);
    }
  }
  for (const daily of days.values()) {
    if (statuses.workout === "ok") daily.workouts ??= [];
    if (statuses.enhanced_tag === "ok") daily.tags ??= [];
  }
  await save(days, workouts);
  return { errors, statuses, days: days.size };
}
async function syncOwner(db, uid, initial, period) {
  const owner = db.collection("oura_users").doc(uid),
    secret = owner.collection("oura_secrets").doc("oauth"),
    meta = owner.collection("oura_meta").doc("sync_state");
  const lease = randomUUID(),
    now = Date.now();
  const refresh = await db.runTransaction(async (tx) => {
    const d = (await tx.get(secret)).data() ?? {};
    if (d.lock_until > now) throw Error("Another sync is running");
    tx.set(secret, { lease, lock_until: now + 3600000 }, { merge: true });
    return d.refresh_token || initial || "";
  });
  let count = 0;
  const errors = [],
    statuses = {};
  try {
    await meta.set(
      { last_attempt_at: FieldValue.serverTimestamp() },
      { merge: true },
    );
    if (!refresh) throw Error("Initial OAuth token missing");
    const token = await rotate(refresh, async (t) => {
      // Retry the same rotated credential on a transient Firestore write failure.
      for (let attempt = 0; ; attempt++) {
        try {
          await secret.set({ refresh_token: t }, { merge: true });
          return;
        } catch (error) {
          if (attempt === 3) throw error;
          await new Promise((done) => setTimeout(done, 500 * 2 ** attempt));
        }
      }
    });
    for (
      let start = period.start;
      start <= period.end;
      start = shift(start, 28)
    ) {
      const end = shift(start, 27) < period.end ? shift(start, 27) : period.end;
      const result = await collectChunk(
        start,
        end,
        (e, s, f) => readPages(e, s, f, token),
        async (days, workouts) => {
          const writes = [
            ...[...days].map(([id, v]) => [
              owner.collection("oura_daily").doc(id),
              v,
            ]),
            ...workouts.map((w) => [
              owner.collection("oura_workouts").doc(w.id),
              w,
            ]),
          ];
          for (let i = 0; i < writes.length; i += 400) {
            const batch = db.batch();
            for (const [ref, v] of writes.slice(i, i + 400))
              batch.set(ref, v, { merge: true });
            await batch.commit();
          }
        },
      );
      count += result.days;
      for (const [e, v] of Object.entries(result.statuses))
        if (statuses[e] !== "error") statuses[e] = v;
      errors.push(...result.errors.map((e) => start + " " + e));
    }
  } catch (err) {
    errors.push(
      /^(OAuth |Initial OAuth token missing)/.test(err.message)
        ? err.message
        : "Sync or database write failed",
    );
  }
  try {
    const status = !errors.length
      ? "ok"
      : Object.values(statuses).includes("ok")
        ? "partial"
        : "error";
    await meta.set(
      {
        status,
        errors,
        days_synced: count,
        endpoints: statuses,
        ...(status === "ok"
          ? { last_success_at: FieldValue.serverTimestamp() }
          : {}),
      },
      {
        mergeFields: [
          "status",
          "errors",
          "days_synced",
          "endpoints",
          ...(!errors.length ? ["last_success_at"] : []),
        ],
      },
    );
    if (errors.length) {
      console.error(errors.join("\n"));
      throw Error("Sync incomplete");
    }
  } finally {
    await db.runTransaction(async (tx) => {
      if ((await tx.get(secret)).get("lease") === lease)
        tx.set(
          secret,
          { lease: FieldValue.delete(), lock_until: FieldValue.delete() },
          { merge: true },
        );
    });
  }
}
export async function main(args) {
  const period = range(args),
    env = process.env;
  if (
    !env.OURA_CLIENT_ID ||
    !env.OURA_CLIENT_SECRET ||
    !env.FIREBASE_SERVICE_ACCOUNT_JSON
  )
    throw Error("Missing collector configuration");
  const uids = (env.OURA_OWNER_UIDS ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (
    !uids.length ||
    new Set(uids).size !== uids.length ||
    uids.some((u) => u.includes("/"))
  )
    throw Error("Configure distinct Firebase owner UIDs");
  const first = env.OURA_INITIAL_REFRESH_TOKEN?.trim();
  const tokens = first?.startsWith("{")
    ? JSON.parse(first)
    : uids.length === 1
      ? { [uids[0]]: first }
      : {};
  if (first && !first.startsWith("{") && uids.length > 1)
    throw Error("Use a UID-to-token JSON object for two rings");
  if (new Set(Object.values(tokens)).size !== Object.values(tokens).length)
    throw Error("Each ring requires separate authorization");
  const db = getFirestore(
    initializeApp({
      credential: cert(JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON)),
    }),
  );
  let failed = false;
  for (const uid of uids) {
    try {
      await syncOwner(db, uid, tokens[uid], period);
    } catch {
      console.error(
        "Owner sync incomplete; inspect owner sync state and configuration.",
      );
      failed = true;
    }
  }
  if (failed) throw Error("One or more syncs incomplete");
}
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch(() => {
    console.error(
      "Oura collector unsuccessful. Check configuration and sync status.",
    );
    process.exitCode = 1;
  });
