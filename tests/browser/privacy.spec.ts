import { test, expect } from "@playwright/test";
import { emptyBudget, TODAY } from "../../src/budget/model";

test("budget hides identifying labels without changing records or totals", async ({
  page,
}) => {
  const data = emptyBudget();
  data.accounts.push({
    id: "cash",
    name: "Private bank",
    type: "Checking",
    openingDate: TODAY(),
    openingCents: 100000,
  });
  data.categories[0].name = "Private expense";
  data.categories[0].note = "Private note";
  data.categories[0].group = "Private group";
  data.recurring.push({
    id: "r",
    accountId: "cash",
    categoryId: data.categories[0].id,
    type: "expense",
    amountCents: 1200,
    payee: "Private provider",
    frequency: "monthly",
    startDate: TODAY(),
    endDate: "",
    active: true,
  });
  data.entries.push({
    id: "payment",
    accountId: "cash",
    categoryId: data.categories[0].id,
    type: "expense",
    amountCents: 1200,
    date: TODAY(),
    payee: "Private payee",
    note: "Private reference",
    cleared: true,
  });
  await page.addInitScript(
    (d) => localStorage.setItem("flexspace.flowbudget.v1", JSON.stringify(d)),
    data,
  );
  await page.goto("/?app=budget");
  const root = page.locator(".flow-app");
  await expect(
    page.getByLabel("Expense 1 monthly limit", { exact: true }),
  ).toBeVisible();
  await expect(root).not.toContainText("Private");
  await page.getByLabel("Expense 1 monthly limit", { exact: true }).fill("50");
  await page
    .getByRole("button", { name: "Save Expense 1 limit", exact: true })
    .click();
  await expect(root).toContainText("$38.00 left");
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flexspace.flowbudget.v1")!),
  );
  for (const key of ["accounts", "categories", "entries", "recurring"] as const)
    expect(stored[key]).toEqual(data[key]);
  await page.getByText("Show names", { exact: true }).click();
  await expect(root).toContainText("Private expense");
  await page.getByText("Hide names", { exact: true }).click();
  await expect(root).not.toContainText("Private");
  await page.getByRole("button", { name: "Flex Space", exact: true }).click();
  await expect(page.getByText("Little Outings", { exact: true })).toBeVisible();
});
