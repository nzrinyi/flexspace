import { useState } from "react";
import {
  fmt,
  baseline,
  clock,
  habitDays,
  metrics,
  shift,
  value,
  type Day,
  type Metric,
} from "./analytics";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Scatter,
} from "recharts";
const label = (day: string) =>
  new Date(day + "T12:00:00").toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
const trendMetrics: Metric[] = [
  "hrv",
  "rhr",
  "total_sleep",
  "deep_sleep",
  "rem_sleep",
  "temperature_deviation",
  "active_calories",
];
function SelectMetric({
  options,
  metric,
  onChange,
  title,
}: {
  options: Metric[];
  metric: Metric;
  onChange: (v: Metric) => void;
  title: string;
}) {
  return (
    <label>
      {title}
      <select
        value={metric}
        onChange={(e) => onChange(e.target.value as Metric)}
      >
        {options.map((m) => (
          <option key={m} value={m}>
            {metrics[m][0]}
          </option>
        ))}
      </select>
    </label>
  );
}
const tip = {
  backgroundColor: "#222c2b",
  borderColor: "#496058",
  borderRadius: 10,
};
export default function Charts({
  tab,
  rows,
  index,
  start,
  end,
}: {
  tab: string;
  rows: Day[];
  index: Map<string, Day>;
  start: string;
  end: string;
}) {
  if (tab === "Trends") return <Trends rows={rows} index={index} />;
  if (tab === "Habits") return <Habits rows={rows} index={index} />;
  return <Consistency rows={rows} start={start} end={end} />;
}
function Trends({ rows, index }: { rows: Day[]; index: Map<string, Day> }) {
  const [metric, set] = useState<Metric>("hrv"),
    [overlay, overlaySet] = useState(false);
  const other: Metric =
      metric === "active_calories"
        ? "rhr"
        : metric === "hrv"
          ? "total_sleep"
          : "hrv",
    otherName =
      (metric === "active_calories" ? "Next-day " : "") + metrics[other][0];
  const data = calendar(rows[0].day, rows[rows.length - 1].day).map((day) => {
    const b = baseline(index, day, metric);
    return {
      day,
      reading: value(index.get(day), metric),
      band: b && b.sd != null ? [b.mean - b.sd, b.mean + b.sd] : null,
      mean: b?.mean,
      other: value(
        index.get(metric === "active_calories" ? shift(day, 1) : day),
        other,
      ),
    };
  });
  return (
    <section>
      <div className="oj-controls">
        <SelectMetric
          title="Nightly metric"
          options={trendMetrics}
          metric={metric}
          onChange={set}
        />
        <label>
          <input
            type="checkbox"
            checked={overlay}
            onChange={(e) => overlaySet(e.target.checked)}
          />{" "}
          Overlay {otherName}
        </label>
      </div>
      <p>Shaded band · prior 30 calendar days, mean ± one standard deviation</p>
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={data}>
          <CartesianGrid vertical={false} stroke="#33413d" />
          <XAxis dataKey="day" tickFormatter={label} minTickGap={28} />
          <YAxis yAxisId="main" width={52} unit={metrics[metric][1]} />
          {overlay && (
            <YAxis
              yAxisId="other"
              orientation="right"
              unit={metrics[other][1]}
            />
          )}
          <Tooltip contentStyle={tip} />
          <Area
            yAxisId="main"
            name="Baseline band"
            dataKey="band"
            fill="#699781"
            stroke="none"
          />
          <Line
            yAxisId="main"
            name="Baseline mean"
            dataKey="mean"
            stroke="#81978d"
            strokeDasharray="3 4"
            dot={false}
          />
          <Line
            yAxisId="main"
            name={metrics[metric][0]}
            dataKey="reading"
            stroke="#b8e4c4"
            dot={{ r: 2 }}
          />
          {overlay && (
            <Line
              yAxisId="other"
              name={otherName}
              dataKey="other"
              stroke="#f2b689"
              dot={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </section>
  );
}
function Habits({ rows, index }: { rows: Day[]; index: Map<string, Day> }) {
  const options = [
    ...new Set(
      rows.flatMap((r) => [
        ...(r.tags ?? []).map((x) => "Tag:" + x),
        ...(r.workouts ?? [])
          .filter((w) => w.activity)
          .map((w) => "Workout:" + w.activity),
      ]),
    ),
  ].sort();
  const [choice, set] = useState(""),
    [metric, setMetric] = useState<Metric>("hrv");
  const habit = options.includes(choice) ? choice : options[0],
    keys: Metric[] = ["hrv", "rhr", "deep_sleep", "rem_sleep", "sleep_score"];
  if (!habit)
    return (
      <section>
        <h2>No tagged days or workouts yet</h2>
        <p>Your comparisons appear after a tag or workout has been synced.</p>
      </section>
    );
  const chart = habitDays(rows, index, habit, metric);
  return (
    <section>
      <label>
        Tag or activity
        <select value={habit} onChange={(e) => set(e.target.value)}>
          {options.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <p>
        Next calendar day’s average after days with and without this habit. An
        association does not establish cause.
      </p>
      <table>
        <thead>
          <tr>
            <th>Metric</th>
            <th>With</th>
            <th>Without</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((m) => {
            const g = habitDays(rows, index, habit, m);
            return (
              <tr key={m}>
                <th>{metrics[m].join(" · ")}</th>
                {[g.withHabit, g.without].map((s, i) => (
                  <td key={i}>
                    {fmt(s?.mean ?? null)} <small>n={s?.n ?? 0}</small>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <SelectMetric
        title="Compare means"
        options={keys}
        metric={metric}
        onChange={setMetric}
      />
      <ResponsiveContainer width="100%" height={160}>
        <BarChart
          data={[
            { group: "With", mean: chart.withHabit?.mean },
            { group: "Without", mean: chart.without?.mean },
          ]}
        >
          <XAxis dataKey="group" />
          <YAxis />
          <Tooltip contentStyle={tip} />
          <Bar dataKey="mean" fill="#b8e4c4" maxBarSize={45} />
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}
function calendar(start: string, end: string) {
  const days = [];
  for (let d = start; d <= end; d = shift(d, 1)) days.push(d);
  return days;
}
function Consistency({
  rows,
  start,
  end,
}: {
  rows: Day[];
  start: string;
  end: string;
}) {
  const [m, set] = useState<Metric>("sleep_score");
  const index = new Map(rows.map((d) => [d.day, d])),
    dates = calendar(start, end),
    v = rows.map((d) => value(d, m)).filter((x): x is number => x != null),
    min = Math.min(...v),
    max = Math.max(...v);
  const hours = rows.map((d) => {
    const b = clock(d.bedtime),
      w = clock(d.waketime);
    return { day: d.day, bed: b != null && b >= 12 ? b - 24 : b, wake: w };
  });
  return (
    <>
      <section>
        <h2>Sleep timing</h2>
        <p>Local clock time · evening through morning</p>
        <ResponsiveContainer width="100%" height={230}>
          <ComposedChart data={hours}>
            <XAxis dataKey="day" tickFormatter={label} minTickGap={30} />
            <YAxis tickFormatter={(n) => ((24 + Math.floor(n)) % 24) + ":00"} />
            <Tooltip
              contentStyle={tip}
              formatter={(n) => {
                const mins = Math.round(Number(n) * 60 + 1440) % 1440;
                return (
                  Math.floor(mins / 60) +
                  ":" +
                  String(mins % 60).padStart(2, "0")
                );
              }}
            />
            <Legend />
            <Scatter name="Bedtime" dataKey="bed" fill="#b8e4c4" />
            <Scatter name="Wake time" dataKey="wake" fill="#f2b689" />
          </ComposedChart>
        </ResponsiveContainer>
      </section>
      <section>
        <SelectMetric
          title="Daily calendar"
          options={["sleep_score", "hrv", "readiness_score", "steps"]}
          metric={m}
          onChange={set}
        />
        <p>
          {label(start)} – {label(end)} · darker to brighter,{" "}
          {fmt(v.length ? min : null)}–{fmt(v.length ? max : null)}{" "}
          {metrics[m][1]}
        </p>
        <div className="oj-calendar">
          <div style={{ gridTemplateRows: "repeat(7, 14px)" }}>
            {dates.map((day, i) => {
              const n = value(index.get(day), m);
              return (
                <span
                  key={day}
                  style={{
                    gridRowStart:
                      i === 0
                        ? ((new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7) +
                          1
                        : undefined,
                    background:
                      n == null
                        ? "#283130"
                        : "hsl(145 35% " +
                          (30 +
                            45 * (max === min ? 1 : (n - min) / (max - min))) +
                          "%)",
                  }}
                  title={day + " · " + fmt(n) + " " + metrics[m][1]}
                />
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
