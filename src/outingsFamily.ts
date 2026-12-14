export const defaultNap = {
  enabled: true,
  start: "12:30",
  end: "14:30",
  buffer: 20,
};
export type Nap = typeof defaultNap;
export function readNap(): Nap {
  try {
    const n = JSON.parse(localStorage.getItem("outings.nap") || "null");
    const valid = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
    if (
      typeof n?.enabled === "boolean" &&
      valid(n.start) &&
      valid(n.end) &&
      n.start < n.end &&
      Number.isInteger(n.buffer) &&
      n.buffer >= 0
    )
      return n;
  } catch {}
  return defaultNap;
}
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export function napFit(
  e: { startTime: string; endTime: string; isCancelled: boolean },
  n: Nap,
) {
  if (!n.enabled) return "";
  if (minutes(e.endTime) >= minutes(n.start) - n.buffer && e.startTime <= n.end)
    return "Overlaps nap";
  return e.isCancelled ? "" : "Ideal window";
}
export async function shareOuting(title: string, text: string) {
  if (navigator.share) {
    try {
      await navigator.share({ title: title + " – Little Outings", text });
      return "";
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return "";
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "Copied outing details to clipboard!";
  } catch {
    window.prompt("Copy outing details", text);
    return "";
  }
}
