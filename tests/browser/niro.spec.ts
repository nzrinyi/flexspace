import { test, expect } from "@playwright/test";
test("vehicle dashboard, charging comparison, keyboard tabs and appearance", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "test.cloud.records",
      JSON.stringify([
        [
          "ev/latest",
          {
            ev_battery_percentage: 40,
            ev_driving_range: 160,
            is_locked: false,
          },
        ],
      ]),
    ),
  );
  await page.goto("/?app=niro&cloudTest=1");
  await expect(page.getByRole("heading", { name: "40%" })).toBeVisible();
  await expect(page.getByText("Unlocked", { exact: true })).toBeVisible();
  await page.getByText("Charging calculator", { exact: false }).first().click();
  await expect(
    page.getByText("Overbrook Community Centre", { exact: true }).last(),
  ).toBeVisible();
  await page.getByLabel("Starting charge").fill("80");
  await expect(page.getByText("Already at or above target")).toBeVisible();
  await page.getByRole("tab", { name: "Overview" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("tab", { name: "Vehicle", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Niro settings" }).click();
  await page.getByLabel("Appearance").selectOption("Dark");
  await page.getByRole("button", { name: "Rose" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".niro")).toHaveAttribute("data-theme", "Dark");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
