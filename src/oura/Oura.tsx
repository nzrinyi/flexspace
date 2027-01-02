import { lazy, Suspense, useRef, useEffect, useMemo, useState } from "react";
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
import { app } from "../firebase";
import { FlexBack } from "../FlexBack";
import { useInstall } from "../install";
import {
  baseline,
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
import { fmt } from "./analytics";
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
const Charts = lazy(() => import("./Charts"));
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
  const coverage = useRef<{
    from: string;
    end: string;
    rows: Day[];
    attempt: number;
  }>();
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
    const from = period ? shift(start, -30) : "0001-01-01";
    const prior =
      coverage.current?.end === end && coverage.current.attempt === attempt
        ? coverage.current
        : undefined;
    if (prior && prior.from <= from) {
      load(prior.rows);
      return;
    }
    const constraints = [where("day", ">=", from), orderBy("day")];
    if (prior) constraints.push(where("day", "<", prior.from));
    Promise.all([
      getDocsFromServer(query(list, ...constraints)),
      getDocFromServer(doc(db, ...path, "oura_meta", "sync_state")),
    ])
      .then(([snap, meta]) => {
        if (!active) return;
        const rows = [
          ...snap.docs.map((d) => d.data() as Day),
          ...(prior?.rows ?? []),
        ];
        coverage.current = { from, end, rows, attempt };
        load(rows);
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
      ) : (
        <Suspense fallback={<p role="status">Loading chart…</p>}>
          <Charts
            tab={tab}
            rows={rows}
            index={index}
            start={period ? start : rows[0].day}
            end={end}
          />
        </Suspense>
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
