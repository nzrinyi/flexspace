import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
  Timestamp,
  type Firestore,
  type DocumentData,
} from "firebase/firestore";
import { activity, observations } from "./niroModel";
const metrics = [
  ["ev_battery_percentage", "Battery", "%"],
  ["ev_driving_range", "Range", "km"],
  ["car_battery_percentage", "12V", "%"],
  ["odometer", "Odometer", "km"],
];
export function Records({
  db,
  trips = false,
  miles = false,
  sessionSummary,
}: {
  db: Firestore;
  trips?: boolean;
  miles?: boolean;
  sessionSummary?: (rows: DocumentData[]) => string | null;
}) {
  const [days, setDays] = useState(7),
    [metric, setMetric] = useState(0),
    [index, select] = useState<number | null>(null);
  const [rows, load] = useState<DocumentData[] | null>(null),
    [error, fail] = useState("");
  const since = useMemo(
    () => (days ? Date.now() - days * 86400000 : 0),
    [days],
  );
  useEffect(() => {
    load(null);
    fail("");
    select(null);
    return onSnapshot(
      query(
        collection(db, "ev_history"),
        where("polled_at", ">=", Timestamp.fromMillis(since)),
        orderBy("polled_at"),
      ),
      (s) => load(s.docs.map((d) => d.data())),
      () => fail("Unable to load historical readings."),
    );
  }, [db, since]);
  const [field, label, unit] = metrics[trips ? 3 : metric],
    points = observations(rows ?? [], field, since, Date.now());
  const unitLabel = miles && unit === "km" ? "mi" : unit;
  const format = (v: number) =>
    (miles && unit === "km" ? v / 1.609344 : v).toLocaleString(undefined, {
      maximumFractionDigits: 1,
    });
  const date = (t: number) =>
    new Date(t).toLocaleString("en-CA", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "America/Toronto",
    });
  const dist = activity(points),
    values = points.map((p) => p.value),
    lo = Math.min(...values),
    hi = Math.max(...values),
    last = points[points.length - 1],
    first = points[0],
    picked = points[index ?? points.length - 1] ?? last;
  return (
    <section>
      <h2>{trips ? "Distance between vehicle readings" : "Trends"}</h2>
      <div className="niro-controls">
        {!trips && (
          <label>
            Metric
            <select
              value={metric}
              onChange={(e) => {
                setMetric(+e.target.value);
                select(null);
              }}
            >
              {metrics.map((m, i) => (
                <option value={i} key={m[0]}>
                  {m[1]}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Period
          <select value={days} onChange={(e) => setDays(+e.target.value)}>
            {[1, 7, 30, 90, 0].map((d) => (
              <option key={d} value={d}>
                {d === 1 ? "24 hours" : d ? d + " days" : "All available"}
              </option>
            ))}
          </select>
        </label>
      </div>
      {rows && sessionSummary && <small>{sessionSummary(rows)}</small>}
      {error ? (
        <p role="alert">{error}</p>
      ) : !rows ? (
        <p role="status">Loading readings…</p>
      ) : !points.length ? (
        <p>No timestamped {label.toLowerCase()} readings in this period.</p>
      ) : trips && points.length < 2 ? (
        <p>
          One odometer reading in this period. Distance will appear after a
          second reading.
        </p>
      ) : trips ? (
        <>
          <h3>
            {format(dist.reduce((n, p) => n + p.km, 0))} {unitLabel} between
            readings
          </h3>
          {dist
            .slice()
            .reverse()
            .map((p, i) => (
              <p key={i}>
                {date(p.from)} – {date(p.to)} · {format(p.km)} {unitLabel}
              </p>
            ))}
        </>
      ) : (
        <>
          <h3>
            {format(last.value)} {unitLabel} ·{" "}
            {format(last.value - first.value)}{" "}
            {unit === "%" ? "percentage points" : unitLabel} change
          </h3>
          <small>
            Low {format(lo)} · High {format(hi)} {unitLabel} · {points.length}{" "}
            observations
          </small>
          <figure>
            <svg
              viewBox="0 0 340 110"
              role="img"
              aria-label={label + " observations over time"}
            >
              {[0, 0.5, 1].map((f) => (
                <g key={f}>
                  <text x="0" y={12 + 82 * f} fontSize="9" fill="currentColor">
                    {format(hi - (hi - lo) * f)}
                  </text>
                  <path
                    d={`M44 ${9 + 82 * f}H334`}
                    stroke="currentColor"
                    opacity=".2"
                  />
                </g>
              ))}
              {points.map((p, i) => (
                <circle
                  key={i}
                  onClick={() => select(i)}
                  cx={
                    44 +
                    (288 * (p.time - first.time)) /
                      (last.time - first.time || 1)
                  }
                  cy={hi === lo ? 50 : 9 + (82 * (hi - p.value)) / (hi - lo)}
                  r={picked === p ? 4 : 2.5}
                  fill="currentColor"
                >
                  <title>
                    {date(p.time)} · {format(p.value)} {unitLabel}
                  </title>
                </circle>
              ))}
            </svg>
            <figcaption className="niro-line">
              {date(first.time)}
              <span>{date(last.time)}</span>
            </figcaption>
          </figure>
          <label>
            Observation · {date(picked.time)} · {format(picked.value)}{" "}
            {unitLabel}
            <input
              aria-label="Inspect observation"
              type="range"
              min="0"
              max={points.length - 1}
              value={Math.min(index ?? points.length - 1, points.length - 1)}
              onChange={(e) => select(+e.target.value)}
            />
          </label>
        </>
      )}
    </section>
  );
}
