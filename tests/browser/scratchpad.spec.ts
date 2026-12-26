import { test, expect, type Page } from "@playwright/test";
async function open(page: Page) {
  await page.getByRole("button", { name: "Scratchpad", exact: true }).click();
  const notes = page.getByRole("textbox", { name: "Shared notes" });
  await expect(notes).toHaveAttribute("contenteditable", "true", {
    timeout: 15000,
  });
  return notes;
}
test("partners share formatted notes, recover a failed save and keep edits across profiles", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await context.route("https://**/*", (r) => r.abort());
  await page.goto("/?session=board&cloudTest=1&testUser=nick");
  await page.getByText("App archive", {exact:true}).click();
  await page.getByRole("button", {name:/CarMatch/}).click();
  await page.getByRole("button", { name: "Nick", exact: true }).click();
  const first = await open(page);
  await first.pressSequentially("Compare cargo space");
  await first.press("Control+a");
  await page.getByRole("button", { name: "Bold", exact: true }).click();
  await expect(first.locator("strong")).toHaveText("Compare cargo space");
  await expect(page.getByRole("dialog")).toContainText("Saved · Nick");
  const second = await context.newPage();
  await second.goto("/?session=board&cloudTest=1&testUser=emily");
  await second.getByText("App archive", {exact:true}).click();
  await second.getByRole("button", {name:/CarMatch/}).click();
  await second.getByRole("button", { name: "Emily", exact: true }).click();
  const other = await open(second);
  await expect(other.locator("strong")).toHaveText("Compare cargo space");
  await other.press("Control+End");
  await other.press("Enter");
  await other.pressSequentially("Try car seats");
  await expect(first).toContainText("Try car seats");
  await page.evaluate(() => {
    (window as any).__failCloudWrite = true;
  });
  await first.press("Control+End");
  await first.pressSequentially(" Friday");
  await expect(page.getByRole("dialog")).toContainText("Not synced");
  await page.evaluate(() => {
    (window as any).__failCloudWrite = false;
  });
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(other).toContainText("Friday");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: "Emily", exact: true }).click();
  await expect(await open(page)).toContainText("Friday");
  expect(
    await page
      .getByRole("dialog")
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  ).toBe(true);
});

test("scratchpad follows keyboard resize and viewport pan while editing", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile);
  await page.route("https://**/*", (r) => r.abort());
  await page.goto("/?session=keys&cloudTest=1");
  await page.getByText("App archive", {exact:true}).click();
  await page.getByRole("button", {name:/CarMatch/}).click();
  const notes = await open(page);
  const dialog = page.getByRole("dialog");
  const initial = await dialog.boundingBox();
  await notes.fill("Compare cargo space ".repeat(100) + "end");
  await notes.press("Control+End");
  await page.evaluate(() => {
    const view = window.visualViewport!;
    Object.defineProperty(view, "height", { configurable: true, value: 320 });
    view.dispatchEvent(new Event("resize"));
  });
  await expect(dialog).toHaveCSS("height", "320px");
  await page.evaluate(() => {
    const view = window.visualViewport!;
    Object.defineProperty(view, "offsetTop", { configurable: true, value: 60 });
    view.dispatchEvent(new Event("scroll"));
  });
  await expect(dialog).toHaveCSS("top", "60px");
  await expect(notes).toBeFocused();
  expect(
    await notes.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const caret = window
        .getSelection()!
        .getRangeAt(0)
        .getBoundingClientRect();
      return caret.top >= box.top - 1 && caret.bottom <= box.bottom + 1;
    }),
  ).toBe(true);
  const done = await page
    .getByRole("button", { name: "Done", exact: true })
    .boundingBox();
  expect(done!.y + done!.height).toBeLessThanOrEqual(380);
  await notes.pressSequentially(" here");
  await page.evaluate(() => {
    const view = window.visualViewport!;
    Reflect.deleteProperty(view, "height");
    Reflect.deleteProperty(view, "offsetTop");
    view.dispatchEvent(new Event("resize"));
  });
  await expect
    .poll(async () => (await dialog.boundingBox())?.height)
    .toBe(initial!.height);
  await expect(notes).toContainText("end here");
});
