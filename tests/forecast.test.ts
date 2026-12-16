import assert from "node:assert/strict";
import test from "node:test";
import {
  outliers,
  scores,
  stats,
  type Snapshot,
} from "../src/weather/analysis";
const day = "2026-12-16";
const forecast = {
  highC: 4,
  lowC: -3,
  snowCm: 0,
  precipProb: 80,
  precipMm: 2,
  condition: "Rain",
};
const actual = { ...forecast, date: day, source: "YOW", highC: 3, snowCm: 1 };
const snapshot = (hour: number, highC: number) =>
  ({
    snapshotId: "id" + hour,
    localDate: "2026-12-15",
    capturedAt: "2026-12-15T" + hour + ":00:00Z",
    runSlot: "manual",
    alerts: [],
    days: { [day]: { openmeteo_gem: { ...forecast, highC } } },
  }) satisfies Snapshot;
test("Forecast stats skip missing measurements and mark median and snow outliers", () => {
  const third = { ...forecast, highC: 7, snowCm: 1 };
  const forecasts = { a: forecast, b: { ...forecast, lowC: null }, c: third };
  assert.deepEqual(outliers(forecasts, third), ["High", "Snow"]);
  assert.equal(stats(forecasts, "lowC").avg, -3);
});
test("Accuracy uses local dates and one latest snapshot per forecast day", () => {
  const history = [snapshot(21, 4), snapshot(11, 12)];
  const [row] = scores(history, [actual], 1, 7, "2026-12-17");
  assert.equal(row.count, 1);
  assert.equal(row.high, 1);
  assert.equal(row.low, 0);
  assert.equal(row.snow, 0);
  assert.equal(row.precip, 100);
  assert.equal(scores(history, [actual], 3, 7, "2026-12-17").length, 0);
  assert.equal(scores(history, [actual], 1, 7, "2026-12-29").length, 0);
});
import { comparisonDay, weeklyWatch } from "../src/weather/watch";
test("partial forecasts stay visible in snapshots but outside consensus", () => {
  const s: Snapshot = { ...snapshot(11, 4), localDate: day };
  s.days[day].openweather = { ...forecast, isPartialDay: true, highC: -10 };
  s.days[day].ec_official = { ...forecast, highC: null };
  assert.deepEqual(Object.keys(comparisonDay(s, day)), ["openmeteo_gem"]);
  assert.equal(Object.keys(s.days[day]).length, 3);
});
test("watch priority and thresholds", () => {
  const s: Snapshot = snapshot(11, 4);
  const pair = (highC: number, lowC: number, snowCm = 0) => {
    const f = { ...forecast, highC, lowC, snowCm };
    return { a: f, b: f };
  };
  const kinds = () => weeklyWatch(s, day).notes.map((n) => n.kind);
  s.days[day] = pair(2, -3);
  s.days["2026-12-17"] = pair(-6, -18, 5);
  assert.deepEqual(kinds(), ["freeze", "snow"]);
  s.days[day] = pair(-4, -6);
  assert.deepEqual(kinds(), ["snow", "cold"]);
  delete s.days["2026-12-17"];
  assert.deepEqual(kinds(), ["calm"]);
  s.days[day].b = { ...forecast, highC: -10, lowC: -11 };
  assert.deepEqual(kinds(), ["split"]);
  s.days[day] = pair(0, -3);
  assert.match(weeklyWatch(s, day).notes[0].text, /ice risk/);
});

import { weatherFormatter } from "../src/weather/analysis";
test("EWO rounds for display only and supports one decimal place", () => {
  const whole = weatherFormatter(),
    precise = weatherFormatter(true);
  assert.equal(whole(-0.4), "0°");
  assert.equal(whole(2.5, " mm"), "3 mm");
  assert.equal(precise(-0.04), "0.0°");
  assert.equal(precise(-2.55), "-2.6°");
  assert.equal(precise(65, "%"), "65.0%");
  assert.equal(whole(null), "—");
});
