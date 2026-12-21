import type { Editor } from "./BudgetForms";
import type { BudgetData } from "./model";

// Build a display copy only. Keep internal IDs for links and calculations.
export function privateView(data: BudgetData): BudgetData {
  const aliases = new Map<string, string>();
  const counts = new Map<string, number>();
  function alias(kind: string, value: string) {
    const key = kind + ":" + value.trim().toLowerCase();
    if (!aliases.has(key)) {
      const next = (counts.get(kind) ?? 0) + 1;
      aliases.set(key, kind + " " + next);
      counts.set(kind, next);
    }
    return aliases.get(key)!;
  }
  const recurring = data.recurring.map((rule) => ({
    ...rule,
    payee: alias(rule.type === "income" ? "Income" : "Bill", rule.payee),
  }));
  const linked = new Map(recurring.map((rule) => [rule.id, rule.payee]));
  return {
    ...data,
    recurring,
    entries: data.entries.map((entry) => ({
      ...entry,
      payee:
        linked.get(entry.recurringId ?? "") ??
        alias(
          entry.type === "income"
            ? "Income"
            : entry.type === "transfer"
              ? "Transfer"
              : "Payment",
          entry.payee,
        ),
      note: "",
    })),
    accounts: data.accounts.map((a, i) => ({
      ...a,
      name: "Account " + (i + 1),
    })),
    categories: data.categories.map((c) => ({
      ...c,
      name: alias(c.kind === "expense" ? "Expense" : "Income category", c.id),
      group: c.group ? alias("Group", c.group) : "",
      note: "",
    })),
    scenarios: data.scenarios?.map((s, i) => ({
      ...s,
      name: "Scenario " + (i + 1),
      events: s.events.map((event, j) => ({
        ...event,
        name: "Event " + (j + 1),
      })),
    })),
  };
}

// A projected record must never become an edit draft.
export function originalEditor(editor: Editor, data: BudgetData): Editor {
  switch (editor.kind) {
    case "account":
      return {
        ...editor,
        value: data.accounts.find((a) => a.id === editor.value?.id),
      };
    case "category":
      return {
        ...editor,
        value: data.categories.find((c) => c.id === editor.value?.id),
      };
    case "recurring":
      return {
        ...editor,
        value: data.recurring.find((r) => r.id === editor.value?.id),
      };
    case "entry": {
      const due = editor.due;
      const rule = due && data.recurring.find((r) => r.id === due.rule.id);
      return {
        ...editor,
        value: data.entries.find((e) => e.id === editor.value?.id),
        due: due && rule ? { ...due, rule } : undefined,
      };
    }
    default:
      return editor;
  }
}
