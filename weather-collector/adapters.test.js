import test from "node:test";
import assert from "node:assert/strict";
import { parseOfficial } from "./providers/canada.js";
import { blocks } from "./providers/models.js";
const now = new Date("2026-12-15T01:00Z");
test("evening forecasts pair next daytime and overnight and expire old alerts", () => {
  const forecasts = ["Monday night", "Tuesday", "Tuesday night"].map(
    (period, i) => ({
      period: { value: { en: period } },
      temperatures: { temperature: [{ value: { en: [2, 5, -3][i] } }] },
      textSummary: { en: "30 percent chance of snow" },
    }),
  );
  const { days, alerts } = parseOfficial(
    {
      forecastGroup: { forecasts },
      warnings: [
        { description: { en: "Watch" } },
        { expiryTime: { en: "2026-12-14" } },
      ],
    },
    now,
  );
  assert.equal(days["2026-12-14"].highC, null);
  assert.equal(days["2026-12-15"].highC, 5);
  assert.equal(days["2026-12-15"].lowC, -3);
  assert.equal(days["2026-12-15"].precipProb, 30);
  assert.equal(alerts.length, 1);
});
test("OpenWeather groups by Toronto date and sums 3h amounts", () => {
  const { days } = blocks(
    [0, 3, 6].map((hr, i) => ({
      dt: +now / 1000 + hr * 3600,
      main: { temp: i },
      pop: 0.5,
      rain: { "3h": 1 },
    })),
  );
  assert.equal(days["2026-12-14"].precipMm, 2);
  assert.equal(days["2026-12-15"].highC, 2);
});
import { reconcileToday } from "./dayZero.js";
test("EC amounts use range midpoints, prefer structured values and pair Tonight", () => {
  const forecasts = ["Today", "Tonight"].map((en, i) => ({
    period: { value: { en } },
    textSummary: {
      en: i
        ? "Snowfall amount 5 cm. Rainfall amount 10 mm."
        : "Amount 2 to 4 cm.",
    },
    precipitation: i
      ? { accumulation: { amount: { units: { en: "mm" }, value: { en: 8 } } } }
      : {},
    temperatures: { temperature: [{ value: { en: i ? -3 : 5 } }] },
  }));
  const d = parseOfficial({ forecastGroup: { forecasts } }, now).days[
    "2026-12-14"
  ];
  assert.equal(d.snowCm, 8);
  assert.equal(d.precipMm, 8);
  assert.equal(d.lowC, -3);
});
test("same-day reconciliation preserves the first forecast and uses current overnight low", () => {
  const today = "2026-12-14";
  const am = {
    highC: 6,
    lowC: -1,
    precipMm: 12,
    snowCm: 1,
    precipProb: 80,
    blockCount: 6,
  };
  const earlier = [
    {
      snapshotId: today + "_06",
      days: { [today]: { openweather: am, ec_official: am } },
    },
  ];
  const pm = {
    highC: 0,
    lowC: -4,
    precipMm: 0,
    precipProb: 0,
    snowCm: 0,
    blockCount: 2,
  };
  const d = {
    openweather: pm,
    ec_official: { ...pm, highC: null, snowCm: null },
  };
  const out = reconcileToday(d, today, earlier, true);
  assert.deepEqual(out.openweather, {
    ...am,
    lowC: -4,
    blockCount: 2,
    isPartialDay: true,
    carriedForward: true,
  });
  assert.equal(out.ec_official.highC, 6);
  assert.equal(out.ec_official.highFromMorningSnapshot, true);
  assert.equal(out.ec_official.snowCm, 1);
  assert.equal(out.ec_official.precipMm, 0);
  assert.equal(reconcileToday(d, today, [], true).ec_official.highC, null);
  assert.equal(
    reconcileToday({}, today, earlier, true).openweather.blockCount,
    0,
  );
  assert.equal(
    reconcileToday({ openweather: am }, today, [], true).openweather
      .isPartialDay,
    false,
  );
  assert.equal(
    reconcileToday(
      { openweather: { ...pm, blockCount: 5, highC: 8 } },
      today,
      earlier,
      true,
    ).openweather.highC,
    8,
  );
});

import { norwayDays } from "./providers/norway.js";
test("MET Norway avoids overlapping totals and splits six-hour forecasts at Ottawa midnight", () => {
  const period = (mm) => ({
    details: { precipitation_amount: mm, probability_of_precipitation: 60 },
    summary: { symbol_code: "heavysnow_night" },
  });
  const { days } = norwayDays([
    {
      time: "2026-12-15T02:00Z",
      data: {
        instant: { details: { air_temperature: 1 } },
        next_1_hours: period(1),
        next_6_hours: period(99),
      },
    },
    {
      time: "2026-12-15T03:00Z",
      data: {
        instant: { details: { air_temperature: -2 } },
        next_6_hours: period(6),
      },
    },
    {
      time: "2026-12-15T09:00Z",
      data: { instant: { details: { air_temperature: -4 } } },
    },
  ]);
  const d = days["2026-12-14"];
  assert.equal(d.highC, 1);
  assert.equal(d.lowC, -2);
  assert.equal(d.precipMm, 3);
  assert.equal(d.precipProb, 60);
  assert.equal(d.snowCm, null);
  assert.equal(d.condition, "Heavy snow");
  assert.equal(d.isPartialDay, true);
  assert.equal(days["2026-12-15"].precipMm, 4);
});
