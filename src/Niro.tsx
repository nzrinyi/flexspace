import { Help, TileLayout } from "./NiroLayout";
import { NiroCharging } from "./NiroCharging";
import {
  Settings,
  X,
  BatteryCharging,
  Plug,
  Gauge,
  Lock,
  Unlock,
  Wind,
  Route,
  Car,
  ChartLine,
  Zap,
  RefreshCw,
  Thermometer,
  Battery,
  CircleStop,
  ShieldCheck,
  History as Clock,
  LogOut,
} from "lucide-react";
import { useEffect, useState, useRef, type CSSProperties } from "react";
import { useAuthState } from "react-firebase-hooks/auth";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  getAuth,
} from "firebase/auth";
import { initializeApp, getApps } from "firebase/app";
import {
  addDoc,
  collection,
  doc,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  type DocumentData,
} from "firebase/firestore";
import { app } from "./firebase";
import { FlexBack } from "./FlexBack";
import { useInstall } from "./install";
import "./niro.css";

const vehicleApp =
  getApps().find((a) => a.name === "niro") ??
  initializeApp(app.options, "niro");
const account = getAuth(vehicleApp);
const db = getFirestore(vehicleApp);
const labels = {
  force: "Force refresh (wake car)",
  climate: "Precondition climate",
  lock: "Lock",
  unlock: "Unlock",
  charge_start: "Start charge",
  charge_stop: "Stop charge",
};
type Action = keyof typeof labels;
const quantity = (v: unknown, unit: string) =>
  typeof v === "number"
    ? v.toLocaleString(undefined, { maximumFractionDigits: 1 }) + unit
    : "Unavailable";
const flag = (v: unknown, yes: string, no: string) =>
  v == null ? "Unavailable" : v ? yes : no;
function ottawa(t?: Timestamp) {
  return (
    t?.toDate().toLocaleString("en-CA", {
      timeZone: "America/Toronto",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }) ?? "—"
  );
}

function lastCharge(rows: DocumentData[]) {
  let active = false,
    summary = "",
    first: number | null = null,
    began: Timestamp | undefined,
    latest: number | null = null;
  for (const row of rows) {
    const charging = row.ev_battery_is_charging;
    if (charging == null) continue;
    const soc = row.ev_battery_percentage;
    const at = row.last_updated_at ?? row.polled_at;
    if (charging && !active) {
      first = null;
      latest = null;
      began = at;
    }
    if (charging || active) {
      if (typeof soc === "number") {
        first ??= soc;
        latest = soc;
      }
      summary =
        (charging ? "Charging" : "Last observed charge") +
        " · " +
        (first == null
          ? "Charge level unavailable"
          : first + "% → " + latest + "%") +
        " · approx. " +
        ottawa(began) +
        " – " +
        ottawa(at);
    }
    active = Boolean(charging);
  }
  return summary;
}

function age(value: Timestamp | undefined, now: number) {
  if (!value) return "Awaiting first reading";
  const minutes = Math.max(0, Math.floor((now - value.toMillis()) / 60000));
  return minutes < 1
    ? "Just now"
    : minutes < 60
      ? minutes + " min ago"
      : Math.floor(minutes / 60) + " h ago";
}

const accents = {
  Teal: ["#106958", "#84dec7"],
  Ocean: ["#205f9d", "#90c7ff"],
  Violet: ["#704294", "#d4abfa"],
  Amber: ["#825510", "#f3cb79"],
  Rose: ["#983c61", "#ffaccf"],
};
function savedPreference(key: string, choices: string[], fallback: string) {
  try {
    const v = localStorage.getItem("niro-" + key);
    return v && choices.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}
export default function Niro({ back }: { back: () => void }) {
  useInstall("niro");
  const [user, loading] = useAuthState(account);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState(() =>
    savedPreference("theme", ["System", "Light", "Dark"], "System"),
  );
  const [accent, setAccent] = useState(
    () =>
      savedPreference(
        "accent",
        Object.keys(accents),
        "Teal",
      ) as keyof typeof accents,
  );
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      localStorage.setItem("niro-theme", theme);
      localStorage.setItem("niro-accent", accent);
    } catch {}
  }, [theme, accent]);
  return (
    <main
      className="niro"
      data-theme={theme}
      style={
        {
          "--accent-light": accents[accent][0],
          "--accent-dark": accents[accent][1],
        } as CSSProperties
      }
    >
      <header className="niro-toolbar">
        <FlexBack onClick={back} />
        <h1>
          Niro EV <small>2026 Wave</small>
        </h1>
        <button
          className="niro-gear"
          aria-label="Niro settings"
          onClick={() => dialog.current?.showModal()}
        >
          <Settings />
        </button>
      </header>
      <dialog
        ref={dialog}
        aria-labelledby="niro-settings-title"
        className="niro-settings"
      >
        <div className="niro-line">
          <h2 id="niro-settings-title">Settings</h2>
          <button
            aria-label="Close settings"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <label>
          Appearance
          <select value={theme} onChange={(e) => setTheme(e.target.value)}>
            {["System", "Light", "Dark"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend>Accent colour</legend>
          <div className="niro-swatches">
            {(Object.keys(accents) as (keyof typeof accents)[]).map((name) => (
              <button
                key={name}
                aria-pressed={accent === name}
                onClick={() => setAccent(name)}
              >
                <i style={{ background: accents[name][0] }} />
                {name}
              </button>
            ))}
          </div>
        </fieldset>
      </dialog>
      {loading ? (
        <p>Checking sign-in…</p>
      ) : user ? (
        <>
          <Vehicle key={user.uid} email={user.email ?? ""} />
          <button onClick={() => signOut(account)}>
            <LogOut /> Sign out
          </button>
        </>
      ) : (
        <button
          onClick={() =>
            signInWithPopup(account, new GoogleAuthProvider()).catch(() =>
              setError("Google sign-in did not complete. Please try again."),
            )
          }
        >
          Continue with Google
        </button>
      )}
      {error && !user && <p role="alert">{error}</p>}
    </main>
  );
}

function Vehicle({ email }: { email: string }) {
  const [state, setState] = useState<DocumentData | null>(null);
  const [error, setError] = useState("");
  const pages = ["Overview", "Vehicle", "Trends", "Trips"] as const;
  const [page, setPage] = useState<(typeof pages)[number]>("Overview");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    const stop = onSnapshot(
      doc(db, "ev/latest"),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.fromCache) return;
        setError("");
        setState(snapshot.data() ?? {});
      },
      (err) => {
        setState(null);
        setError(
          err.code === "permission-denied"
            ? "Access denied. This Google account isn’t on the vehicle access list."
            : "Vehicle data unavailable. Check your connection.",
        );
      },
    );
    return () => {
      stop();
      clearInterval(timer);
    };
  }, []);
  if (!state) return <p role="status">{error || "Checking vehicle access…"}</p>;
  const charge = state.ev_battery_percentage;
  const icons = [Plug, Zap, Battery, Lock, Wind, Gauge];
  return (
    <>
      <div
        className="niro-navigation"
        role="tablist"
        aria-label="Dashboard views"
      >
        {pages.map((name, index) => (
          <button
            role="tab"
            key={name}
            id={"tab-" + name}
            aria-controls={"panel-" + name}
            aria-selected={page === name}
            tabIndex={page === name ? 0 : -1}
            onClick={() => setPage(name)}
            onKeyDown={(e) => {
              const next =
                e.key === "ArrowRight"
                  ? (index + 1) % 4
                  : e.key === "ArrowLeft"
                    ? (index + 3) % 4
                    : e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? 3
                        : null;
              if (next === null) return;
              e.preventDefault();
              setPage(pages[next]);
              document.getElementById("tab-" + pages[next])?.focus();
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={"panel-" + page} aria-labelledby={"tab-" + page}>
        <div hidden={page !== "Overview"}>
          <p>
            Car reported {ottawa(state.last_updated_at)} · Checked{" "}
            {ottawa(state.polled_at)}{" "}
            <Help label="About update times">
              Car reported is the vehicle timestamp. Checked is the most recent
              successful cached sync.
            </Help>
          </p>
          {state.drive_delta > 0 && (
            <p>
              <Route /> {quantity(state.drive_delta, " km")} between odometer
              readings · {ottawa(state.drive_at)}
            </p>
          )}

          {Object.keys(state.retained ?? {}).length > 0 && (
            <p role="status">
              Last known readings{" "}
              <Help label="About retained readings">
                Kia supplied a partial update. These values come from the last
                available vehicle report.
              </Help>{" "}
              {Object.entries({
                ev_battery_percentage: "battery",
                ev_driving_range: "range",
                ev_battery_is_charging: "charging",
                ev_battery_is_plugged_in: "plug",
                ev_target_range_charge_AC: "AC limit",
              })
                .filter(([key]) => key in state.retained)
                .map(
                  ([key, label]) =>
                    label + " (" + age(state.retained[key], now) + ")",
                )
                .join(", ")}
              .
            </p>
          )}
          {state.last_error && <p role="alert">{state.last_error}</p>}
          <TileLayout
            user={email}
            tiles={[
              {
                name: "Traction battery",
                wide: true,
                content: (
                  <section className="niro-power">
                    <small>
                      <BatteryCharging /> Traction battery
                    </small>
                    <h2>{quantity(charge, "%")}</h2>
                    <div className="niro-meter">
                      <i
                        style={{
                          width: Math.max(0, Math.min(100, charge ?? 0)) + "%",
                        }}
                      />
                    </div>
                    <p>
                      80% daily target · AC limit{" "}
                      {quantity(state.ev_target_range_charge_AC, "%")}
                    </p>
                    <strong>
                      <Route /> {quantity(state.ev_driving_range, " km")}{" "}
                      estimated range
                    </strong>
                  </section>
                ),
              },
              {
                name: "Charging comparison",
                wide: true,
                content: <NiroCharging charge={charge ?? null} />,
              },
              ...[
                [
                  "Charge port",
                  flag(
                    state.ev_battery_is_plugged_in,
                    "Plugged in",
                    "Unplugged",
                  ),
                ],
                [
                  "Charging",
                  flag(state.ev_battery_is_charging, "Charging", "Idle"),
                ],
                [
                  "12V auxiliary battery",
                  quantity(state.car_battery_percentage, "%"),
                ],
                ["Doors", flag(state.is_locked, "Locked", "Unlocked")],
                ["Cabin climate", flag(state.air_control_is_on, "On", "Off")],
                ["Odometer", quantity(state.odometer, " km")],
              ].map(([label, value], index) => {
                const Icon = icons[index];
                return {
                  name: label,
                  content: (
                    <article key={label}>
                      <small>
                        <Icon /> {label}
                      </small>
                      <strong>{value}</strong>
                      {label.startsWith("12V") &&
                        typeof state.car_battery_percentage === "number" &&
                        state.car_battery_percentage < 50 && (
                          <mark>Low auxiliary charge</mark>
                        )}
                    </article>
                  ),
                };
              }),
            ]}
          />
        </div>
        {page === "Vehicle" && (
          <>
            <Details state={state} />
            {state.full_vin ? (
              <Controls email={email} enabled />
            ) : (
              <section>
                <h2>
                  <Car /> Remote controls
                </h2>
                <Help label="About remote controls">
                  Kia supplies a partial VIN for this car. Use Kia Connect for
                  doors, climate, and charging.
                </Help>
                <a
                  href="https://kiaconnect.ca/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Kia Connect ↗
                </a>
              </section>
            )}
          </>
        )}
        {page === "Trends" && <History now={now} />}
        {page === "Trips" && <Trips trips={state.trips ?? []} />}
      </div>
    </>
  );
}

function Details({ state }: { state: DocumentData }) {
  const sensors = [
    ["ev_charge_limits_dc", "DC charge limit", "%"],
    ["ev_estimated_current_charge_duration", "Charge remaining", " min"],
    ["ev_battery_precondition_enabled", "Battery preconditioning"],
    ["defrost_is_on", "Defrost"],
    ["steering_wheel_heater_is_on", "Steering wheel heat"],
    ["tire_pressure_all_warning_is_on", "Tire pressure warning"],
    ["washer_fluid_warning_is_on", "Washer fluid warning"],
    ["brake_fluid_warning_is_on", "Brake fluid warning"],
    ["hood_is_open", "Hood"],
    ["trunk_is_open", "Trunk"],
    ["sunroof_is_open", "Sunroof"],
    ...["front_left", "front_right", "back_left", "back_right"].flatMap(
      (side) =>
        ["door", "window"].map((part) => [
          side + "_" + part + "_is_open",
          side.replace("_", " ") + " " + part,
        ]),
    ),
  ].filter(([key]) => state[key] != null);
  if (!sensors.length) return null;
  return (
    <section>
      <h2>
        <ShieldCheck /> Vehicle details · {sensors.length} readings
      </h2>
      {sensors.map(([key, label, unit]) => (
        <div className="niro-line" key={key}>
          <span>{label}</span>
          <b>
            {unit
              ? quantity(state[key], unit)
              : key.endsWith("_open")
                ? flag(state[key], "Open", "Closed")
                : flag(state[key], "On", "Off")}
          </b>
        </div>
      ))}
    </section>
  );
}

function Trips({ trips }: { trips: DocumentData[] }) {
  const totals = (key: string) =>
    trips.reduce((total, t) => total + (t[key] ?? 0), 0);
  const complete = (key: string) =>
    trips.every((t) => typeof t[key] === "number");
  const km = totals("distance");
  const parts = [
    ["engine_consumption", "Driving"],
    ["climate_consumption", "Climate"],
    ["onboard_electronics_consumption", "Accessories"],
    ["battery_care_consumption", "Battery care"],
  ].filter(([key]) => complete(key));
  const total = parts.reduce((sum, [key]) => sum + totals(key), 0);
  return (
    <section>
      <h2>
        <Zap /> Trip energy
      </h2>
      {!trips.length ? (
        <p>Waiting for Kia to report trip energy.</p>
      ) : (
        <>
          <p>
            {trips.length} recent Kia records ·{" "}
            {trips[trips.length - 1].start.slice(0, 10)} to{" "}
            {trips[0].start.slice(0, 10)}
          </p>
          {complete("distance") && km > 0 && complete("total_consumed") && (
            <h3>
              {quantity(totals("total_consumed") / 10 / km, " kWh/100 km")} over{" "}
              {quantity(km, " km")}
            </h3>
          )}
          {complete("regenerated_energy") && (
            <p>
              {quantity(totals("regenerated_energy") / 1000, " kWh")} recovered
              through braking
            </p>
          )}
          {total > 0 &&
            parts.map(([key, label]) => (
              <div key={key}>
                <div className="niro-line">
                  {label}
                  <b>{quantity(totals(key) / 1000, " kWh")}</b>
                </div>
                <div className="niro-bar">
                  <i style={{ width: (100 * totals(key)) / total + "%" }} />
                </div>
              </div>
            ))}
          <section>
            <h2>Recent trips</h2>
            {trips.map((t, i) => (
              <div className="niro-line" key={i}>
                {t.start.slice(5, 16).replace("T", " ")}
                <b>
                  {quantity(t.distance, " km")} ·{" "}
                  {quantity(
                    t.total_consumed == null ? null : t.total_consumed / 1000,
                    " kWh",
                  )}
                </b>
              </div>
            ))}
          </section>
        </>
      )}
    </section>
  );
}

const metrics = [
  ["ev_battery_percentage", "Charge", "%"],
  ["ev_driving_range", "Range", " km"],
  ["car_battery_percentage", "12V", "%"],
  ["odometer", "Odometer", " km"],
];
function History({ now }: { now: number }) {
  const [days, setDays] = useState(7);
  const [metric, setMetric] = useState(0);
  const [rows, setRows] = useState<DocumentData[]>([]);
  const [error, setError] = useState("");
  const [field, label, unit] = metrics[metric];
  useEffect(
    () =>
      onSnapshot(
        query(
          collection(db, "ev_history"),
          orderBy("polled_at", "desc"),
          limit(2000),
        ),
        (snap) => setRows(snap.docs.map((d) => d.data()).reverse()),
        () => setError("History unavailable."),
      ),
    [],
  );
  const end = Math.max(now, rows[rows.length - 1]?.polled_at.toMillis() ?? 0);
  const start = end - days * 86400000;
  const session = lastCharge(rows);
  const period = rows.filter((r) => r.polled_at.toMillis() >= start);
  const samples = period.filter((r) => Number.isFinite(r[field]));
  const values = samples.map((r) => r[field]);
  const low = Math.min(...values),
    high = Math.max(...values);
  const pts = samples.map((r) => [
    4 + (292 * (r.polled_at.toMillis() - start)) / (end - start),
    high === low ? 45 : 82 - (74 * (r[field] - low)) / (high - low),
  ]);
  const distance = period.map((r) => r.odometer).filter(Number.isFinite);
  const delta = values[values.length - 1] - values[0];
  const date = (time: number) =>
    new Date(time).toLocaleString("en-CA", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  return (
    <section>
      <div className="niro-line">
        <h2>
          <ChartLine /> Trends
        </h2>
        <select
          aria-label="History period"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          <option value={1}>24 hours</option>
          <option value={7}>7 days</option>
          <option value={30}>30 days</option>
        </select>
      </div>
      <div className="niro-tabs">
        {metrics.map(([, title], i) => (
          <button
            key={title}
            aria-pressed={metric === i}
            onClick={() => setMetric(i)}
          >
            {title}
          </button>
        ))}
      </div>
      {session && (
        <p>
          <Plug /> {session}
        </p>
      )}
      {error || samples.length < 2 ? (
        <p>{error || "Your trend will appear after two readings."}</p>
      ) : (
        <>
          <h3>
            {quantity(values[values.length - 1], unit)} · {delta > 0 ? "+" : ""}
            {quantity(delta, unit === "%" ? " pts" : unit)}
          </h3>
          <small>
            {samples.length} readings · Low {quantity(low, unit)} · High{" "}
            {quantity(high, unit)}
          </small>
          <figure>
            <svg viewBox="0 0 300 90" role="img" aria-label={label + " trend"}>
              <path
                d="M4 8H296M4 45H296M4 82H296"
                stroke="currentColor"
                opacity=".18"
              />
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                points={pts.map((p) => p.join(",")).join(" ")}
              />
              {pts.map(([x, y], i) => (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={i === pts.length - 1 ? 3 : 1.5}
                  fill="currentColor"
                >
                  <title>
                    {date(samples[i].polled_at.toMillis())} ·{" "}
                    {quantity(values[i], unit)}
                  </title>
                </circle>
              ))}
            </svg>
            <figcaption className="niro-line">
              {date(start)}
              <span>{date(end)}</span>
            </figcaption>
          </figure>
          {distance.length > 1 && (
            <p>
              <Route />{" "}
              {quantity(distance[distance.length - 1] - distance[0], " km")}{" "}
              driven between odometer readings
            </p>
          )}
        </>
      )}
    </section>
  );
}

function Controls({ email, enabled }: { email: string; enabled: boolean }) {
  const [temp, setTemp] = useState(21);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [commands, setCommands] = useState<DocumentData[]>([]);
  useEffect(
    () =>
      onSnapshot(
        query(
          collection(db, "ev_commands"),
          orderBy("created_at", "desc"),
          limit(5),
        ),
        (s) => setCommands(s.docs.map((d) => ({ ...d.data(), id: d.id }))),
        () => setError("Could not load command status."),
      ),
    [],
  );
  async function submit(action: Action) {
    const warning =
      action === "force"
        ? "This wakes the vehicle and uses its 12V battery. "
        : "";
    if (
      !confirm(
        warning +
          "Queue " +
          labels[action] +
          (action === "climate" ? " at " + temp + " °C" : "") +
          "?",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await addDoc(collection(db, "ev_commands"), {
        action,
        temperature: temp,
        requested_by: email,
        status: "pending",
        expires_at: Timestamp.fromMillis(Date.now() + 15 * 60000),
        created_at: serverTimestamp(),
      });
    } catch {
      setError("Command could not be queued. Check access and connectivity.");
    } finally {
      setBusy(false);
    }
  }
  const icons = {
    lock: Lock,
    unlock: Unlock,
    charge_start: Zap,
    charge_stop: CircleStop,
    climate: Thermometer,
    force: RefreshCw,
  };
  function button(action: Action) {
    const Icon = icons[action];
    return (
      <button
        disabled={!enabled || busy || !navigator.onLine}
        onClick={() => submit(action)}
      >
        <Icon />
        {labels[action]}
      </button>
    );
  }
  return (
    <section>
      <h2>
        <Car /> Vehicle controls · {enabled ? "Available" : "Read only"}
      </h2>
      {!enabled && (
        <p>
          Kia supplied a partial VIN. Use Kia Connect for remote controls until
          a full VIN is available.
        </p>
      )}
      <h3>Doors</h3>
      <div className="niro-controls">
        {button("lock")}
        {button("unlock")}
      </div>
      <h3>Charging</h3>
      <div className="niro-controls">
        {button("charge_start")}
        {button("charge_stop")}
      </div>
      <h3>Climate</h3>
      <div className="niro-controls">
        <select
          disabled={!enabled}
          aria-label="Cabin temperature"
          value={temp}
          onChange={(e) => setTemp(Number(e.target.value))}
        >
          {[20, 21, 22].map((n) => (
            <option key={n} value={n}>
              {n} °C
            </option>
          ))}
        </select>
        {button("climate")}
      </div>
      <h3>Vehicle status</h3>
      {button("force")}
      {enabled && (
        <p>
          <Help label="How to send a queued command">
            Run process_queue within 15 minutes.
          </Help>{" "}
          <a
            href="https://github.com/nzrinyi/flexspace/actions/workflows/poll-ev.yml"
            target="_blank"
            rel="noreferrer"
          >
            Open workflow ↗
          </a>
        </p>
      )}
      {commands.length > 0 && (
        <h3>
          <Clock /> Recent requests
        </h3>
      )}
      {error && <p role="alert">{error}</p>}
      <ul aria-live="polite">
        {commands.map((c) => (
          <li key={c.id}>
            {labels[c.action as Action]} · {c.status}
            {c.message && " — " + c.message}
          </li>
        ))}
      </ul>
    </section>
  );
}
