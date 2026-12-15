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
