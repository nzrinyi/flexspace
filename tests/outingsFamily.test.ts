import assert from "node:assert/strict";
import test from "node:test";
import { defaultNap, napFit, shareOuting } from "../src/outingsFamily";
test("Nap dimming is opt-in and requires both times within one hour", () => {
  const fit = (
    startTime: string,
    endTime: string,
    enabled = true,
    isCancelled = false,
  ) => napFit({ startTime, endTime, isCancelled }, { ...defaultNap, enabled });
  assert.equal(defaultNap.enabled, false);
  assert.equal(fit("12:30", "14:30", false), "");
  assert.equal(fit("11:30", "15:30"), "Overlaps nap");
  assert.equal(fit("13:30", "13:45"), "Overlaps nap");
  assert.equal(fit("11:29", "14:30"), "");
  assert.equal(fit("12:30", "15:31"), "");
  assert.equal(fit("10:00", "12:00"), "Ideal window");
  assert.equal(fit("15:00", "16:00", true, true), "");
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
