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
