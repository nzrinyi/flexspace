import test from "node:test";
import assert from "node:assert/strict";
import { DateTime } from "luxon";
import { parse } from "./parsers/index.js";
import { facilities } from "../src/facilities.ts";
const d = DateTime.fromISO("2026-12-14", { zone: "America/Toronto" });
test("dated schedules and cancellations", () => {
  const html =
    "<h2>Dec 14 to Dec 26</h2><table><tr><th>Activity</th><th>Friday</th><th>Saturday</th></tr><tr><td>Lane Swim</td><td>10am–11am</td></tr><tr><td>Public Swim</td><td>10 a.m. to noon</td><td>1–3 pm Play Free</td></tr></table><p>Cancelled December 19</p>";
  const a = [...parse(html, facilities[0], d).values()];
  assert.equal(a.length, 4);
  assert.equal(a[1].isCancelled, true);
  assert.equal(a[3].isCancelled, false);
  assert.equal(a[3].isPlayFree, true);
  assert.equal(a[0].endTime, "12:00");
  assert.match(a[2].holidayWarning, /Christmas/);
  assert.equal(
    parse(
      html.replace("Dec 14", "Nov 14").replace("Dec 26", "Nov 26"),
      facilities[0],
      d,
    ).size,
    0,
  );
});
test("Central only across year boundary", () => {
  const a = [
    ...parse(
      "<h2>Dec 06 to Mar 13</h2><h3>Central - 2766 Lancaster Rd</h3><p>Friday 9:30 am</p><h3>West - Other</h3><p>Monday 10am</p>",
      facilities[4],
      d,
    ).values(),
  ];
  assert.equal(a.length, 3);
  assert.match(a[2].holidayWarning, /New Year/);
  assert.equal(a[0].endTime, "10:30");
});
test("holiday schedule replaces regular times and excludes wave swim from Play Free", () => {
  const table = (header, day, activity) =>
    "<h2>" +
    header +
    "</h2><table><tr><th>Activity</th><th>Friday</th><th>Saturday</th></tr><tr><td>" +
    activity +
    "</td><td></td><td>" +
    day +
    "</td></tr></table>";
  const a = [
    ...parse(
      table("Dec 14 to Jan 3", "10am to noon", "Public Swim (Warm Pool Only)") +
        table("Holiday Dec 25 to Dec 26", "2pm to 4pm Play Free", "Wave Swim"),
      facilities[2],
      d,
    ).values(),
  ];
  assert.equal(a.length, 3);
  assert.equal(a[1].holidayScheduleVerified, true);
  assert.equal(a[1].isPlayFree, false);
  assert.equal(a[1].startTime, "14:00");
});
import { centralSchedule } from "./parsers/starr.js";
test("Central dropdown with two Friday sessions", () => {
  const html = centralSchedule(`WINTER SESSION
2026-2027
Dec 06 to Mar 13
Please select a location...
Central - 2766 Lancaster Rd
West End- 1140 Morrison Dr
Orleans - 520 Lacolle Way
MONDAY
11:45 AM
WEDNESDAY
10:15 AM
THURSDAY
11:45 AM
FRIDAY
09:15 AM
10:30 AM
SPRING SESSION
2027
Mar 21 to Jun 19
Central - 2766 Lancaster Rd
MONDAY
10:00 AM`);
  assert.equal(parse(html, facilities[4], d).size, 15);
});
