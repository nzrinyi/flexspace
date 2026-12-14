import { load } from "cheerio";
import { holiday } from "../holidays.js";
import { windowFor, dated, slots } from "./dates.js";
const cancel = /cancel|closed|no swim|no class/i;
const day = /\b(mon|tue|wed|thu|fri|sat|sun)/i;
function matchActivity(s, splash, skating) {
  if (/lane|adult|senior|women|fitness|hockey|18\+/i.test(s)) return;
  if (skating) {
    const skate = s.match(
      /\b(parent\s+(?:and|&)\s+tot|public|family) skating\b/i,
    );
    if (skate)
      return /^parent/i.test(skate[1])
        ? "Parent and Tot Skating"
        : /^public/i.test(skate[1])
          ? "Public Skating"
          : "Family Skating";
  }
  const match = s.match(
    splash
      ? /\b(public|wave) swim\b/i
      : /\b(public|leisure|pre-?school) swim\b/i,
  );
  if (!match) return;
  const name = match[1].toLowerCase().replace("-", "");
  return (
    name[0].toUpperCase() +
    name.slice(1) +
    " Swim" +
    (/warm pool/i.test(s)
      ? /wave tank/i.test(s)
        ? " (Wave Tank & Warm Pool)"
        : " (Warm Pool Only)"
      : "")
  );
}
export function parse(html, facility, today) {
  const $ = load(html),
    gym = facility.category === "gymnastics",
    splash = facility.facilityId === "splash-wave-pool";
  const activity = (s) =>
    matchActivity(s, splash, facility.facilityId === "st-laurent-complex");
  $("script,style,nav,footer").remove();
  $("br").replaceWith("\n");
  const read = (e) => $(e).text().replace(/\s+/g, " ").trim();
  const tables = [],
    lines = [];
  $("body *").each((_, el) => {
    if ($(el).parents("table").length) return;
    if (el.name === "table") {
      const rows = $(el)
        .find("tr")
        .toArray()
        .map((r) => $(r).children("th,td").toArray().map(read));
      tables.push({
        headers: [
          ...lines,
          read($(el).find("caption")),
          ...rows.filter((r) => r.length === 1).map((r) => r[0]),
        ],
        rows,
      });
    }
    if (
      /^(h[1-6]|p|li|address|strong|div|section)$/.test(el.name) &&
      !$(el).find("table,p,div,h1,h2,h3,h4,li").length
    )
      lines.push(read(el));
  });
  const events = new Map();
  for (let i = 0; i < 21; i++) {
    const d = today.plus({ days: i }),
      date = d.toISODate(),
      weekday = d.toFormat("ccc").toLowerCase(),
      fest = holiday(d);
    const matches = (s) => s.match(day)?.[1].toLowerCase() === weekday;
    const candidates = [];
    function add(title, cell, context, span, header, exception = "") {
      const note =
        exception ||
        (cancel.test(context) && dated(context, d) !== false ? context : "");
      for (const [startTime, endTime] of slots(cell, gym)) {
        const iso = (t) =>
          d
            .set({ hour: +t.slice(0, 2), minute: +t.slice(3) })
            .toISO({ suppressMilliseconds: true });
        const verified =
          !!fest &&
          !gym &&
          (/holiday|winter break|christmas|new year/i.test(header) ||
            span === 0);
        const id = [
          facility.facilityId,
          date,
          startTime.replace(":", ""),
          title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/-$/, ""),
        ].join("_");
        candidates.push({
          span,
          id,
          event: {
            ...facility,
            category: title.endsWith("Skating") ? "skating" : facility.category,
            title,
            date,
            startTime,
            endTime,
            startIso: iso(startTime),
            endIso: iso(endTime),
            isPlayFree:
              !gym &&
              (weekday === "sat" || title.endsWith("Skating")) &&
              !/^Wave/.test(title) &&
              /play free/i.test(context),
            isCancelled: !!note,
            notes:
              note ||
              (gym ? "Ages 1–5. Check supervision and fees with Starr." : ""),
            holidayScheduleVerified: verified,
            holidayWarning:
              fest && !verified ? fest + " - Verify holiday hours" : null,
          },
        });
      }
    }
    const scope = (list) =>
      [...list]
        .reverse()
        .find(
          (x) =>
            !cancel.test(x) &&
            (windowFor(x, d) !== null || (!gym && dated(x, d) !== null)),
        ) || "";
    const central = (list) =>
      /2766\s+Lancaster/i.test(
        [...list]
          .reverse()
          .find((x) =>
            /2766 Lancaster|\b(west|east|central|orleans|nepean|kanata)\s*[-–:]/i.test(
              x,
            ),
          ) || "",
      );
    const best = new Map();
    const kind = (title) => (title.endsWith("Skating") ? "skating" : "swim");
    function record(title, span) {
      best.set(kind(title), Math.min(best.get(kind(title)) ?? Infinity, span));
    }
    for (const { headers, rows } of tables) {
      if (gym && !central(headers)) continue;
      const grid =
        rows.find(
          (r) =>
            r.filter((x) => day.test(x)).length >= 1 &&
            !activity(r[0] || "") &&
            !r.some((x) => slots(x, false).length),
        ) || [];
      const datedGrid = grid.some((x) => dated(x, d) !== null);
      const col = grid.findIndex((x) => (datedGrid ? dated(x, d) : matches(x)));
      if (datedGrid && col < 0) continue;
      const header = scope(headers),
        span = datedGrid
          ? 0
          : (windowFor(header, d) ?? (dated(header, d) ? 0 : -1));
      if (span < 0) continue;
      const columns =
        rows.find((r) => r.some((x) => activity(x, splash))) || [];
      if (
        !gym &&
        !grid.length &&
        columns.filter((x) => activity(x, splash)).length
      ) {
        for (const r of rows) {
          if (!matches(r[0] || "") || dated(r[0], d) === false) continue;
          columns.forEach((x, k) => {
            const title = activity(x, splash);
            if (title && r[k]) {
              record(title, span);
              add(title, r[k], x + " " + r[k], span, header);
            }
          });
        }
      }
      const exceptions = [...lines, ...rows.map((r) => r.join(" "))].filter(
        (x) => cancel.test(x) && dated(x, d),
      );
      for (const r of rows) {
        const label = r[0] || "",
          row = r.join(" ");
        const title = gym ? "Drop-in Playtime" : activity(label, splash);
        if (!title || r === grid) continue;
        record(title, span);
        const cell =
          col >= 0
            ? r[col + Number(grid.length < r.length)]
            : matches(label) || span === 0
              ? row
              : "";
        if (!cell) continue;
        const exception = exceptions.find(
          (x) => !activity(x, splash) || activity(x, splash) === title,
        );
        add(
          title,
          cell,
          label + " " + (grid[col] || "") + " " + cell,
          span,
          header,
          exception,
        );
      }
    }
    if (gym)
      lines.forEach((line, j) => {
        const prev = lines.slice(0, j + 1),
          header = scope(prev),
          span = windowFor(header, d);
        if (!central(prev) || span == null || span < 0 || !matches(line))
          return;
        const cell = slots(line, true).length ? line : lines[j + 1] || "";
        if (cell !== line && day.test(cell)) return;
        add("Drop-in Playtime", cell, line + " " + cell, span, header);
      });
    for (const x of candidates)
      if (gym || x.span === best.get(x.event.category))
        events.set(x.id, x.event);
  }
  return events;
}
