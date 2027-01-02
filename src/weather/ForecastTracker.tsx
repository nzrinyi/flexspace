import { Current, LocalWeather, useConditions } from "./Conditions";
import { FlexBack } from "../FlexBack";
import { useDailyPush } from "./DailyPush";
import { comparisonDay } from "./watch";
import { useEffect, useRef, useState } from "react";
import {
  collection,
  doc,
  getDocs,
  getDocFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import {
  RefreshCw,
  TriangleAlert,
  Settings,
  ChartSpline,
  Trophy,
  CalendarDays,
} from "lucide-react";
import { db } from "../publicDb";
import { useInstall } from "../install";
import { Compare, Drift, Scoreboard, WeatherFormat } from "./Views";
import {
  ids,
  sources,
  dateKey,
  stamp,
  stats,
  weatherFormatter,
  label,
  type Actual,
  type Snapshot,
  type Sync,
} from "./analysis";
import "./tracker.css";
const tabs = ["Outlook", "Forecast drift", "Accuracy"];
const icons = [CalendarDays, ChartSpline, Trophy];
const syncDoc = doc(db, "weather_sync_status", "latest");
const snapshots = collection(db, "weather_snapshots");
function relative(t: string | undefined, now: number) {
  if (!t) return "Awaiting first sync";
  const m = Math.floor((now - Date.parse(t)) / 60000);
  return (
    "Last synced " +
    (m < 1
      ? "just now"
      : m < 60
        ? m + " min ago"
        : m < 1440
          ? Math.floor(m / 60) + " h ago"
          : Math.floor(m / 1440) + " d ago")
  );
}
export default function ForecastTracker({ back }: { back: () => void }) {
  useInstall("weather");
  const push = useDailyPush();
  const [decimals, setDecimals] = useState(
    () => localStorage.ewoDecimals === "true",
  );
  const [showPrecip, setShowPrecip] = useState(
    () => localStorage.ewoPrecipSummary === "true",
  );
  const fmt = weatherFormatter(decimals);
  const [now, tick] = useState(Date.now),
    [tab, select] = useState(0),
    [date, pick] = useState(() => dateKey(Date.now()));
  const [latest, setLatest] = useState<Snapshot | null>(),
    [sync, status] = useState<Sync>(),
    [history, store] = useState<Snapshot[]>(),
    [actuals, observed] = useState<Actual[]>([]),
    [busy, setBusy] = useState(false),
    [message, say] = useState(""),
    [error, fail] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const today = dateKey(now);
  const [showUV, setShowUV] = useState(() => localStorage.ewoUV !== "false");
  const [showAQI, setShowAQI] = useState(() => localStorage.ewoAQI !== "false");
  const conditions = useConditions(today);
  useEffect(() => {
    const clock = setInterval(() => tick(Date.now()), 30000);
    const stop = onSnapshot(
      syncDoc,
      (s) => status(s.data() as Sync),
      () => fail("Unable to read provider status."),
    );
    const stopLatest = onSnapshot(
      query(snapshots, orderBy("capturedAt", "desc"), limit(1)),
      (s) => setLatest(s.docs.length ? (s.docs[0].data() as Snapshot) : null),
      () =>
        fail(
          "Unable to load forecasts. Check connectivity and Firestore access.",
        ),
    );
    return () => {
      clearInterval(clock);
      stop();
      stopLatest();
    };
  }, []);
  const historyRequest = useRef<{
    key: string;
    request: Promise<[Snapshot[], Actual[]]>;
  }>();
  const needsHistory = tab !== 0;
  useEffect(() => {
    if (!needsHistory) return;
    let current = true;
    const key = JSON.stringify([latest?.snapshotId, sync?.lastAttempt]);
    if (!historyRequest.current || historyRequest.current.key !== key) {
      const request = Promise.all([
        getDocs(query(snapshots, orderBy("capturedAt"))),
        getDocs(query(collection(db, "weather_actuals"), orderBy("date"))),
      ]).then(([s, a]): [Snapshot[], Actual[]] => [
        s.docs.map((x) => x.data() as Snapshot),
        a.docs.map((x) => x.data() as Actual),
      ]);
      historyRequest.current = { key, request };
    }
    const pending = historyRequest.current;
    pending.request
      .then(([s, a]) => {
        if (current) {
          store(s);
          observed(a);
        }
      })
      .catch(() => {
        if (historyRequest.current === pending)
          historyRequest.current = undefined;
        if (current) fail("Unable to load forecast history.");
      });
    return () => {
      current = false;
    };
  }, [needsHistory, latest?.snapshotId, sync?.lastAttempt]);
  async function refresh() {
    const repo = localStorage.outingRepo || "nzrinyi/flexspace",
      token = localStorage.outingToken;
    if (!token) {
      modal.current?.showModal();
      return;
    }
    setBusy(true);
    say("Requesting a new forecast…");
    try {
      const r = await fetch(
        "https://api.github.com/repos/" +
          repo +
          "/actions/workflows/weather-collect.yml/dispatches",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ref: "main" }),
        },
      );
      if (!r.ok) {
        say("GitHub declined the request (" + r.status + "). Check settings.");
        return;
      }
      say("Collecting forecasts…");
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 8000));
        const result = (await getDocFromServer(syncDoc)).data() as
          | Sync
          | undefined;
        if (result?.lastAttempt && result.lastAttempt !== sync?.lastAttempt) {
          say(
            result.lastSyncedAt === result.lastAttempt
              ? "New snapshot saved."
              : "No forecasts returned. Previous snapshot retained.",
          );
          return;
        }
      }
      say("Still waiting. Check GitHub Actions for progress.");
    } catch {
      say("Refresh unavailable. Check your connection.");
    } finally {
      setBusy(false);
    }
  }
  const day = latest ? comparisonDay(latest, today) : {};
  const alerts =
    latest?.alerts.filter((a) => !a.expires || Date.parse(a.expires) > now) ||
    [];
  return (
    <LocalWeather.Provider value={{ ...conditions, showUV, showAQI }}>
      <main className="wt">
        <div className="wt-shell">
          <div className="wt-top">
            <FlexBack onClick={back} />
            <small>{relative(sync?.lastSyncedAt, now)}</small>
            <button
              title="EWO settings"
              aria-label="EWO settings"
              onClick={() => {
                const dialog = modal.current!;
                const form = dialog.querySelector("form")!;
                form.reset();
                push.reset();
                form.querySelector<HTMLInputElement>('[name="token"]')!.value =
                  localStorage.outingToken || "";
                form.querySelector<HTMLInputElement>('[name="repo"]')!.value =
                  localStorage.outingRepo || "nzrinyi/flexspace";
                dialog.showModal();
              }}
            >
              <Settings size={18} />
            </button>
          </div>
          <header>
            <div className="wt-location">
              <h1>EWO</h1>
              <span className="wt-kicker">{label(today)} · Ottawa, ON</span>
            </div>
            <Current
              fmt={fmt}
              high={stats(day, "highC").avg}
              low={stats(day, "lowC").avg}
            />
          </header>
          {alerts.map((a, i) => (
            <a
              key={i}
              className="wt-alert"
              href={a.url}
              target="_blank"
              rel="noreferrer"
            >
              <TriangleAlert />
              <div>
                <b>{a.title}</b>
                <small>
                  Environment Canada
                  {a.expires ? " · Until " + stamp(a.expires) : ""} · View
                  bulletin ↗
                </small>
              </div>
            </a>
          ))}
          {sync?.providers?.ec_official?.status === "error" && (
            <p>Official alerts may be out of date.</p>
          )}
          {(message || error) && <p role="status">{error || message}</p>}
          <nav>
            {tabs.map((name, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={name}
                  aria-pressed={tab === i}
                  onClick={() => select(i)}
                >
                  <Icon size={17} />
                  {name}
                </button>
              );
            })}
          </nav>
          <WeatherFormat.Provider value={fmt}>
            {!latest ? (
              <div className="wt-panel">
                {latest === undefined && !error
                  ? "Loading forecasts…"
                  : "Waiting for the first scheduled forecast."}
              </div>
            ) : tab === 0 ? (
              <Compare
                showPrecip={showPrecip}
                latest={latest}
                today={today}
                drift={(d) => {
                  pick(d);
                  select(1);
                }}
              />
            ) : !history ? (
              <div className="wt-panel">Loading history…</div>
            ) : tab === 1 ? (
              <Drift
                history={history}
                actuals={actuals}
                today={today}
                date={date}
                pick={pick}
              />
            ) : (
              <Scoreboard history={history} actuals={actuals} today={today} />
            )}
          </WeatherFormat.Provider>
          <dialog
            ref={modal}
            onCancel={(e) => {
              if (push.saving) e.preventDefault();
            }}
            onClose={(e) => {
              e.currentTarget.querySelector("form")?.reset();
              e.currentTarget.querySelectorAll("details").forEach((section) => {
                section.open = false;
              });
            }}
          >
            <form
              noValidate
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
                  e.preventDefault();
                  e.currentTarget.requestSubmit();
                }
              }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (push.saving) return;
                const data = new FormData(e.currentTarget);
                const manual =
                  (e.nativeEvent as SubmitEvent).submitter?.id ===
                  "ewo-refresh";
                const advanced = e.currentTarget.querySelector("#ewo-advanced");
                if (advanced?.hasAttribute("open")) {
                  const repo =
                    e.currentTarget.querySelector<HTMLInputElement>(
                      '[name="repo"]',
                    )!;
                  if (!repo.reportValidity()) return;

                  if (manual && !e.currentTarget.reportValidity()) return;
                } else if (manual) return;
                if (!(await push.save())) return;
                if (advanced?.hasAttribute("open")) {
                  localStorage.outingRepo = String(data.get("repo")).trim();
                  localStorage.outingToken = String(data.get("token")).trim();
                }
                const showDecimals = data.has("decimals");
                localStorage.ewoDecimals = String(showDecimals);
                setDecimals(showDecimals);
                const precip = data.has("precipSummary");
                localStorage.ewoPrecipSummary = String(precip);
                setShowPrecip(precip);
                localStorage.ewoUV = String(data.has("uv"));
                localStorage.ewoAQI = String(data.has("aqi"));
                setShowUV(data.has("uv"));
                setShowAQI(data.has("aqi"));
                modal.current?.close();
                if (manual) void refresh();
              }}
            >
              <h2>EWO settings</h2>
              <label className="wt-decimals">
                <input
                  type="checkbox"
                  name="decimals"
                  defaultChecked={decimals}
                />
                Show decimals
              </label>
              <label className="wt-decimals">
                <input
                  type="checkbox"
                  name="precipSummary"
                  defaultChecked={showPrecip}
                />
                Show weekly precipitation summary
              </label>
              <label className="wt-decimals">
                <input type="checkbox" name="uv" defaultChecked={showUV} />
                Show UV index
              </label>
              <label className="wt-decimals">
                <input type="checkbox" name="aqi" defaultChecked={showAQI} />
                Show air quality (AQI)
              </label>
              {push.controls}
              <details id="ewo-advanced" className="wt-settings-section">
                <summary>Advanced</summary>
                <h3>Manual refresh</h3>
                <p>
                  Scheduled forecasts run automatically. To request a new
                  snapshot, use a GitHub token with Actions write access.
                  Refresh credentials are shared with Little Outings and stored
                  unencrypted in this browser. Use a trusted device.
                </p>
                <label>
                  Repository
                  <input
                    name="repo"
                    required
                    pattern="[A-Za-z0-9_.\-]+/[A-Za-z0-9_.\-]+"
                  />
                </label>
                <label>
                  GitHub token
                  <input
                    type="password"
                    name="token"
                    required
                    pattern=".*\S.*"
                  />
                </label>
                <button
                  id="ewo-refresh"
                  type="submit"
                  disabled={busy || push.saving}
                >
                  <RefreshCw size={16} className={busy ? "wt-spin" : ""} />
                  {busy ? "Refreshing…" : "Save & refresh"}
                </button>
              </details>
              <details className="wt-settings-section">
                <summary>Weather sources</summary>
                {latest && (
                  <p>
                    {latest.runSlot} snapshot · {stamp(latest.capturedAt)}
                  </p>
                )}{" "}
                <div className="wt-health">
                  {ids.map((id) => {
                    const p = sync?.providers[id];
                    return (
                      <span
                        key={id}
                        className={p?.status}
                        title={p?.errorMessage || sources[id]}
                      >
                        {sources[id]} ·{" "}
                        {p?.status === "ok"
                          ? p.count + "d"
                          : p?.status || "pending"}
                      </span>
                    );
                  })}
                </div>
                {ids
                  .filter((id) => sync?.providers[id]?.status === "error")
                  .map((id) => (
                    <p key={id}>
                      {sources[id]} · {sync?.providers[id]?.errorMessage}
                      {id === "ec_official" &&
                        " · Official alerts may be out of date."}
                    </p>
                  ))}
                <p>
                  Current conditions, hourly forecasts and day icons use
                  Open-Meteo. Air quality uses CAMS via Open-Meteo.
                </p>
                <p>
                  Environment and Climate Change Canada,{" "}
                  <a href="https://open-meteo.com/">Open-Meteo</a>,
                  WeatherAPI.com, OpenWeather and{" "}
                  <a href="https://www.met.no/en">MET Norway</a> (aggregated
                  daily under{" "}
                  <a href="https://creativecommons.org/licenses/by/4.0/">
                    CC BY 4.0
                  </a>
                  ).
                </p>
              </details>
              <div className="wt-line">
                <button
                  type="button"
                  disabled={push.saving}
                  onClick={() => modal.current?.close()}
                >
                  Cancel
                </button>
                <button className="wt-refresh" disabled={push.saving}>
                  {push.saving ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </dialog>
        </div>
      </main>
    </LocalWeather.Provider>
  );
}
