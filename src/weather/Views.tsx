import { Sky, Hourly, LocalWeather, PrecipWeek } from "./Conditions";
import { comparisonDay, weeklyWatch } from "./watch";
import {
  Fragment,
  createContext,
  useContext,
  useState,
  useRef,
  useLayoutEffect,
} from "react";
import {
  CircleHelp,
  ChevronDown,
  ChevronRight,
  CloudRain,
  X,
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
function Amounts({
  f,
}: {
  f: Pick<Forecast, "precipMm" | "precipProb" | "snowCm">;
}) {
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
      <Amounts
        f={{
          precipProb: stats(day, "precipProb").avg,
          precipMm: stats(day, "precipMm").avg,
          snowCm: stats(day, "snowCm").avg,
        }}
      />
    </>
  );
}
// Horizontal overflow makes the scroller the sticky containing block. Move the
// original header vertically so it always shares the table's column widths.
function usePinnedHeader(expanded: boolean) {
  const ref = useRef<HTMLTableElement>(null);
  useLayoutEffect(() => {
    if (!expanded) return;
    const table = ref.current!,
      head = table.tHead!;
    const pin = () => {
      const { top, height } = table.getBoundingClientRect();
      const offset = Math.max(0, Math.min(-top, height - head.offsetHeight));
      head.style.transform = `translateY(${offset}px)`;
    };
    const observer = new ResizeObserver(pin);
    observer.observe(table);
    observer.observe(document.body);
    window.addEventListener("scroll", pin, { passive: true });
    window.addEventListener("resize", pin);
    pin();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", pin);
      window.removeEventListener("resize", pin);
    };
  }, [expanded]);
  return ref;
}

type Selection = { date: string; id?: string };
const readings = [
  ["highC", "High", "°C"],
  ["lowC", "Low", "°C"],
  ["precipProb", "Precip. chance", "%"],
  ["precipMm", "Total precip.", " mm"],
  ["snowCm", "Snowfall", " cm"],
] as const;
function ForecastDetails({
  selection,
  latest,
  close,
  drift,
}: {
  selection: Selection;
  latest: Snapshot;
  close: () => void;
  drift: (date: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const fmt = useContext(WeatherFormat);
  const { date, id } = selection;
  const day = comparisonDay(latest, date);
  const f = id ? latest.days[date]?.[id] : undefined;
  const flags = id && f && day[id] ? outliers(day, f) : [];
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="wt-detail"
      ref={ref}
      aria-labelledby="wt-detail-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <div className="wt-line">
          <div>
            <small>{label(date)} · Ottawa</small>
            <h2 id="wt-detail-title">
              {id ? (
                <>
                  <Dot id={id} />
                  {sources[id]}
                </>
              ) : (
                "Consensus & spread"
              )}
            </h2>
          </div>
          <button aria-label="Close details" onClick={close}>
            <X size={18} />
          </button>
        </div>

        {f?.condition && <p>{f.condition}</p>}
        {id && !f && <p>This source has no forecast for this date.</p>}
        {f && id && !day[id] && (
          <p>Partial day · excluded from consensus and outlier checks.</p>
        )}
        {f?.carriedForward && (
          <p>Precipitation totals include an earlier forecast.</p>
        )}
        {f?.highFromMorningSnapshot && (
          <p>The high comes from an earlier forecast.</p>
        )}
        {!!flags.length && <em>Outlier · {flags.join(", ")}</em>}
        <div className="wt-reading">
          <span>Measure</span>
          <span>{id ? "Forecast" : "Average"}</span>
          <span>{id ? "Average" : "Range"}</span>
        </div>
        {readings.map(([key, name, unit]) => {
          const s = stats(day, key);
          const count = Object.values(day).filter((x) => finite(x[key])).length;
          return (
            <div key={key} className="wt-reading">
              <span>
                {name}
                <small>
                  {count} {count === 1 ? "source" : "sources"}
                </small>
              </span>
              <b>{fmt(id ? f?.[key] : s.avg, unit)}</b>
              <span>
                {id
                  ? fmt(s.avg, unit)
                  : count
                    ? fmt(s.low, "") + " to " + fmt(s.high, unit)
                    : "—"}
              </span>
            </div>
          );
        })}
        {f?.summary && <p className="wt-bulletin">{f.summary}</p>}
        <p>
          Averages use the sources reporting each measure. Missing values appear
          as dashes.
        </p>
        <small>Snapshot · {stamp(latest.capturedAt)}</small>
        <button
          className="wt-refresh"
          onClick={() => {
            close();
            drift(date);
          }}
        >
          <ChartNoAxesCombined size={17} /> View forecast drift
        </button>
      </div>
    </dialog>
  );
}
function InlineHours({
  date,
  close,
  details,
}: {
  date: string;
  close: () => void;
  details?: () => void;
}) {
  const fmt = useContext(WeatherFormat);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, [date]);
  return (
    <div className="wt-inline" ref={ref}>
      <button
        className="wt-collapse"
        aria-label="Close hourly forecast"
        onClick={close}
      >
        <X size={17} />
      </button>
      <Hourly key={date} date={date} fmt={fmt} />
      {details && (
        <button onClick={details}>
          Consensus details &amp; forecast drift
        </button>
      )}
    </div>
  );
}
function Outlook({
  latest,
  today,
  open,
  active,
  details,
}: {
  latest: Snapshot;
  today: string;
  open: (date: string) => void;
  active?: string;
  details: (date: string) => void;
}) {
  const fmt = useContext(WeatherFormat);
  const daily = useContext(LocalWeather).forecast?.daily;
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = shift(today, i),
      day = comparisonDay(latest, date);
    return {
      date,
      low: stats(day, "lowC").avg,
      high: stats(day, "highC").avg,
      chance: stats(day, "precipProb").avg,
      mm: stats(day, "precipMm").avg,
      snow: stats(day, "snowCm").avg,
    };
  });
  const extended =
    daily?.time.flatMap((date, i) => {
      if (date < shift(today, 7)) return [];
      const low = daily.temperature_2m_min[i],
        high = daily.temperature_2m_max[i];
      if (!finite(low) || !finite(high)) return [];
      return [
        {
          date,
          low,
          high,
          chance: daily.precipitation_probability_max[i],
          mm: daily.precipitation_sum[i],
          snow: daily.snowfall_sum[i],
        },
      ];
    }) ?? [];
  const days = [...week, ...extended];
  const wettest = Math.max(1, ...days.map((d) => d.mm ?? 0));
  const values = days.flatMap((d) => [d.low, d.high]).filter(finite);
  const min = Math.min(...values),
    range = Math.max(1, Math.max(...values) - min);
  return (
    <div className="wt-week">
      {days.map(({ date, low, high, chance, mm, snow }, i) => {
        const [weekday, short] = label(date).split(", ");
        return (
          <Fragment key={date}>
            {i === 7 && (
              <div className="wt-long">
                <h3>Extended outlook</h3>
                <small>
                  Open-Meteo · Forecasts become less certain further out.
                </small>
              </div>
            )}
            <button aria-expanded={active === date} onClick={() => open(date)}>
              <span className="wt-dayname">
                {!i ? "Today" : weekday}
                <small>{!i ? "Hourly" : short}</small>
              </span>
              <span>
                <Sky
                  code={daily?.weather_code[daily.time.indexOf(date)]}
                  size={32}
                />
              </span>
              <span className="wt-daydata">
                <span className="wt-range">
                  <span aria-label="Low">{fmt(low)}</span>
                  <span className="wt-track">
                    {finite(low) && finite(high) && (
                      <i
                        style={{
                          left: ((low - min) / range) * 100 + "%",
                          right: (1 - (high - min) / range) * 100 + "%",
                        }}
                      />
                    )}
                  </span>
                  <b aria-label="High">{fmt(high)}</b>
                </span>
                <span className="wt-rain">
                  <CloudRain size={15} />
                  {fmt(chance, "%")}
                  {finite(mm) &&
                    mm > 0 &&
                    " · " + (fmt(mm, "") === "0" ? "<1 mm" : fmt(mm, " mm"))}
                  {finite(snow) && snow > 0 && (
                    <>
                      <Snowflake size={14} />
                      {fmt(snow, " cm")}
                    </>
                  )}
                </span>
              </span>
              <span
                className="wt-gauge"
                aria-label={
                  finite(mm)
                    ? fmt(mm, " mm total precipitation")
                    : "Precipitation unavailable"
                }
              >
                {finite(mm) ? (
                  <i
                    style={{
                      height:
                        mm > 0 ? "max(3px," + (100 * mm) / wettest + "%)" : 0,
                    }}
                  />
                ) : (
                  "–"
                )}
              </span>
              {active === date ? (
                <ChevronDown size={16} />
              ) : (
                <ChevronRight size={16} />
              )}
            </button>
            {active === date && (
              <InlineHours
                date={date}
                close={() => open(date)}
                details={i < 7 ? () => details(date) : undefined}
              />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
export function Compare({
  showPrecip,
  latest,
  today,
  drift,
}: {
  showPrecip: boolean;
  latest: Snapshot;
  today: string;
  drift: (date: string) => void;
}) {
  const fmt = useContext(WeatherFormat);
  const [expanded, expand] = useState(false);
  const table = usePinnedHeader(expanded);
  const [hours, setHours] = useState<{ date: string; row: boolean }>();
  function toggle(date: string, row = false) {
    setHours((old) =>
      old?.date === date && old.row === row ? undefined : { date, row },
    );
  }
  const daily = useContext(LocalWeather).forecast?.daily;
  const [selection, select] = useState<Selection | null>(null);
  const trigger = (date: string, id?: string) => (
    <button
      className="wt-cell"
      aria-haspopup="dialog"
      aria-label={`${id ? sources[id] : "Consensus"} details for ${label(date)}`}
      onClick={() => select({ date, id })}
    />
  );
  const watch = weeklyWatch(latest, today, fmt);
  const active = !expanded
    ? []
    : ids.filter((id) => Object.values(latest.days).some((d) => d[id]));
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
              <Icon
                size={18}
                style={{
                  color:
                    Icon === Sun
                      ? "#e6a700"
                      : Icon === Snowflake
                        ? "#2989cb"
                        : undefined,
                }}
                aria-hidden
              />
              {text}
            </p>
          );
        })}
      </aside>
      <div className="wt-line">
        <h2>7-day forecast</h2>
        <button
          aria-pressed={expanded}
          onClick={() => {
            setHours(undefined);
            expand(!expanded);
          }}
        >
          {expanded ? "Consensus only" : "Compare sources"}
        </button>
      </div>
      <p>
        {expanded
          ? "High / low in °C · Tap a forecast for details."
          : "Tap a day for hourly weather. Horizontal bars show lows to highs. Blue columns show total precipitation in mm."}
      </p>
      {showPrecip && !expanded && (
        <PrecipWeek
          today={today}
          fmt={fmt}
          active={hours?.row ? undefined : hours?.date}
          open={toggle}
        />
      )}
      {hours && !hours.row && (
        <InlineHours
          date={hours.date}
          close={() => setHours(undefined)}
          details={() => select({ date: hours.date })}
        />
      )}
      {!expanded ? (
        <Outlook
          latest={latest}
          today={today}
          active={hours?.row ? hours.date : undefined}
          open={(date) => toggle(date, true)}
          details={(date) => select({ date })}
        />
      ) : (
        <div className="wt-scroll">
          <table className="wt-compare" ref={table}>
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
                      <button
                        aria-expanded={hours?.date === date}
                        onClick={() => toggle(date)}
                      >
                        {i === 0 ? "Today" : label(date).split(",")[0]}
                        <small>{label(date).split(", ")[1]}</small>
                        <Sky
                          code={daily?.weather_code[daily.time.indexOf(date)]}
                        />
                      </button>
                    </th>
                    <td className="wt-mean">
                      {trigger(date)}
                      {Object.keys(day).length ? <Consensus day={day} /> : "—"}
                    </td>
                    {active.map((id) => {
                      const f = latest.days[date]?.[id];
                      if (!f) return <td key={id}>{trigger(date, id)}—</td>;
                      const flags = day[id] ? outliers(day, f) : [];
                      return (
                        <td key={id}>
                          {trigger(date, id)}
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
                          <small>{f.condition}</small>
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
      )}
      {selection && (
        <ForecastDetails
          selection={selection}
          latest={latest}
          close={() => select(null)}
          drift={drift}
        />
      )}
      {expanded && (
        <p>
          Outliers differ from the median by at least 3°C or disagree on
          measurable precipitation or snow. Dashes indicate missing forecasts.
          Environment Canada pairs each daytime high with the following
          overnight low. Partial days are excluded from averages, watches and
          outlier checks.
        </p>
      )}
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
      <details className="wt-guide">
        <summary>
          <CircleHelp size={18} aria-hidden />
          How to read this chart
          <ChevronDown size={18} aria-hidden />
        </summary>
        <p>
          <strong>Did the forecast change?</strong> Pick one day, like Saturday.
          On Monday, a source might predict 2 cm of snow for Saturday. On
          Friday, it might predict 8 cm. That change is called drift.
        </p>
        <p>
          <strong>Follow one colour.</strong> Each colour is a weather source.
          Read left to right from older guesses to newer ones, all for the same
          day. A flat line means the forecast stayed steady. Move the slider to
          see the numbers at each update.
        </p>
        <p>
          <strong>How close was it?</strong> After the day passes, look for the
          horizontal dashed line. It shows what happened, or an estimate if
          marked “Estimated”. The closer a dot is to that line, the better the
          guess.
        </p>
      </details>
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
      <details className="wt-guide">
        <summary>
          <CircleHelp size={18} aria-hidden />
          How to read this scoreboard
          <ChevronDown size={18} aria-hidden />
        </summary>
        <p>
          <strong>Who came closest?</strong> A {lead}-day lead means we check
          the last forecast made {lead} {lead === 1 ? "day" : "days"} ahead. For
          Saturday, that’s{" "}
          {lead === 1 ? "Friday" : lead === 3 ? "Wednesday" : "Monday"}.
        </p>
        <p>
          <strong>High and Low MAE</strong> show how far off the temperatures
          were on average. If the high was 5°C, guesses of 3°C and 7°C both miss
          by 2°C. Smaller is better. The smallest average miss across highs and
          lows wins.
        </p>
        <p>
          <strong>Precip. hit and Snow hit</strong> ask two yes-or-no questions.
          Was it wet? Did it snow? Getting 8 out of 10 right is 80%. Correct dry
          days count too. The amount doesn’t affect these scores.
        </p>
        <p>
          <strong>Days</strong> counts the days we could check. A win over 30
          days tells you more than a win over just 2. A dash means there wasn’t
          enough information to score that measure.
        </p>
      </details>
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
