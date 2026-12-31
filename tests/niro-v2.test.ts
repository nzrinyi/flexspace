import test from "node:test";
import assert from "node:assert/strict";
import {
  estimate,
  stations,
  observations,
  activity,
  freshness,
} from "../src/niroModel";
import { evaluate } from "../weather-collector/vehicleAlerts.js";
test("charge gaps, unavailable values, tariffs and taper", () => {
  const ac = stations[0],
    dc = stations[1];
  for (const n of [80, 90, NaN, -1])
    assert.equal(estimate(ac, n, 80, 64.8), null);
  assert.equal(estimate(ac, 10, 80, null), null);
  assert.equal(estimate({ ...ac, power: null }, 10, 80, 64.8)?.cost, null);
  assert.equal(estimate({ ...ac, rate: null }, 10, 80, 64.8)?.cost, null);
  assert.equal(
    estimate(
      { ...ac, unit: "session", rate: 2, minimum: 5, fee: 1, tax: 10 },
      10,
      80,
      64.8,
    )?.cost,
    5.5,
  );
  const minute = estimate(stations[2], 10, 80, 64.8)!;
  assert.equal(minute.cost, minute.hours! * 60 * 0.54);
  assert.ok(
    estimate(dc, 80, 90, 64.8)!.hours! > estimate(dc, 70, 80, 64.8)!.hours!,
  );
  assert.ok(
    Math.abs(estimate(dc, 0, 50, 100)!.cost! - (50 / 0.95) * 0.6) < 1e-8,
  );
});
test("source time filtering, gaps, zero and odometer resets", () => {
  const rows = [
    [2, 0],
    [2, 0],
    [5, null],
    [90, 10],
    [91, 3],
    [92, 4],
  ].map(([t, n]) => ({ last_updated_at: { toMillis: () => t }, odometer: n }));
  const p = observations(rows, "odometer", 2, 91);
  assert.deepEqual(
    p.map((r) => r.value),
    [0, 10, 3],
  );
  assert.deepEqual(activity(p), [{ from: 2, to: 90, km: 10 }]);
  assert.equal(freshness(NaN, 100), "Vehicle data unavailable");
  assert.match(freshness(0, 7200000), /2 hr/);
});
test("alert crossings require opted-in, fresh and distinct readings outside quiet hours", () => {
  const n = 1e9,
    data = {
      last_updated_at: { toMillis: () => n },
      ev_battery_percentage: 80,
    },
    prior = { time: n - 1000, above: false, target: 80 },
    settings = { from: 22, to: 7, target: true };
  assert.equal(evaluate(settings, data, prior, 80, n, 12).messages.length, 1);
  assert.equal(evaluate(settings, data, prior, 80, n, 23).messages.length, 0);
  assert.equal(
    evaluate({ ...settings, target: false }, data, prior, 80, n, 12).messages
      .length,
    0,
  );
  assert.equal(
    evaluate(settings, data, { ...prior, targetSent: n - 1 }, 80, n, 12)
      .messages.length,
    0,
  );
  assert.equal(evaluate(settings, data, prior, 80, n + 3600000, 12), null);
  assert.equal(evaluate(settings, data, { time: n }, 80, n, 12), null);
});
test("overdue reports notify once outside quiet hours", () => {
  const time = 100000000,
    now = time + 7 * 3600000,
    s = { staleHours: 6, from: 22, to: 7 },
    d = { last_updated_at: { toMillis: () => time } };
  const first = evaluate(s, d, {}, 80, now, 10);
  assert.equal(first.messages.length, 1);
  assert.equal(evaluate(s, d, first.state, 80, now, 10), null);
  assert.equal(evaluate(s, d, {}, 80, now, 23), null);
});
