export type Charger = {
  name: string;
  address?: string;
  tariff?: string;
  method: "AC" | "DC";
  power: number | null;
  unit: "hour" | "minute" | "kWh" | "session";
  rate: number | null;
  fee: number;
  minimum: number;
  tax: number;
};
export const stations: Charger[] = [
  {
    name: "Overbrook Community Centre",
    address: "33 Quill St",
    tariff: "FLO bills until unplugged.",
    method: "AC",
    power: 7.2,
    unit: "hour",
    rate: 2,
  },
  {
    name: "Canadian Tire Ottawa East",
    address: "330 Coventry Rd",
    tariff:
      "Electrify Canada CCS1. Listed idle fee CA$0.006667 per minute after charging.",
    method: "DC",
    power: 150,
    unit: "kWh",
    rate: 0.6,
  },
  {
    name: "Loblaws McArthur Ave",
    address: "100 McArthur Ave",
    tariff:
      "Park + Charge CCS1. Listed tiers up to 50 and 100 kW are both $0.54 per minute. An alternate Eco Power Charge rate is selectable.",
    method: "DC",
    power: 150,
    unit: "minute",
    rate: 0.54,
  },
  {
    name: "Environment and Climate Change Canada",
    address: "335 River Rd",
    tariff: "Workplace FLO J1772, charged by connected time.",
    method: "AC",
    power: 6.24,
    unit: "hour",
    rate: 0.95,
  },
].map((s) => ({ ...s, fee: 0, minimum: 0, tax: 0 }) as Charger);
const positive = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;
export function estimate(
  s: Charger,
  start: number,
  target: number,
  capacity: number | null,
) {
  if (
    !positive(capacity) ||
    ![start, target].every((n) => Number.isFinite(n) && n >= 0 && n <= 100) ||
    start >= target
  )
    return null;
  const energy = (capacity * (target - start)) / 100,
    dc = s.method === "DC",
    efficiency = dc ? 0.95 : 0.9;
  const supplied = energy / efficiency,
    upper = (capacity * Math.max(0, target - Math.max(start, 80))) / 100;
  const hours = positive(s.power)
    ? dc
      ? ((energy - upper) / Math.min(60, s.power) +
          upper / Math.min(25, s.power)) /
        efficiency
      : supplied / Math.min(11, s.power)
    : null;
  const units =
    s.unit === "hour"
      ? hours
      : s.unit === "minute"
        ? hours === null
          ? null
          : hours * 60
        : s.unit === "session"
          ? 1
          : supplied;
  const cost =
    units !== null &&
    s.rate !== null &&
    [s.rate, s.minimum, s.fee, s.tax].every((n) => Number.isFinite(n) && n >= 0)
      ? Math.max(s.minimum, s.rate * units + s.fee) * (1 + s.tax / 100)
      : null;
  return {
    energy,
    hours,
    cost,
    effective: cost === null ? null : cost / energy,
  };
}
export const millis = (value: any): number =>
  typeof value?.toMillis === "function" ? value.toMillis() : NaN;
export function observations(
  rows: Record<string, any>[],
  field: string,
  start: number,
  end: number,
) {
  const seen = new Set<string>();
  return rows
    .map((r) => ({ time: millis(r.last_updated_at), value: r[field] }))
    .filter((p) => {
      const key = p.time + "|" + p.value;
      if (
        !Number.isFinite(p.time) ||
        !Number.isFinite(p.value) ||
        p.time < start ||
        p.time > end ||
        seen.has(key)
      )
        return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.time - b.time);
}
export function activity(points: { time: number; value: number }[]) {
  return points
    .slice(1)
    .flatMap((p, i) =>
      p.time > points[i].time && p.value > points[i].value
        ? [{ from: points[i].time, to: p.time, km: p.value - points[i].value }]
        : [],
    );
}
export function freshness(time: number, now: number) {
  if (!Number.isFinite(time) || time > now + 60000)
    return "Vehicle data unavailable";
  const minutes = Math.max(0, Math.floor((now - time) / 60000));
  return minutes < 60
    ? "Updated " + minutes + " min ago"
    : (minutes >= 120 ? "Stale · " : "") +
        "Last vehicle report " +
        Math.floor(minutes / 60) +
        " hr ago";
}
