import assert from "node:assert/strict";
import test from "node:test";
import { defaultNap, napFit, shareOuting } from "../src/outingsFamily";
test("Nap buffer includes both edges and never recommends a cancellation", () => {
  const fit = (startTime: string, endTime: string, isCancelled = false) =>
    napFit({ startTime, endTime, isCancelled }, defaultNap);
  assert.equal(fit("10:00", "12:09"), "Ideal window");
  assert.equal(fit("10:00", "12:10"), "Overlaps nap");
  assert.equal(fit("14:30", "15:00"), "Overlaps nap");
  assert.equal(fit("14:31", "15:00"), "Ideal window");
  assert.equal(fit("14:31", "15:00", true), "");
  assert.equal(
    napFit(
      { startTime: "13:00", endTime: "14:00", isCancelled: false },
      { ...defaultNap, enabled: false },
    ),
    "",
  );
});
test("Native sharing, dismissal and clipboard fallback", async () => {
  const copied: string[] = [];
  const sent: ShareData[] = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: (text: string) => copied.push(text) },
  });
  const native = (fn: (data: ShareData) => void) =>
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: fn,
    });
  try {
    native((data) => sent.push(data));
    await shareOuting("Swim", "Saturday");
    assert.deepEqual(sent, [
      { title: "Swim – Little Outings", text: "Saturday" },
    ]);
    native(() => {
      throw new DOMException("Dismissed", "AbortError");
    });
    await shareOuting("Swim", "Cancelled");
    assert.equal(copied.length, 0);
    native(() => {
      throw new Error("Unavailable");
    });
    assert.equal(
      await shareOuting("Swim", "Saturday"),
      "Copied outing details to clipboard!",
    );
    assert.deepEqual(copied, ["Saturday"]);
  } finally {
    Reflect.deleteProperty(navigator, "clipboard");
    Reflect.deleteProperty(navigator, "share");
  }
});
