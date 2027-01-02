import { createPortal } from "react-dom";
import { rememberOffline, offlineReading, forgetOffline } from "./niroCache";
import { NiroAlerts } from "./NiroAlerts";
import { Help, TileLayout } from "./NiroLayout";
import { Records } from "./NiroRecords";
import { freshness, millis } from "./niroModel";
import { Preferences, useGarage } from "./NiroPrefs";
import { NiroCharging } from "./NiroCharging";
import {
  Settings,
  Pencil,
  Check,
  X,
  BatteryCharging,
  Plug,
  Gauge,
  Lock,
  Unlock,
  Wind,
  Route,
  Car,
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
  getDocFromServer,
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
  typeof v === "number" && Number.isFinite(v)
    ? v.toLocaleString(undefined, { maximumFractionDigits: 1 }) + unit
    : "Unavailable";
const flag = (v: unknown, yes: string, no: string) =>
  v === true || v === 1 ? yes : v === false || v === 0 ? no : "Unavailable";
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
  const [updated, update] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const had = !!navigator.serviceWorker.controller;
    const changed = () => {
      if (had) update(true);
    };
    navigator.serviceWorker.addEventListener("controllerchange", changed);
    return () =>
      navigator.serviceWorker.removeEventListener("controllerchange", changed);
  }, []);
  const [refreshSlot, setRefreshSlot] = useState<HTMLDivElement | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const uid = user?.uid;
  const [reportInfo, recordInfo] = useState<DocumentData | null>(null);
  const garage = useGarage(db, uid);
  useEffect(() => {
    if (uid) {
      setTheme(
        savedPreference(
          uid + "-theme",
          ["System", "Light", "Dark"],
          savedPreference("theme", ["System", "Light", "Dark"], "System"),
        ),
      );
      setAccent(
        savedPreference(
          uid + "-accent",
          Object.keys(accents),
          savedPreference("accent", Object.keys(accents), "Teal"),
        ) as keyof typeof accents,
      );
    }
  }, [uid]);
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
      {updated && (
        <button onClick={() => location.reload()}>
          Update available · Reload
        </button>
      )}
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
          <select
            value={theme}
            onChange={(e) => {
              setTheme(e.target.value);
              localStorage.setItem(
                "niro-" + (uid ? uid + "-" : "") + "theme",
                e.target.value,
              );
            }}
          >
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
                aria-label={name}
                title={name}
                aria-pressed={accent === name}
                onClick={() => {
                  setAccent(name);
                  localStorage.setItem(
                    "niro-" + (uid ? uid + "-" : "") + "accent",
                    name,
                  );
                }}
              >
                <i style={{ background: accents[name][0] }} />
              </button>
            ))}
          </div>
        </fieldset>
        {user && (
          <>
            <Preferences garage={garage} />
            <details>
              <summary>Data and refresh</summary>
              <p>
                Scheduled every 15 minutes, 5 am to midnight in Ottawa. GitHub
                start times may vary.
              </p>
              {reportInfo && (
                <>
                  <p>Vehicle report {ottawa(reportInfo.last_updated_at)}</p>
                  <p>
                    Last successful retrieval {ottawa(reportInfo.polled_at)}
                  </p>
                  <p>
                    Last backend attempt{" "}
                    {ottawa(reportInfo.last_attempt_at ?? reportInfo.polled_at)}
                  </p>
                </>
              )}
              <div ref={setRefreshSlot} />
            </details>
            <NiroAlerts db={db} uid={user.uid} />
            <h3>Account</h3>
            <p>{user.email}</p>
            <button
              onClick={() => {
                dialog.current?.close();
                forgetOffline(user.uid);
                void signOut(account);
              }}
            >
              <LogOut /> Sign out
            </button>
          </>
        )}
      </dialog>
      {loading ? (
        <p>Checking sign-in…</p>
      ) : user ? (
        <>
          <Vehicle
            key={user.uid}
            uid={user.uid}
            email={user.email ?? ""}
            garage={garage}
            refreshSlot={refreshSlot}
            recordInfo={recordInfo}
          />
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

function Vehicle({
  email,
  garage,
  uid,
  recordInfo,
  refreshSlot,
}: {
  email: string;
  uid: string;
  refreshSlot: HTMLDivElement | null;
  recordInfo: (data: DocumentData | null) => void;
  garage: ReturnType<typeof useGarage>;
}) {
  const [state, setState] = useState<DocumentData | null>(() =>
    navigator.onLine ? null : offlineReading(uid),
  );
  const [error, setError] = useState("");
  useEffect(() => {
    recordInfo(state);
    return () => recordInfo(null);
  }, [state, recordInfo]);
  const [feedback, report] = useState(""),
    [busy, working] = useState(false),
    [cached, cache] = useState(!navigator.onLine);
  const [editing, setEditing] = useState(false);
  const nextCheck = useRef(0);
  async function refresh() {
    if (Date.now() < nextCheck.current) return;
    nextCheck.current = Date.now() + 30000;
    working(true);
    report("");
    try {
      const snap = await getDocFromServer(doc(db, "ev/latest"));
      setState(snap.data() ?? {});
      report("Latest saved snapshot checked.");
    } catch (e) {
      if ((e as { code?: string }).code === "permission-denied") {
        forgetOffline(uid);
        setState(null);
        setError("Access denied.");
      } else report("Unable to refresh. Showing the last saved reading.");
    } finally {
      working(false);
      setNow(Date.now());
    }
  }
  const pages = ["Overview", "Vehicle", "Trends", "Trips"] as const;
  const [page, setPage] = useState<(typeof pages)[number]>(
    () =>
      pages.find((p) => p === sessionStorage.getItem("niro-page-" + uid)) ??
      "Overview",
  );
  useEffect(
    () => sessionStorage.setItem("niro-page-" + uid, page),
    [page, uid],
  );
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    const stop = onSnapshot(
      doc(db, "ev/latest"),
      { includeMetadataChanges: true },
      (snapshot) => {
        cache(snapshot.metadata.fromCache);
        if (snapshot.metadata.fromCache) {
          if (!navigator.onLine) setState((old) => old ?? offlineReading(uid));
          return;
        }
        if (snapshot.exists()) rememberOffline(uid, snapshot.data());
        else forgetOffline(uid);
        setError("");
        setState(snapshot.data() ?? {});
      },
      (err) => {
        if (err.code === "permission-denied") {
          forgetOffline(uid);
          setState(null);
        }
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
  if (!state)
    return (
      <p role="status">
        {error ||
          (navigator.onLine
            ? "Checking vehicle access…"
            : "Offline. Open this vehicle online once to save a reading.")}
      </p>
    );
  const charge =
    typeof state.ev_battery_percentage === "number" &&
    state.ev_battery_percentage >= 0 &&
    state.ev_battery_percentage <= 100
      ? state.ev_battery_percentage
      : null;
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
          <div className="niro-statusbar">
            <span className="niro-age">
              {cached ? "Offline · " : ""}
              {freshness(millis(state.last_updated_at), now)}
            </span>
            <Help label="Reading details">
              Vehicle report {ottawa(state.last_updated_at)}. Last backend check{" "}
              {ottawa(state.last_attempt_at ?? state.polled_at)}. Last
              successful retrieval {ottawa(state.polled_at)}. Refresh checks the
              saved snapshot without waking the car.
              {Object.keys(state.retained ?? {}).length > 0 && (
                <>
                  {" "}
                  Last known readings:{" "}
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
                </>
              )}
            </Help>
            <span className="niro-status-spacer" />

            <button
              aria-label={editing ? "Finish editing tiles" : "Edit tiles"}
              title={editing ? "Finish editing tiles" : "Edit tiles"}
              aria-pressed={editing}
              onClick={() => setEditing(!editing)}
            >
              {editing ? <Check /> : <Pencil />}
            </button>
          </div>
          {error && <small role="status">{error}</small>}
          {refreshSlot &&
            createPortal(
              <>
                <button
                  className="niro-refresh-action"
                  disabled={busy || Date.now() < nextCheck.current}
                  onClick={refresh}
                >
                  <RefreshCw size={18} aria-hidden="true" />
                  Check saved snapshot
                </button>
                <small role="status">
                  {busy ? "Checking saved snapshot…" : feedback}
                </small>
              </>,
              refreshSlot,
            )}
          {state.last_error && <p role="alert">{state.last_error}</p>}
          <TileLayout
            edit={editing}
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
                    <div
                      className="niro-meter"
                      role="meter"
                      aria-label="Traction battery charge"
                      aria-valuetext={quantity(charge, "%")}
                      aria-valuenow={charge ?? undefined}
                      style={
                        { "--target": garage.target + "%" } as CSSProperties
                      }
                    >
                      <i
                        style={{
                          width: Math.max(0, Math.min(100, charge ?? 0)) + "%",
                        }}
                      />
                    </div>
                    <strong>
                      <Route /> {garage.distance(state.ev_driving_range)}{" "}
                      estimated range ·{" "}
                      {flag(state.ev_battery_is_charging, "Charging", "Idle")}
                    </strong>{" "}
                    <p>
                      {garage.target}% daily target · AC limit{" "}
                      {quantity(state.ev_target_range_charge_AC, "%")}
                      {state.ev_charge_limits_dc != null &&
                        state.ev_charge_limits_dc !==
                          state.ev_target_range_charge_AC && (
                          <>
                            {" "}
                            · DC limit{" "}
                            {quantity(state.ev_charge_limits_dc, "%")}
                          </>
                        )}
                    </p>
                  </section>
                ),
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
                ["Odometer", garage.distance(state.odometer)],
              ].map(([label, value], index) => {
                const Icon = icons[index];
                return {
                  name: label,
                  content: (
                    <article key={label} data-warning={value === "Unlocked"}>
                      <small>
                        <Icon /> {label}
                      </small>
                      <strong>{value}</strong>
                    </article>
                  ),
                };
              }),
              {
                name: "Charging comparison",
                wide: true,
                content: (
                  <NiroCharging
                    accountId={uid}
                    charge={charge ?? null}
                    target={garage.target}
                    home={garage.home}
                    preferred={garage.station}
                  />
                ),
              },
            ]}
          />
          {state.drive_delta > 0 && (
            <p>
              Recent activity · {garage.distance(state.drive_delta)} between
              odometer readings · {ottawa(state.drive_at)}
            </p>
          )}
        </div>
        {page === "Vehicle" && (
          <>
            <Details state={state} />
            {state.full_vin ? (
              <Controls email={email} enabled={!cached && navigator.onLine} />
            ) : (
              <section>
                <h2>
                  <Car /> Remote controls
                </h2>
                <Help label="About remote controls">
                  Remote commands require a confirmed full VIN and a connection.
                  Use Kia Connect for doors, climate, and charging.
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
        {(page === "Trends" || page === "Trips") && (
          <Records
            db={db}
            trips={page === "Trips"}
            sessionSummary={page === "Trends" ? lastCharge : undefined}
            miles={garage.miles}
          />
        )}
        {page === "Trips" && <Trips trips={state.trips ?? []} />}
      </div>
    </>
  );
}

function Details({ state }: { state: DocumentData }) {
  const sensors = [
    ["ev_target_range_charge_AC", "AC charge limit", "%"],
    ["car_battery_percentage", "12V auxiliary battery", "%"],
    ["ev_battery_is_plugged_in", "Plugged in"],
    ["ev_battery_is_charging", "Charging"],
    ["is_locked", "Locked"],
    ["air_control_is_on", "Cabin climate"],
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
  ];
  if (!sensors.length) return null;
  return (
    <section>
      <h2>
        <ShieldCheck /> Vehicle details
      </h2>
      {[
        "Security",
        "Charging and battery",
        "Comfort",
        "Maintenance and warnings",
      ].map((group) => {
        const rows = sensors.filter(
          ([k]) =>
            (k === "is_locked" || k.endsWith("_is_open")
              ? "Security"
              : k.includes("warning")
                ? "Maintenance and warnings"
                : k.includes("heater") ||
                    k.includes("defrost") ||
                    k === "air_control_is_on"
                  ? "Comfort"
                  : "Charging and battery") === group,
        );
        const danger = rows.some(([k]) =>
          k === "is_locked"
            ? state[k] === false
            : (k.endsWith("_is_open") || k.includes("warning")) &&
              state[k] === true,
        );
        const known = rows.every(([k]) => typeof state[k] === "boolean");
        return (
          <details
            className="niro-reading-group"
            key={group}
            open={danger || undefined}
          >
            <summary>
              <span>
                {group === "Maintenance and warnings" ? "Maintenance" : group}
              </span>
              <small>
                {danger
                  ? "Attention required"
                  : group === "Security" && known
                    ? "Locked and closed"
                    : group === "Maintenance and warnings" && known
                      ? "No reported warnings"
                      : ""}
              </small>
            </summary>
            {rows.map(([key, label, unit]) => (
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
          </details>
        );
      })}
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
        <p>
          Kia has not supplied daily energy totals. The odometer history above
          shows distance between vehicle readings.
        </p>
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
            <h2>Kia daily summaries</h2>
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
