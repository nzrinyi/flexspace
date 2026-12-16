export const sources: Record<string, string> = {
  ec_official: "Environment Canada",
  openmeteo_gem: "GEM",
  openmeteo_ecmwf: "ECMWF",
  openmeteo_gfs: "GFS",
  weatherapi: "WeatherAPI",
  openweather: "OpenWeather",
  met_norway: "MET Norway",
  openmeteo_icon: "ICON",
};
export const colors: Record<string, string> = {
  ec_official: "#137763",
  openmeteo_gem: "#ba5428",
  openmeteo_ecmwf: "#375bba",
  openmeteo_gfs: "#9651a0",
  weatherapi: "#916e16",
  openweather: "#b33963",
  met_norway: "#007ca6",
  openmeteo_icon: "#617721",
};
export const ids = Object.keys(sources);
export const metrics = {
  highC: "High",
  lowC: "Low",
  precipMm: "Precipitation",
  snowCm: "Snow",
};
export type Metric = keyof typeof metrics;
export type Values = Record<Metric, number | null>;
export type Forecast = Values & {
  precipProb: number | null;
  condition: string;
  summary?: string;
  isPartialDay?: boolean;
  blockCount?: number;
  highFromMorningSnapshot?: boolean;
  carriedForward?: boolean;
};
export type Actual = Values & { source: string; date: string };
export type Day = Record<string, Forecast>;
export type Snapshot = {
  snapshotId: string;
  localDate: string;
  capturedAt: string;
  runSlot: string;
  days: Record<string, Day>;
  alerts: { title: string; expires: string | null; url: string }[];
};
export type Sync = {
  lastAttempt: string;
  lastSyncedAt: string;
  providers: Record<
    string,
    { status: string; count: number; errorMessage: string | null }
  >;
};
export const zone = "America/Toronto";
export const dateKey = (now: number) =>
  new Date(now).toLocaleDateString("sv-SE", { timeZone: zone });
export const shift = (date: string, n: number) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
export const label = (date: string) =>
  new Date(date + "T12:00Z").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: zone,
  });
export const stamp = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: zone,
  });
export const finite = (x: unknown): x is number =>
  typeof x === "number" && Number.isFinite(x);
export function weatherFormatter(decimals = false) {
  const format = new Intl.NumberFormat("en-CA", {
    minimumFractionDigits: decimals ? 1 : 0,
    maximumFractionDigits: decimals ? 1 : 0,
    useGrouping: false,
  });
  return (n: number | null | undefined, suffix = "°") =>
    finite(n)
      ? format.format(Math.abs(n) < (decimals ? 0.05 : 0.5) ? 0 : n) + suffix
      : "—";
}
export const mean = (xs: number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
export function stats(day: Day, k: Metric | "precipProb") {
  const xs = Object.values(day)
    .map((f) => f[k])
    .filter(finite)
    .sort((a, b) => a - b);
  const i = Math.floor(xs.length / 2);
  return {
    low: xs[0],
    high: xs[xs.length - 1],
    avg: mean(xs),
    median: xs.length % 2 ? xs[i] : mean(xs.slice(i - 1, i + 1)),
  };
}
export function outliers(day: Day, f: Forecast) {
  const flags: string[] = [];
  for (const k of ["highC", "lowC"] as const) {
    const m = stats(day, k).median;
    if (finite(f[k]) && finite(m) && Math.abs(f[k] - m) >= 3)
      flags.push(metrics[k]);
  }
  for (const k of ["precipMm", "snowCm"] as const) {
    const xs = Object.values(day)
      .map((x) => x[k])
      .filter(finite);
    if (!finite(f[k])) continue;
    const positive = xs.filter((x) => x > 0).length;
    if (
      positive &&
      positive < xs.length &&
      (f[k] > 0 ? positive : xs.length - positive) <= xs.length / 2
    )
      flags.push(k === "snowCm" ? "Snow" : "Precip.");
  }
  return flags;
}
export function scores(
  history: Snapshot[],
  actuals: Actual[],
  lead: number,
  windowDays: number,
  today: string,
) {
  const index = new Map(
    actuals
      .filter(
        (x) =>
          x.date < today &&
          (!windowDays || x.date >= shift(today, -windowDays)),
      )
      .map((x) => [x.date, x]),
  );
  const sorted = [...history].sort((a, b) =>
    a.capturedAt.localeCompare(b.capturedAt),
  );
  return ids
    .map((id) => {
      const sample = new Map<string, Forecast>();
      for (const s of sorted) {
        const date = shift(s.localDate, lead),
          f = s.days[date]?.[id];
        if (f && index.has(date)) sample.set(date, f);
      }
      const errors: Record<Metric, number[]> = {
        highC: [],
        lowC: [],
        precipMm: [],
        snowCm: [],
      };
      let estimates = 0;
      for (const [date, f] of sample) {
        const a = index.get(date)!;
        if (a.source.includes("estimate")) estimates++;
        for (const k of Object.keys(metrics) as Metric[]) {
          const forecast = f[k],
            actual = a[k];
          if (finite(forecast) && finite(actual))
            errors[k].push(
              k === "highC" || k === "lowC"
                ? Math.abs(actual - forecast)
                : Number(actual > 0 === forecast > 0) * 100,
            );
        }
      }
      return {
        id,
        count: sample.size,
        estimates,
        high: mean(errors.highC),
        low: mean(errors.lowC),
        precip: mean(errors.precipMm),
        snow: mean(errors.snowCm),
        rank: mean([...errors.highC, ...errors.lowC]) ?? Infinity,
      };
    })
    .filter((x) => x.count)
    .sort((a, b) => a.rank - b.rank);
}
