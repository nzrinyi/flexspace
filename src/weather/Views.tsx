import { comparisonDay, weeklyWatch } from "./watch";
import { createContext, useContext, useState } from "react";
import {
  CloudRain,
  Sun,
  Snowflake,
  ChartNoAxesCombined,
  TriangleAlert,
} from "lucide-react";
import {
  type Snapshot,
  type Day,
  type Forecast,
  type Actual,
  type Metric,
  colors,
  ids,
  sources,
  label,
  stamp,
  weatherFormatter,
  stats,
  outliers,
  shift,
  metrics,
  finite,
  scores,
} from "./analysis";
export const WeatherFormat = createContext(weatherFormatter());
function Dot({ id }: { id: string }) {
  return <i className="wt-dot" style={{ background: colors[id] }} />;
}
function Amounts({ f }: { f: Forecast }) {
  const fmt = useContext(WeatherFormat);
  return (
    <div className="wt-amounts">
      <span>
        <CloudRain size={14} />
        {fmt(f.precipProb, "%")} · {fmt(f.precipMm, " mm")}
      </span>
      <span>
        <Snowflake size={14} />
        {fmt(f.snowCm, " cm")}
      </span>
    </div>
  );
}
function Consensus({ day }: { day: Day }) {
  const fmt = useContext(WeatherFormat);
  const hi = stats(day, "highC"),
    lo = stats(day, "lowC");
  return (
    <>
      <strong>
        {fmt(hi.avg)} / {fmt(lo.avg)}
      </strong>
      <small>
        High {fmt(hi.low)} to {fmt(hi.high)}
      </small>
      <small>
        Low {fmt(lo.low)} to {fmt(lo.high)}
      </small>
    </>
  );
}
export function Compare({
  latest,
  today,
  drift,
}: {
  latest: Snapshot;
  today: string;
  drift: (date: string) => void;
}) {
  const fmt = useContext(WeatherFormat);
  const watch = weeklyWatch(latest, today, fmt);
  const active = ids.filter((id) =>
    Object.values(latest.days).some((d) => d[id]),
  );
  return (
    <section className="wt-panel">
      <aside className={"wt-watch " + watch.notes[0].kind}>
        <div>
          <h2>Consensus Storm / Freeze Watch</h2>
          <span>{watch.agreement}</span>
        </div>
        {watch.notes.map(({ kind, text }) => {
          const Icon =
            kind === "freeze"
              ? TriangleAlert
              : kind === "cold" || kind === "snow"
                ? Snowflake
                : kind === "split"
                  ? ChartNoAxesCombined
                  : Sun;
          return (
            <p key={kind}>
              <Icon size={18} aria-hidden />
              {text}
            </p>
          );
        })}
      </aside>
      <h2>7-day comparison</h2>
      <p>
        High / low in °C · Precipitation chance and total · Snow depth forecast.
        Select a date to explore its history.
      </p>
      <div className="wt-scroll">
        <table>
          <thead>
            <tr>
              <th>Ottawa</th>
              <th>Consensus & spread</th>
              {active.map((id) => (
                <th key={id}>
                  <Dot id={id} />
                  {sources[id]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 7 }, (_, i) => {
              const date = shift(today, i),
                day = comparisonDay(latest, date);
              return (
                <tr key={date}>
                  <th>
                    <button onClick={() => drift(date)}>
                      {i === 0 ? "Today" : label(date).split(",")[0]}
                      <small>{label(date).split(", ")[1]}</small>
                      <ChartNoAxesCombined size={16} />
                    </button>
                  </th>
                  <td className="wt-mean">
                    {Object.keys(day).length ? <Consensus day={day} /> : "—"}
                  </td>
                  {active.map((id) => {
                    const f = latest.days[date]?.[id];
                    if (!f) return <td key={id}>—</td>;
                    const flags = day[id] ? outliers(day, f) : [];
                    return (
                      <td key={id}>
                        <strong>
                          {id === "ec_official" &&
                          i === 0 &&
                          f.highC == null &&
                          finite(f.lowC) ? (
                            "Tonight: " + fmt(f.lowC)
                          ) : (
                            <>
                              {fmt(f.highC)} <span>/ {fmt(f.lowC)}</span>
                            </>
                          )}
                        </strong>
                        {f.highFromMorningSnapshot && (
                          <small>High from earlier forecast</small>
                        )}
                        {!day[id] && (
                          <small>
                            Partial day · excluded
                            {f.carriedForward ? " · earlier totals" : ""}
                          </small>
                        )}
                        {f.summary ? (
                          <details>
                            <summary>{f.condition || "Forecast"}</summary>
                            {f.summary}
                          </details>
                        ) : (
                          <small>{f.condition}</small>
                        )}
                        <Amounts f={f} />
                        {!!flags.length && (
                          <em>
                            <TriangleAlert size={12} /> Outlier ·{" "}
                            {flags.join(", ")}
                          </em>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p>
        Outliers differ from the median by at least 3°C or disagree on
        measurable precipitation or snow. Dashes indicate missing forecasts.
        Environment Canada pairs each daytime high with the following overnight
        low. Partial days are excluded from averages, watches and outlier
        checks.
      </p>
    </section>
  );
}
export function Drift({
  history,
  actuals,
  date,
  pick,
  today,
}: {
  history: Snapshot[];
  actuals: Actual[];
  date: string;
  pick: (s: string) => void;
  today: string;
}) {
  const fmt = useContext(WeatherFormat);
  const [metric, select] = useState<Metric>("highC"),
    [cursor, hover] = useState<number | null>(null);
  const snaps = history.filter((s) => s.days[date] && s.localDate <= date);
  const active = ids.filter((id) =>
    snaps.some((s) => finite(s.days[date][id]?.[metric])),
  );
  const actual = actuals.find((x) => x.date === date),
    obs = actual?.[metric];
  const unit =
    metric === "snowCm" ? " cm" : metric === "precipMm" ? " mm" : "°C";
  const values = snaps
    .flatMap((s) => active.map((id) => s.days[date][id]?.[metric]))
    .filter(finite);
  if (finite(obs)) values.push(obs);
  const min = Math.floor(Math.min(...values)) - 1,
    max = Math.ceil(Math.max(...values)) + 1;
  const intervals = Math.min(4, max - min);
  const index = Math.min(cursor ?? snaps.length - 1, snaps.length - 1);
  const x = (i: number) =>
    snaps.length === 1 ? 375 : 52 + (i * 645) / (snaps.length - 1);
  const y = (n: number) => 22 + (200 * (max - n)) / (max - min);
  return (
    <section className="wt-panel">
      <div className="wt-line">
        <h2>Forecast drift</h2>
        <input
          aria-label="Target date"
          type="date"
          value={date}
          min={history[0]?.localDate}
          max={shift(today, 6)}
          onChange={(e) => {
            if (e.target.value) {
              pick(e.target.value);
              hover(null);
            }
          }}
        />
      </div>
      <div className="wt-strip">
        {Array.from({ length: 10 }, (_, i) => shift(today, i - 3)).map((d) => (
          <button
            key={d}
            aria-pressed={date === d}
            onClick={() => {
              pick(d);
              hover(null);
            }}
          >
            {label(d)}
          </button>
        ))}
      </div>
      <div className="wt-strip">
        {(Object.keys(metrics) as Metric[]).map((k) => (
          <button key={k} aria-pressed={metric === k} onClick={() => select(k)}>
            {metrics[k]}
          </button>
        ))}
      </div>
      <h3>
        {label(date)} · {metrics[metric]} ({unit.trim()})
      </h3>
      {finite(obs) && (
        <p>
          {actual?.source.includes("estimate")
            ? "Estimated"
            : "Observed actual"}{" "}
          · {fmt(obs, unit)} · {actual?.source}
        </p>
      )}
      {!active.length ? (
        <p className="wt-empty">
          No snapshots for this date and measurement yet.
        </p>
      ) : (
        <>
          <svg
            className="wt-chart"
            viewBox="0 0 730 260"
            role="img"
            aria-label={metrics[metric] + " by capture for " + date}
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              hover(
                Math.max(
                  0,
                  Math.min(
                    snaps.length - 1,
                    Math.round(
                      ((((e.clientX - box.left) / box.width) * 730 - 52) /
                        645) *
                        (snaps.length - 1),
                    ),
                  ),
                ),
              );
            }}
          >
            {Array.from({ length: intervals + 1 }, (_, i) => {
              const n = max - ((max - min) * i) / intervals;
              return (
                <g key={i}>
                  <path d={"M52 " + y(n) + "H697"} stroke="#dfebe8" />
                  <text x="45" y={y(n) + 5} textAnchor="end">
                    {fmt(n, "")}
                  </text>
                </g>
              );
            })}
            {finite(obs) && (
              <path
                d={"M52 " + y(obs) + "H697"}
                stroke="#26384d"
                strokeWidth="2"
                strokeDasharray="7 5"
              />
            )}
            <path
              d={"M" + x(index) + " 15V225"}
              stroke="#849c94"
              strokeDasharray="3 3"
            />
            {active.map((id) => (
              <g key={id} fill={colors[id]} stroke={colors[id]}>
                {snaps.map((s, i) => {
                  const n = s.days[date][id]?.[metric],
                    prev = snaps[i - 1]?.days[date][id]?.[metric];
                  return finite(n) ? (
                    <g key={s.snapshotId}>
                      {finite(prev) && (
                        <line
                          x1={x(i - 1)}
                          x2={x(i)}
                          y1={y(prev)}
                          y2={y(n)}
                          strokeWidth={2.5}
                        />
                      )}
                      <circle cx={x(i)} cy={y(n)} r={i === index ? 5 : 3}>
                        <title>
                          {sources[id]} · {stamp(s.capturedAt)} · {fmt(n, unit)}
                        </title>
                      </circle>
                    </g>
                  ) : null;
                })}
              </g>
            ))}
            <text x={52} y={249}>
              {stamp(snaps[0].capturedAt)}
            </text>
            {snaps.length > 1 && (
              <text x={697} y={249} textAnchor="end">
                {stamp(snaps[snaps.length - 1].capturedAt)}
              </text>
            )}
          </svg>
          {snaps.length > 1 ? (
            <input
              className="wt-slider"
              aria-label="Snapshot"
              type="range"
              min={0}
              max={snaps.length - 1}
              value={index}
              onChange={(e) => hover(+e.target.value)}
            />
          ) : (
            <p>First snapshot saved. Each new forecast adds a point.</p>
          )}
          <b>
            {stamp(snaps[index].capturedAt)} · {snaps[index].runSlot} ·{" "}
            {index + 1} of {snaps.length}
          </b>
          <div className="wt-legend">
            {active.map((id) => (
              <span key={id}>
                <Dot id={id} />
                {sources[id]}{" "}
                <b>{fmt(snaps[index].days[date][id]?.[metric], unit)}</b>
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
export function Scoreboard({
  history,
  actuals,
  today,
}: {
  history: Snapshot[];
  actuals: Actual[];
  today: string;
}) {
  const fmt = useContext(WeatherFormat);
  const [lead, setLead] = useState(1),
    [period, setPeriod] = useState(30);
  const rows = scores(history, actuals, lead, period, today);
  return (
    <section className="wt-panel">
      <div className="wt-line">
        <h2>Accuracy scoreboard</h2>
        <select
          aria-label="Scoring period"
          value={period}
          onChange={(e) => setPeriod(+e.target.value)}
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={0}>All time</option>
        </select>
      </div>
      <div className="wt-strip">
        {[1, 3, 5].map((n) => (
          <button key={n} aria-pressed={n === lead} onClick={() => setLead(n)}>
            {n}-day lead
          </button>
        ))}
      </div>
      {rows.length ? (
        <div className="wt-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Provider",
                  "High MAE",
                  "Low MAE",
                  "Precip. hit",
                  "Snow hit",
                  "Days",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <th>
                    {i + 1}. {sources[r.id]}
                  </th>
                  <td>{fmt(r.high, "°C")}</td>
                  <td>{fmt(r.low, "°C")}</td>
                  <td>{fmt(r.precip, "%")}</td>
                  <td>{fmt(r.snow, "%")}</td>
                  <td>{r.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="wt-empty">
          Collecting baseline data — check back after your first completed day
          with a forecast at this lead time.
        </p>
      )}
      <p>
        Ranked by lowest mean absolute temperature error (MAE). Each day uses
        the last forecast at the chosen lead. Hit rates count correct wet/dry
        and snow/no-snow calls. Missing readings are excluded.
      </p>
      {rows.some((r) => r.estimates > 0) && (
        <p>
          Includes provisional Open-Meteo estimates where station observations
          are unavailable.
        </p>
      )}
      <h3>Recent actuals</h3>
      {actuals
        .slice(-3)
        .reverse()
        .map((a) => (
          <div className="wt-actual" key={a.date}>
            <b>{label(a.date)}</b>
            <span>
              {fmt(a.highC)} / {fmt(a.lowC)}
            </span>
            <span>
              {fmt(a.precipMm, " mm")} precip. · {fmt(a.snowCm, " cm")} snow
            </span>
            <small>{a.source}</small>
          </div>
        ))}
    </section>
  );
}
