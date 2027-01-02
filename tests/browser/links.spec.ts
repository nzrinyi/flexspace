import { test, expect } from "@playwright/test";
test("launcher app links open directly and survive reload", async ({
  page,
}) => {
  await page.route("https://**/*", (r) => r.abort());
  await page.goto("/");
  await page.getByText("App archive", { exact: true }).click();
  const links = await page
    .locator(".app-tiles a")
    .evaluateAll((nodes) => nodes.map((a) => a.getAttribute("href")));
  expect(links).toEqual([
    "/oura/",
    "/niro/",
    "/budget/",
    "/outings/",
    "/weather/",
    "/carmatch/",
  ]);
  for (const path of links) {
    await page.goto(path!);
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Flex Space", exact: true }),
    ).toBeVisible();
  }
});
