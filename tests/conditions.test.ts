import assert from "node:assert/strict";
import test from "node:test";
import { airLevel, windLevel, reminders } from "../src/outingsConditions";
test("Outing alerts use Ottawa seasons and combine precipitation with temperature", () => {
  assert.deepEqual(reminders("2026-12-14", 1, 0, 0, 10, 0), []);
  assert.deepEqual(reminders("2026-12-14", 6, 3, 1, 70, 0), [
    "Precipitation expected",
    "Unusually warm",
  ]);
  assert.deepEqual(reminders("2026-07-01", 19, 17, 0, 20, 0), [
    "Unusually cold",
  ]);
  assert.deepEqual(reminders("2026-12-14", -4, -15, 0, 60, 2), [
    "Snow expected",
    "Unusually cold",
  ]);
});
test("Wind and US AQI labels", () => {
  assert.deepEqual([10, 20, 40].map(windLevel), ["Light", "Breezy", "Strong"]);
  assert.deepEqual([50, 51, 101, 151, 201, 301].map(airLevel), [
    "Good",
    "Moderate",
    "Unhealthy for sensitive groups",
    "Unhealthy",
    "Very unhealthy",
    "Hazardous",
  ]);
});
