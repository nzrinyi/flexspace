import { useEffect, useMemo, useState } from "react";
import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { useAuthState } from "react-firebase-hooks/auth";
import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  getFirestore,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { Activity, ArrowUpRight, Moon, Sunrise } from "lucide-react";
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
import { app } from "../firebase";
import { FlexBack } from "../FlexBack";
import { useInstall } from "../install";
import {
  baseline,
  clock,
  habitDays,
  metrics,
  shift,
  value,
  type Day,
  type Metric,
} from "./analytics";
import "./oura.css";
const demo =
  import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_DATA === "true";
const named =
    getApps().find((a) => a.name === "oura") ??
    initializeApp(app.options, "oura"),
  auth = getAuth(named),
  db = getFirestore(named);
const fmt = (n: number | null, digits = 1) =>
  n == null
    ? "—"
    : n.toLocaleString(undefined, { maximumFractionDigits: digits });
const label = (day: string) =>
  new Date(day + "T12:00:00").toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const primary: Metric[] = [
  "sleep_score",
  "readiness_score",
  "activity_score",
  "hrv",
  "rhr",
  "temperature_deviation",
  "spo2",
  "efficiency",
];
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
export default function Oura({ back }: { back: () => void }) {
  useInstall("oura");
  const [user, busy] = useAuthState(auth),
    [error, fail] = useState("");
  return (
    <main className="oura">
      <header>
        <FlexBack onClick={back} />
        <strong>
          <Moon size={18} /> Oura Journal
        </strong>
        {user && <button onClick={() => signOut(auth)}>Sign out</button>}
      </header>
      {demo ? (
        <>
          <small>Sample ring · synthetic preview</small>
          <Journal uid="demo" />
        </>
      ) : busy ? (
        <p role="status">Checking sign-in…</p>
      ) : !user ? (
        <section className="oj-welcome">
          <Moon />
          <h1>Your ring journal</h1>
          <p>Sign in to see your sleep, recovery and activity.</p>
          <button
            onClick={() =>
              signInWithPopup(auth, new GoogleAuthProvider()).catch(() =>
                fail("Sign-in did not complete. Try again."),
              )
            }
          >
            Continue with Google <ArrowUpRight size={16} />
          </button>
          {error && <p role="alert">{error}</p>}
        </section>
      ) : (
        <Journal uid={user.uid} key={user.uid} />
      )}
    </main>
  );
}
function Journal({ uid }: { uid: string }) {
  const [period, setPeriod] = useState(30),
    [tab, setTab] = useState("Morning brief"),
    [data, load] = useState<Day[] | null>(null),
    [error, fail] = useState(""),
    [sync, setSync] = useState<{ time?: number; status?: string }>({}),
    [attempt, retry] = useState(0);
  const end = today(),
    start = period ? shift(end, 1 - period) : "0001-01-01";
  useEffect(() => {
    let active = true;
    load(null);
    fail("");
    if (demo) {
      void import("./sample").then((m) => {
        if (active) load(m.sampleDays(end));
      });
      return () => {
        active = false;
      };
    }
    const path = ["oura_users", uid] as const;
    const list = collection(db, ...path, "oura_daily");
    Promise.all([
      getDocsFromServer(
        period
          ? query(list, where("day", ">=", shift(start, -30)), orderBy("day"))
          : query(list, orderBy("day")),
      ),
      getDocFromServer(doc(db, ...path, "oura_meta", "sync_state")),
    ])
      .then(([snap, meta]) => {
        if (!active) return;
        load(snap.docs.map((d) => d.data() as Day));
        const m = meta.data();
        setSync({ time: m?.last_success_at?.toMillis(), status: m?.status });
      })
      .catch(
        () =>
          active &&
          fail(
            "Could not load your ring data. Check your connection and try again.",
          ),
      );
    return () => {
      active = false;
    };
  }, [uid, start, period, attempt]);
  const index = useMemo(
      () => new Map((data ?? []).map((r) => [r.day, r])),
      [data],
    ),
    rows = (data ?? []).filter((d) => d.day >= start && d.day <= end),
    last =
      (tab === "Morning brief"
        ? [...rows]
            .reverse()
            .find((d) => d.sleep_score != null || d.total_sleep != null)
        : undefined) ?? rows[rows.length - 1];
  const since = sync.time
    ? Math.max(0, Math.floor((Date.now() - sync.time) / 3600000))
    : null;
  return (
    <>
      <div className="oj-title">
        <div>
          <h1>{tab}</h1>
          <p>
            {last
              ? new Date(last.day + "T12:00:00").toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })
              : "Personal ring readings"}
          </p>
        </div>
        <small>
          {since == null
            ? "Awaiting successful sync"
            : since === 0
              ? "Synced within the hour"
              : "Synced " + since + "h ago"}
          {sync.status && sync.status !== "ok" ? " · " + sync.status : ""}
        </small>
      </div>
      <nav aria-label="Journal views">
        {["Morning brief", "Trends", "Habits", "Consistency"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
      <div className="oj-period" aria-label="Date range">
        {[14, 30, 90, 365, 0].map((p) => (
          <button
            key={p}
            aria-pressed={period === p}
            onClick={() => setPeriod(p)}
          >
            {p === 0 ? "ALL" : p === 365 ? "1Y" : p + "D"}
          </button>
        ))}
      </div>
      {error ? (
        <section role="alert">
          {error} <button onClick={() => retry((a) => a + 1)}>Retry</button>
        </section>
      ) : data === null ? (
        <p role="status">Loading readings…</p>
      ) : !last ? (
        <section>
          <Sunrise />
          <h2>No readings in this range</h2>
          <p>
            Try a longer range. First-time setup requires authorizing this ring
            and running the Oura sync.
          </p>
          <small>Your Firebase UID · {uid}</small>
        </section>
      ) : tab === "Morning brief" ? (
        <Brief d={last} index={index} />
      ) : tab === "Trends" ? (
        <Trends rows={rows} index={index} />
      ) : tab === "Habits" ? (
        <Habits rows={rows} index={index} />
      ) : (
        <Consistency
          rows={rows}
          start={period ? start : rows[0].day}
          end={end}
        />
      )}
    </>
  );
}
function Brief({ d, index }: { d: Day; index: Map<string, Day> }) {
  const stages = ["Deep", "Light", "REM", "Awake"],
    flags: string[] = [];
  for (const m of ["rhr", "hrv"] as const) {
    const b = baseline(index, d.day, m),
      v = value(d, m);
    if (
      b &&
      b.sd != null &&
      v != null &&
      (m === "rhr" ? v > b.mean + b.sd : v < b.mean - b.sd)
    )
      flags.push(
        m === "hrv"
          ? "HRV below your usual band"
          : "Resting heart rate above your usual band",
      );
  }
  if ((d.temperature_deviation ?? 0) >= 0.3)
    flags.push("Temperature deviation at least +0.3°C");
  return (
    <>
      <div className="oj-grid">
        {primary.map((m) => {
          const v = value(d, m),
            b = baseline(index, d.day, m),
            delta = v != null && b ? v - b.mean : null;
          return (
            <article key={m}>
              <span>{metrics[m][0]}</span>
              <strong>
                {fmt(v, m === "temperature_deviation" ? 2 : 1)}{" "}
                <small>{metrics[m][1]}</small>
              </strong>
              <small>
                {delta == null
                  ? "Baseline unavailable"
                  : (delta > 0 ? "+" : "") +
                    fmt(delta, 2) +
                    " vs. 30-day mean · n=" +
                    b!.n}
              </small>
            </article>
          );
        })}
      </div>
      {flags.length > 0 && (
        <section>
          <h2>
            <Activity /> Outside your baseline
          </h2>
          {flags.map((f) => (
            <p key={f}>{f}</p>
          ))}
        </section>
      )}
      <section>
        <h2>
          <Moon /> Nightly sleep stages
        </h2>
        {d.hypnogram ? (
          <>
            <div className="oj-stages">
              {Array.from(d.hypnogram, (s, i) => (
                <i
                  key={i}
                  data-stage={s}
                  title={stages[+s - 1] ?? "Unscored"}
                />
              ))}
            </div>
            <div className="oj-legend">
              {stages.map((s, i) => (
                <span key={s}>
                  <i data-stage={i + 1} />
                  {s}
                </span>
              ))}
            </div>
            <small>
              {d.bedtime?.slice(11, 16)} – {d.waketime?.slice(11, 16)} · Each
              segment is five minutes
            </small>
          </>
        ) : (
          <p>No stage timeline for this night.</p>
        )}
      </section>
    </>
  );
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
