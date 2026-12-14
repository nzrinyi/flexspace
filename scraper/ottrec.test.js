import test from "node:test";
import assert from "node:assert/strict";
import { DateTime } from "luxon";
import { facilities } from "../src/facilities.ts";
import { recreation, fetchOttRec } from "./parsers/ottawaRecParser.js";
const today = DateTime.fromISO("2026-12-14", { zone: "America/Toronto" });
function exportRows(rows, html = [], site = {}) {
  const url = site.url || facilities[0].sourceUrl;
  return {
    facility: [{ url, ...site }],
    activity: rows.map((r) => ({
      facilityUrl: url,
      name: "public swim",
      startDate: "2026-12-14",
      endDate: "2027-01-10",
      weekday: "tuesday",
      startTime: "16:30",
      endTime: "21:00",
      ...r,
    })),
    html: html.map((html, i) => ({ id: i + 1, html })),
  };
}
const expand = (data) => [...recreation(data, facilities[0], today).values()];
test("OttRec date windows replace only the affected category and respect 21-day limit", () => {
  const a = expand(
    exportRows([
      {},
      { name: "public skate" },
      {
        name: "leisure swim",
        rawScheduleGroup: "Winter Break",
        startDate: "2026-12-21",
        endDate: "2026-12-27",
        weekday: "2026-12-22",
      },
    ]),
  );
  assert.equal(a.length, 6);
  assert.deepEqual(
    a.filter((e) => e.date === "2026-12-22").map((e) => e.title),
    ["Leisure Swim", "Public Skating"],
  );
  assert.equal(a[0].startIso, "2026-12-15T16:30:00-05:00");
});
test("nested exceptions apply only to matching sessions and ignore unrelated closures", () => {
  const a = expand(
    exportRows(
      [
        { name: "public swim - wave tank and warm pool", exceptionsHtmlId: 1 },
        { name: "public swim - warm pool only", exceptionsHtmlId: 1 },
        { name: "family skate" },
      ],
      [
        "<ul><li><strong>Tuesday, December 15</strong><ul><li>Public swim – wave tank and warm pool, 4:30 to 9 pm, cancelled.</li></ul></li></ul>",
        "<li>December 14 to 18 Dance Studio closed</li>",
      ],
      { specialHoursHtmlId: 2 },
    ),
  );
  assert.equal(a.filter((e) => e.isCancelled).length, 1);
  assert.match(a[0].notes, /December 15.*cancelled/);
  assert.equal(a[0].title, "Public Swim (Wave Tank & Warm Pool)");
});
test("activity allowlist, official URL fallback, free and reservation flags", () => {
  const site = {
    name: "St. Laurent Complex",
    url: "https://ottawa.ca/en/st-laurent",
  };
  const a = expand(
    exportRows(
      [
        "family skate",
        "parent and tot skating",
        "adult skating",
        "lane swim",
        "wave swim",
        "pick-up hockey",
        "aquafit",
        "adult swim",
        "public swim",
      ].map((name) => ({
        name,
        weekday: "2026-12-19",
        reservationRequired: true,
        rawTime: "Play Free",
      })),
      [],
      site,
    ),
  );
  assert.equal(a.length, 4);
  assert.ok(
    a.every(
      (e) =>
        e.sourceUrl === site.url &&
        e.reservationRequired &&
        e.isPlayFree === (e.title !== "Wave Swim"),
    ),
  );
  assert.equal(expand(exportRows([])).length, 0);
  assert.equal(
    recreation(
      exportRows([{ name: "family skate" }], [], {
        url: facilities[1].sourceUrl,
      }),
      facilities[1],
      today,
    ).size,
    0,
  );
});
test("OttRec rejects a failed response and malformed payload", async (t) => {
  const stub = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("", { status: 503 }),
  );
  await assert.rejects(fetchOttRec(), /HTTP 503/);
  stub.mock.mockImplementation(async () => Response.json({}));
  await assert.rejects(fetchOttRec(), /invalid export/);
});
