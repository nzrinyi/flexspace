import { norway } from "./providers/norway.js";
import { reconcileToday } from "./dayZero.js";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { official, actuals } from "./providers/canada.js";
import { meteo, weatherapi, openweather } from "./providers/models.js";
import { localDate, zone, shift } from "./providers/shared.js";
const now = new Date(),
  capturedAt = now.toISOString(),
  today = localDate(now);
const hour = now.toLocaleTimeString("en-GB", {
  timeZone: zone,
  hour: "2-digit",
  hourCycle: "h23",
});
const runSlot = process.env.RUN_SLOT || "manual";
const sources = {
  ec_official: () => official(now),
  openmeteo_gem: () => meteo("gem_seamless"),
  openmeteo_ecmwf: () => meteo("ecmwf_ifs025"),
  openmeteo_gfs: () => meteo("gfs_seamless"),
  met_norway: norway,
  openmeteo_icon: () => meteo("icon_seamless"),
  weatherapi: process.env.WEATHERAPI_KEY ? weatherapi : null,
  openweather: process.env.OPENWEATHER_API_KEY ? openweather : null,
};
const providers = {},
  days = Object.fromEntries(
    Array.from({ length: 7 }, (_, i) => [shift(today, i), {}]),
  );
let alerts = [];
const observations = actuals(today);
await Promise.all(
  Object.entries(sources).map(async ([id, load]) => {
    let status = "skipped",
      errorMessage = null,
      count = 0;
    if (load)
      try {
        const result = await load();
        if (result.alerts) alerts = result.alerts;
        for (const date of Object.keys(days)) {
          const value = result.days[date];
          if (Number.isFinite(value?.highC) || Number.isFinite(value?.lowC)) {
            days[date][id] = value;
            count++;
          }
        }
        if (!count) throw Error("No forecasts");
        status = "ok";
      } catch (e) {
        status = "error";
        errorMessage = /^(HTTP \d{3}|No forecasts)$/.test(e.message)
          ? e.message
          : e.name === "TimeoutError"
            ? "Timed out"
            : "Provider unavailable or invalid response";
      }
    providers[id] = { status, errorMessage, count };
    console.log(
      "::notice::" +
        id +
        " " +
        status +
        " · " +
        count +
        " days " +
        (errorMessage || ""),
    );
  }),
);
const records = await observations;
console.log(
  "::notice::Actuals " +
    records.map((r) => r.date + " " + r.source).join(", ") +
    " · alerts " +
    alerts.length,
);
const success = Object.values(providers).some((p) => p.status === "ok");
if (!process.argv.includes("--dry-run")) {
  const db = getFirestore(
    initializeApp({
      credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
    }),
  );
  const status = db.doc("weather_sync_status/latest");
  const base = today + "_" + hour;
  await db.runTransaction(async (tx) => {
    const prev = (await tx.get(status)).data();
    const exists = (await tx.get(db.doc("weather_snapshots/" + base))).exists;
    const history = await Promise.all(
      records.map((r) => tx.get(db.doc("weather_actuals/" + r.date))),
    );
    const prior = await tx.get(
      db
        .collection("weather_snapshots")
        .where("localDate", "==", today)
        .select("snapshotId", "capturedAt", "days." + today),
    );
    const historyToday = prior.docs
      .map((doc) => doc.data())
      .filter((s) => s.capturedAt < capturedAt)
      .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
    const corrected = reconcileToday(
      days[today],
      today,
      historyToday,
      providers.openweather.status === "ok",
    );
    console.log(
      `::notice::Today · OpenWeather blocks ${corrected.openweather?.blockCount ?? "unavailable"} · earlier totals ${!!corrected.openweather?.carriedForward} · EC earlier high ${!!corrected.ec_official?.highFromMorningSnapshot}`,
    );
    const snapshotId = exists ? base + "_" + now.getTime() : base;
    if (success)
      tx.create(db.doc("weather_snapshots/" + snapshotId), {
        snapshotId,
        capturedAt,
        localDate: today,
        runSlot,
        days: { ...days, [today]: corrected },
        alerts,
      });
    for (const [i, r] of records.entries()) {
      const rank = ["Open-Meteo estimate", "Ottawa CDA", "YOW"];
      if (rank.indexOf(history[i].data()?.source) > rank.indexOf(r.source))
        continue;
      tx.set(history[i].ref, { ...r, updatedAt: capturedAt });
    }
    tx.set(status, {
      lastAttempt: capturedAt,
      lastSyncedAt: success ? capturedAt : (prev?.lastSyncedAt ?? null),
      providers,
      actualCount: records.length,
    });
  });
}
if (!success) process.exitCode = 1;
