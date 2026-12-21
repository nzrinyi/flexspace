import assert from "node:assert/strict";
import test from "node:test";
import { privateView, originalEditor } from "../src/budget/privacy";
import { exportCSV } from "../src/budget/csv";
import { emptyBudget, TODAY } from "../src/budget/model";

test("anonymous CSV and display records preserve dates, amounts and recurring links", () => {
  const data = emptyBudget();
  data.accounts.push({
    id: "a",
    name: "Sensitive bank",
    type: "Checking",
    openingCents: 50000,
    openingDate: TODAY(),
  });
  data.categories[0].name = "Sensitive category";
  data.categories[0].note = "Sensitive note";
  const bill = {
    type: "expense" as const,
    categoryId: data.categories[0].id,
    accountId: "a",
    payee: "Sensitive gym",
    amountCents: 1400,
  };
  data.recurring.push({
    ...bill,
    id: "r",
    frequency: "monthly",
    active: true,
    startDate: TODAY(),
    endDate: "",
  });
  data.entries.push({
    ...bill,
    id: "t",
    recurringId: "r",
    date: TODAY(),
    cleared: true,
    note: "Sensitive memo",
  });
  const view = privateView(data);
  const csv = exportCSV(view);
  assert.doesNotMatch(csv, /Sensitive/);
  assert.match(csv, /Bill 1/);
  assert.match(csv, /-14.00/);
  assert.ok(csv.includes(TODAY()));
  assert.equal(view.entries[0].payee, view.recurring[0].payee);
  assert.equal(
    originalEditor({ kind: "entry", value: view.entries[0] }, data).value,
    data.entries[0],
  );
  assert.match(exportCSV(data), /Sensitive gym/);
});
