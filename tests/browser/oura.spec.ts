import { test, expect } from "@playwright/test";
test("journal scopes reads to signed-in owner and opens each analysis view", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const day = new Date(Date.now()-86400000).toISOString().slice(0, 10);
    localStorage.setItem(
      "test.cloud.records",
      JSON.stringify([
        [
          "oura_users/browser-test-user/oura_daily/" + day,
          {
            day,
            hrv: 41,
            sleep_score: 82,
            rhr: 55,
            tags: ["evening walk"],
            hypnogram: "1234",
            bedtime: day + "T00:01:00Z",
            waketime: day + "T07:00:00Z",
          },
        ],
        ["oura_users/other/oura_daily/" + day, { day, hrv: 999 }],
      ]),
    );
  });
  await page.goto("/?app=oura&cloudTest=1");
  await expect(
    page.getByRole("heading", { name: "Morning brief" }),
  ).toBeVisible();
  await expect(page.getByText("41 ms")).toBeVisible();
  await expect(page.getByText("999 ms")).toHaveCount(0);
  for (const name of ["Trends", "Habits", "Consistency"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.getByRole("button", { name: "ALL", exact: true }).click();
  await expect(page.getByText("Daily calendar")).toBeVisible();
});
