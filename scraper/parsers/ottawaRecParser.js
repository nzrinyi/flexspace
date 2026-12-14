import { load } from "cheerio";
import { parse } from "./index.js";
import { dated, windowFor, slots } from "./dates.js";
import { holiday } from "../holidays.js";

export async function fetchOttRec() {
  const response = await fetch("https://data.ottrec.ca/export/latest.json", {
    headers: {
      "User-Agent": "LittleOutingsOttawa/1.0",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw Error("OttRec HTTP " + response.status);
  const data = await response.json();
  if (!Array.isArray(data.facility) || !Array.isArray(data.activity))
    throw Error("OttRec invalid export");
  return data;
}
const normalize = (s) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("&", " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const titles = new Map(
  [
    "Public Swim",
    "Leisure Swim",
    "Preschool Swim",
    "Wave Swim",
    "Public Swim (Wave Tank & Warm Pool)",
    "Public Swim (Warm Pool Only)",
    "Parent and Tot Skating",
    "Family Skating",
    "Public Skating",
  ].map((t) => [normalize(t), t]),
);
const category = (t) => (t.endsWith("Skating") ? "skating" : "swim");
function titleFor(row) {
  const name = normalize(row.name)
    .replace(/\bplay free\b/g, "")
    .trim()
    .replace(/ skate$/, " skating");
  if (/adult|lane swim|aquafit|hockey|18\+/i.test(row.rawActivity)) return;
  return titles.get(name);
}
function official(url) {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      ["ottawa.ca", "www.ottawa.ca"].includes(u.hostname)
    );
  } catch {
    return false;
  }
}
function notices(html) {
  if (!html) return [];
  const $ = load(html);
  $("br").replaceWith("\n");
  const items = $("li,p")
    .toArray()
    .filter((el) => !$(el).find("li,p").length);
  return (
    items.length
      ? items.map((el) => {
          const parents = $(el)
            .parents("li")
            .toArray()
            .reverse()
            .map((p) => $(p).clone().children("ul,ol,p").remove().end().text());
          return [...parents, $(el).text()].join(" ");
        })
      : [$("body").text()]
  )
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
const cancel = /cancelled|canceled|closed|no (?:public )?(?:swim|skat)/i;
function relevant(note, day, title, start, end) {
  const text = note
    .replace(
      /\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s*/gi,
      "",
    )
    .replace(/([A-Za-z]+) (\d{1,2}) and (\d{1,2})\b/g, "$1 $2 and $1 $3");
  const isoDates = text.match(/\d{4}-\d\d-\d\d/g);
  if (isoDates && !isoDates.includes(day.toISODate())) return false;
  const range = windowFor(text, day);
  if (range === -1 || (range === null && dated(text, day) === false))
    return false;
  if (
    /studio|gymnasium|sauna|lane swim|aquafit|adult skat|hockey|weight room|fitness|basketball|badminton|yoga|cardio|zumba|change room|parking|elevator/i.test(
      note,
    )
  )
    return false;
  if (/pool|swim/i.test(note) && category(title) === "skating") return false;
  if (/arena|rink|skat/i.test(note) && category(title) === "swim") return false;
  const activity = normalize(note).replace(/\bskate\b/g, "skating");
  if (
    /\b(swim|skating)\b/.test(activity) &&
    !activity.includes(
      normalize(title).split(" warm pool")[0].split(" wave tank")[0],
    )
  )
    return false;
  if (
    (/wave tank/i.test(note) && !title.includes("Wave Tank")) ||
    (/warm pool only/i.test(note) && !title.includes("Warm Pool Only"))
  )
    return false;
  const times = slots(note, false);
  return !times.length || times.some(([a, b]) => a < end && b > start);
}
function cancelled(note, start) {
  if (!cancel.test(note)) return false;
  const cutoff = note.match(
    /closed (?:at|from|after) (\d{1,2})(?::(\d{2}))?\s*([ap])/i,
  );
  if (!cutoff) return true;
  return (
    Number(start.replace(":", "")) >=
    ((+cutoff[1] % 12) + (/p/i.test(cutoff[3]) ? 12 : 0)) * 100 +
      Number(cutoff[2] || 0)
  );
}
const special = (r) =>
  /holiday|winter break|march break|christmas|new year/i.test(
    r.rawScheduleGroup + " " + r.rawSchedule,
  );
const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
export function recreation(data, f, today) {
  const events = new Map();
  const facilities = data.facility.filter((x) => official(x.url));
  const site =
    facilities.find(
      (x) =>
        new URL(x.url).pathname.split("/").filter(Boolean).pop() ===
        f.facilityId,
    ) ??
    facilities.find((x) => normalize(x.name) === normalize(f.facilityName));
  if (!site) return events;
  const rows = data.activity.filter((x) => x.facilityUrl === site.url);
  const cache = new Map();
  function get(id) {
    if (!id) return [];
    if (!cache.has(id))
      cache.set(id, notices(data.html?.find((x) => x.id === id)?.html));
    return cache.get(id);
  }
  const base = [
    ...get(site.notificationsHtmlId),
    ...get(site.specialHoursHtmlId),
  ];
  for (let i = 0; i < 21; i++) {
    const day = today
        .setZone("America/Toronto")
        .startOf("day")
        .plus({ days: i }),
      date = day.toISODate();
    const active = rows.filter((r) => r.startDate <= date && r.endDate >= date);
    for (const kind of ["swim", "skating"]) {
      if (kind === "skating" && f.facilityId !== "st-laurent-complex") continue;
      const pool = active.filter((r) =>
        kind === "swim" ? /swim/i.test(r.name) : /skat/i.test(r.name),
      );
      const holidayRows = pool.filter(special);
      const weekly = holidayRows.length ? holidayRows : pool;
      const exact = weekly.filter((r) => r.weekday === date);
      const selected = exact.length
        ? exact
        : weekly.filter(
            (r) => normalize(r.weekday) === day.toFormat("cccc").toLowerCase(),
          );
      for (const r of selected) {
        const title = titleFor(r);
        if (!title || category(title) !== kind) continue;
        const { startTime, endTime } = r;
        if (
          !clock.test(startTime) ||
          !clock.test(endTime) ||
          endTime <= startTime
        )
          continue;
        const iso = (t) =>
          day
            .set({ hour: +t.slice(0, 2), minute: +t.slice(3) })
            .toISO({ suppressMilliseconds: true });
        const raw = [r.rawActivity, r.rawTime].join(" ");
        const noticesForSlot = [
          ...get(r.exceptionsHtmlId),
          ...base,
          ...(cancel.test(raw) ? [raw] : []),
        ].filter((n) => relevant(n, day, title, startTime, endTime));
        const notes = noticesForSlot.filter(
          (n, i) =>
            noticesForSlot.findIndex((x) => normalize(x) === normalize(n)) ===
            i,
        );
        const fest = holiday(day),
          verified = !!fest && (special(r) || r.weekday === date);
        const id = [
          f.facilityId,
          date,
          startTime.replace(":", ""),
          title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/-$/, ""),
        ].join("_");
        events.set(id, {
          ...f,
          title,
          category: kind,
          date,
          startTime,
          endTime,
          startIso: iso(startTime),
          endIso: iso(endTime),
          sourceUrl: site.url,
          reservationRequired: r.reservationRequired === true,
          isPlayFree:
            title !== "Wave Swim" &&
            (/play free/i.test(raw) ||
              (day.weekday === 6 && /^(Public|Family) /.test(title))),
          isCancelled: notes.some((n) => cancelled(n, startTime)),
          notes: notes.join(" · "),
          holidayWarning:
            fest && !verified ? fest + " - Verify holiday hours" : null,
          holidayScheduleVerified: verified,
        });
      }
    }
  }
  return events;
}
// Accept a copied tab-separated table or rows of ISO date, title and time range.
// Never navigate to links or execute markup from a pasted schedule.
export function quickImport(input, facility, today) {
  if (facility.category !== "swim" || input.length > 40000)
    throw Error("Invalid schedule input");
  if (/<table\b/i.test(input)) return parse(input, facility, today);
  const esc = (s) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  let html = "",
    rows = "";
  for (const line of input.trim().split(/\r?\n/)) {
    const dated = line.match(
      /^(\d{4}-\d\d-\d\d)\s+(.+?)\s+(\d{1,2}(?::\d\d)?\s*(?:[ap]\.?m\.?)?\s*(?:to|[-–—]).+)$/i,
    );
    if (dated) {
      const date = today.constructor.fromISO(dated[1], {
        zone: today.zoneName,
      });
      if (!date.isValid) throw Error("Invalid import date");
      html +=
        "<table><caption>" +
        date.toFormat("MMMM d, yyyy") +
        "</caption><tr><td>" +
        esc(dated[2]) +
        "</td><td>" +
        esc(dated[3]) +
        "</td></tr></table>";
    } else if (line.includes("\t"))
      rows +=
        "<tr>" +
        line
          .split("\t")
          .map((x) => "<td>" + esc(x) + "</td>")
          .join("") +
        "</tr>";
    else if (line.trim()) {
      if (rows) html += "<table>" + rows + "</table>";
      rows = "";
      html += "<h2>" + esc(line) + "</h2>";
    }
  }
  return parse(html + "<table>" + rows + "</table>", facility, today);
}
