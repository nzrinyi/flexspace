export const zone = "America/Toronto";
export const localDate = (time) =>
  new Date(time).toLocaleDateString("sv-SE", { timeZone: zone });
export const shift = (date, n) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
export const num = (x) => (Number.isFinite(x) ? x : null);
export const empty = () => ({
  highC: null,
  lowC: null,
  precipProb: null,
  precipMm: null,
  snowCm: null,
  condition: "",
});
export const sum = (a, b) => (b == null ? a : (a ?? 0) + b);
export async function json(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(25000),
    headers: {
      "User-Agent": "EWO/1.0 (+https://github.com/nzrinyi/flexspace)",
      Accept: "application/json",
    },
  });
  if (!res.ok) throw Error("HTTP " + res.status);
  return res.json();
}
