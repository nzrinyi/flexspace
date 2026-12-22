import { test, expect } from "@playwright/test";
import { dateKey, shift } from "../../src/weather/analysis";

test("EWO starts with consensus, opens hourly details and moves health into settings", async ({
  page,
}) => {
  const date = dateKey(Date.now());
  const snapshot = {
    capturedAt: new Date().toISOString(),
    localDate: date,
    alerts: [],
    days: {
      [date]: {
        openmeteo_gem: {
          highC: 7,
          lowC: 2,
          precipProb: 30,
          precipMm: 1,
          snowCm: 0,
        },
      },
    },
  };
  await page.addInitScript(
    (s) =>
      localStorage.setItem(
        "test.cloud.records",
        JSON.stringify([["weather_snapshots/example", s]]),
      ),
    snapshot,
  );
  const current = {
    temperature_2m: 4,
    apparent_temperature: 1,
    weather_code: 0,
    is_day: 1,
    rain: 1,
    showers: 2,
    snowfall: 0.3,
    precipitation_probability: 30,
    uv_index: 2,
  };
  const hourly = Object.fromEntries(
    Object.entries(current).map(([k, v]) => [k, Array(24).fill(v)]),
  );
  hourly.time = Array.from(
    { length: 24 },
    (_, i) => date + "T" + String(i).padStart(2, "0") + ":00",
  );
  await page.route("https://**/*", (r) => r.abort());
  await page.route("https://air-quality-api.open-meteo.com/**", (r) =>
    r.fulfill({ json: { current: { us_aqi: 34 } } }),
  );
  await page.route("https://api.open-meteo.com/**", (r) =>
    r.fulfill({
      json: {
        current,
        hourly,
        daily: {
          rain_sum: [4, 0, 5, 20, 0, 1, 0],
          showers_sum: [2, 0, 0, 0, 0, 0, 0],
          snowfall_sum: [1, 0, 0, 0, 0, 0.2, 3],
          time: Array.from({ length: 7 }, (_, i) => shift(date, i)),
          weather_code: [0],
          uv_index_max: [3],
        },
      },
    }),
  );
  await page.goto("/?app=weather&cloudTest=1");
  await expect(page.locator(".wt-now")).toContainText("Feels like 1°C");
  await expect(page.locator(".wt-now")).toContainText("34 · Good");
  const headers = page.locator(".wt-compare thead th");
  await expect(headers).toHaveCount(0);
  await expect(page.locator("header .wt-now")).toHaveCount(1);
  await expect(page.locator(".wt-week > button")).toHaveCount(7);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator(".wt-week > button").first().click();
  await expect(page.locator(".wt-hours > div")).toHaveCount(24);
  await expect(
    page.locator(".wt-hours > div").first().locator(".wt-depth").first(),
  ).toHaveAttribute("aria-label", "Rain 3 mm");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.getByLabel("Close hourly forecast").click();
  const chart = page.locator(".wt-precip");
  await expect(chart).toHaveCount(0);
  const toggle = page.getByLabel("Show weekly precipitation summary");
  const save = page.getByRole("button", { name: "Save", exact: true });
  await page.getByLabel("EWO settings").click();
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await save.click();
  await expect(chart).toBeVisible();
  await page.reload();
  await page.locator(".wt-columns button").first().click();
  await expect(page.locator(".wt-columns button").first()).toContainText("6");
  await expect(page.locator(".wt-hours > div")).toHaveCount(24);
  await page.getByText("Compare sources").click();
  await expect(headers).toHaveCount(3);
  await page.getByText("Consensus only").click();
  await expect(page.locator(".wt-week > button")).toHaveCount(7);
  await expect(headers).toHaveCount(0);
  await expect(page.locator(".wt-health")).toBeHidden();
  await page.getByLabel("EWO settings").click();
  await toggle.uncheck();
  await save.click();
  await expect(chart).toHaveCount(0);
  await page.getByLabel("EWO settings").click();
  await page.getByText("Weather sources", { exact: true }).click();
  await expect(page.locator(".wt-health")).toBeVisible();
});
