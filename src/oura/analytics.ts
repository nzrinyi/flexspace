export const metrics = {
  sleep_score: ["Sleep score", "pts"],
  readiness_score: ["Readiness", "pts"],
  activity_score: ["Activity", "pts"],
  hrv: ["Nightly HRV", "ms"],
  rhr: ["Lowest resting HR", "bpm"],
  temperature_deviation: ["Temperature deviation", "°C"],
  spo2: ["Average SpO₂", "%"],
  efficiency: ["Sleep efficiency", "%"],
  total_sleep: ["Total sleep", "h"],
  deep_sleep: ["Deep sleep", "h"],
  rem_sleep: ["REM sleep", "h"],
  active_calories: ["Active calories", "kcal"],
  steps: ["Steps", "steps"],
} as const;
export type Metric = keyof typeof metrics;
export type Day = {
  day: string;
  bedtime?: string;
  waketime?: string;
  hypnogram?: string;
  tags?: string[];
  workouts?: { activity?: string }[];
} & Partial<Record<Metric, number>>;
export const shift = (day: string, offset: number) =>
  new Date(Date.parse(day + "T12:00:00Z") + offset * 86400000)
    .toISOString()
    .slice(0, 10);
export function value(row: Day | undefined, m: Metric) {
  const n = row?.[m];
  return typeof n === "number" && Number.isFinite(n)
    ? metrics[m][1] === "h"
      ? n / 3600
      : n
    : null;
}
export function stats(values: (number | null)[]) {
  const a = values.filter((v): v is number => v !== null);
  if (!a.length) return null;
  const mean = a.reduce((s, n) => s + n, 0) / a.length;
  return {
    mean,
    n: a.length,
    sd:
      a.length < 2
        ? null
        : Math.sqrt(
            a.reduce((s, n) => s + (n - mean) ** 2, 0) / (a.length - 1),
          ),
  };
}
export function baseline(index: Map<string, Day>, day: string, m: Metric) {
  return stats(
    Array.from({ length: 30 }, (_, i) =>
      value(index.get(shift(day, -i - 1)), m),
    ),
  );
}
export function habitDays(
  rows: Day[],
  index: Map<string, Day>,
  habit: string,
  m: Metric,
) {
  const [type, ...parts] = habit.split(":"),
    name = parts.join(":");
  const withHabit: (number | null)[] = [],
    without: (number | null)[] = [];
  for (const d of rows) {
    const items = type === "Tag" ? d.tags : d.workouts?.map((w) => w.activity);
    if (!items) continue;
    const next = value(index.get(shift(d.day, 1)), m);
    (items.includes(name) ? withHabit : without).push(next);
  }
  return { withHabit: stats(withHabit), without: stats(without) };
}
export function clock(t?: string) {
  const match = t?.match(/T(\d\d):(\d\d)/);
  return match ? +match[1] + +match[2] / 60 : null;
}

export const fmt = (n: number | null, digits = 1) =>
  n == null
    ? "—"
    : n.toLocaleString(undefined, { maximumFractionDigits: digits });
