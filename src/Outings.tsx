import { useState, useEffect, useRef } from "react";
import {
  collection,
  getDocsFromServer,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { db } from "./outingsDb";
import { napFit, readNap, shareOuting, type Nap } from "./outingsFamily";
import { OutingWeather } from "./OutingWeather";
import { useOutingsInstall } from "./outingsInstall";
import { facilities } from "./facilities";
import "./outings.css";
type Session = (typeof facilities)[number] & {
  id: string;
  title: string;
  startIso: string;
  endIso: string;
  startTime: string;
  endTime: string;
  date: string;
  isCancelled: boolean;
  isPlayFree: boolean;
  reservationRequired?: boolean;
  holidayWarning: string | null;
  holidayScheduleVerified: boolean;
  notes: string;
  lastScrapedAt: string;
};
type Health = {
  lastSuccess: string;
  lastAttempt: string;
  eventCount: number;
  status: string;
  errorMessage: string;
};
const zone = "America/Toronto";
const dateKey = (n: number) =>
  new Date(n).toLocaleDateString("sv-SE", { timeZone: zone });
const day = (s: string) => new Date(s + "T12:00Z");
const shift = (s: string, n: number) =>
  new Date(+day(s) + 86400000 * n).toISOString().slice(0, 10);
const label = (s: string) =>
  day(s).toLocaleDateString("en-CA", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: zone,
  });
const time = (s: string) =>
  (+s.slice(0, 2) % 12 || 12) +
  s.slice(2) +
  (+s.slice(0, 2) < 12 ? " am" : " pm");
const stamp = (s: string) =>
  new Date(s).toISOString().replace(/[-:]/g, "").replace(".000", "");
function Share({ e }: { e: Session }) {
  const [toast, notify] = useState("");
  const timer = useRef<number>();
  useEffect(() => () => clearTimeout(timer.current), []);
  async function share() {
    const message =
      (e.isCancelled ? "Cancelled: " : "Want to do ") +
      e.title +
      " at " +
      e.facilityName +
      " on " +
      label(e.date) +
      " at " +
      time(e.startTime) +
      "–" +
      time(e.endTime) +
      (e.isCancelled ? "." : "?") +
      " (~" +
      e.driveMinutes +
      " min drive" +
      (e.isPlayFree ? ", Play Free" : "") +
      ") — Verify: " +
      e.sourceUrl;
    notify(await shareOuting(e.title, message));
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => notify(""), 2600);
  }
  return (
    <>
      <button className="share" onClick={share}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="m8 11 8-5M8 13l8 5" />
          <circle cx="5" cy="12" r="3" />
          <circle cx="19" cy="5" r="3" />
          <circle cx="19" cy="19" r="3" />
        </svg>
        Share
      </button>
      {toast && (
        <span role="status" className="copied">
          {toast}
        </span>
      )}
    </>
  );
}
function Fit({ value }: { value: string }) {
  return value ? (
    <span className={value === "Ideal window" ? "ideal" : "overlap"}>
      {value}
    </span>
  ) : null;
}
function Actions({ e }: { e: Session }) {
  const start = stamp(e.startIso),
    end = stamp(e.endIso),
    location = e.facilityName + ", " + e.address,
    details = [
      e.reservationRequired && "Reservation required",
      e.notes,
      e.holidayWarning,
      e.sourceUrl,
    ]
      .filter(Boolean)
      .join("\n");
  const google = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: start + "/" + end,
    location,
    details,
  });
  const esc = (s: string) =>
    s.replace(/([\\,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
  const file = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Little Outings//Ottawa//EN",
    "BEGIN:VEVENT",
    "UID:" + e.id + "@flexspace-1.web.app",
    "DTSTAMP:" + stamp(new Date().toISOString()),
    "DTSTART:" + start,
    "DTEND:" + end,
    "SUMMARY:" + esc(e.title),
    "LOCATION:" + esc(location),
    "DESCRIPTION:" + esc(details),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return (
    <div className="oa">
      <Share e={e} />
      <a href={e.sourceUrl} target="_blank" rel="noreferrer">
        Verify source{" "}
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M4 12 12 4M5 4h7v7" />
        </svg>
      </a>
      {!e.isCancelled && (
        <>
          <a
            href={"https://calendar.google.com/calendar/render?" + google}
            target="_blank"
            rel="noreferrer"
          >
            + <span>Add to </span>Google Calendar
          </a>
          <a
            download={e.id + ".ics"}
            href={
              "data:text/calendar;charset=utf-8," + encodeURIComponent(file)
            }
          >
            ↓ .ics
          </a>
        </>
      )}
    </div>
  );
}
function Card({
  e,
  nap,
  detail = false,
}: {
  e: Session;
  nap: Nap;
  detail?: boolean;
}) {
  const fit = napFit(e, nap);
  return (
    <article
      className={
        e.category + (!detail && fit === "Overlaps nap" ? " dimmed" : "")
      }
    >
      <Fit value={fit} />
      <span className="activity-kind">
        {e.category === "swim" ? "Swimming" : e.category}
      </span>
      <b>
        {time(e.startTime)} – {time(e.endTime)}
      </b>
      <h3>{e.title}</h3>
      {e.facilityName} · ~{e.driveMinutes} min drive · {e.distanceKm} km
      <div>
        {[
          e.isCancelled && "Cancelled",
          e.isPlayFree && "Play Free",
          e.reservationRequired && "Reservation required",
          /warm pool/i.test(e.title) && "Warm pool",
          e.holidayWarning,
          e.holidayScheduleVerified && "Holiday schedule verified",
        ].map((x) => x && <mark key={x}>{x}</mark>)}
      </div>
      {e.notes && <p>{e.notes}</p>}
      <Actions e={e} />
    </article>
  );
}
function ago(s: string, now: number) {
  if (!s) return "No sync yet";
  const m = Math.floor((now - Date.parse(s)) / 60000);
  return (
    "Last synced " +
    (m < 1
      ? "just now"
      : m < 60
        ? m + "m ago"
        : m < 1440
          ? Math.floor(m / 60) + "h ago"
          : Math.floor(m / 1440) + "d ago")
  );
}
const names = [
  "St-Laurent",
  "Canterbury",
  "Splash Wave",
  "Lowertown",
  "Starr Central",
  "OPL St-Laurent",
  "OPL Vanier",
  "OPL Rideau",
  "OPL Elmvale Acres",
];
const flags = [
  "Morning · before noon",
  "Afternoon · after 2:30 pm",
  "Play Free only",
  "Hide cancelled",
];
export default function Outings({ back }: { back: () => void }) {
  useOutingsInstall();
  const [phone, setPhone] = useState(
    () => matchMedia("(max-width: 760px)").matches,
  );
  const [sources, showSources] = useState(false);
  const [picked, pick] = useState("");
  const sheet = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const media = matchMedia("(max-width: 760px)");
    const update = () => setPhone(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [nap, setNap] = useState(readNap);
  const [saved, showSaved] = useState(false);
  const [now, tick] = useState(Date.now),
    [events, set] = useState<Session[]>([]),
    [health, status] = useState<Record<string, Health>>({}),
    [busy, loading] = useState("Loading schedules…"),
    [msg, say] = useState(""),
    [cat, category] = useState("All"),
    [mode, view] = useState("Today"),
    [offset, page] = useState(0),
    [filters, toggle] = useState<string[]>([]),
    [selected, select] = useState<Session>(),
    [sort, order] = useState("Time");
  const modal = useRef<HTMLDialogElement>(null);
  const today = dateKey(now),
    tomorrow = shift(today, 1);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  async function fetchData() {
    const [a, b] = await Promise.all([
      getDocsFromServer(
        query(collection(db, "events"), where("date", ">=", today)),
      ),
      getDocsFromServer(collection(db, "sync_status")),
    ]);
    const results = a.docs.map((x) => ({ ...x.data(), id: x.id }) as Session);
    set(results);
    const h = Object.fromEntries(b.docs.map((x) => [x.id, x.data() as Health]));
    status(h);
    return { results, h };
  }
  useEffect(() => {
    function failed() {
      loading("");
      showSaved(true);
    }
    const stopEvents = onSnapshot(
      query(collection(db, "events"), where("date", ">=", today)),
      { includeMetadataChanges: true },
      (snap) => {
        set(snap.docs.map((x) => ({ ...x.data(), id: x.id }) as Session));
        showSaved(snap.metadata.fromCache);
        loading("");
      },
      failed,
    );
    const stopStatus = onSnapshot(
      collection(db, "sync_status"),
      (snap) =>
        status(
          Object.fromEntries(snap.docs.map((x) => [x.id, x.data() as Health])),
        ),
      failed,
    );
    return () => {
      stopEvents();
      stopStatus();
    };
  }, [today]);
  async function refresh(inputs?: { facility: string; schedule: string }) {
    say("");
    try {
      const token = localStorage.outingToken;
      if (!token) {
        loading("Refreshing…");
        await fetchData();
        return;
      }
      loading("Scraping in progress…");
      const response = await fetch(
        "https://api.github.com/repos/" +
          localStorage.outingRepo +
          "/actions/workflows/scrape.yml/dispatches",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ref: "main", inputs }),
        },
      );
      if (!response.ok) {
        say(
          "GitHub declined refresh (" + response.status + "). Check settings.",
        );
        return;
      }
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 10000));
        const { results, h } = await fetchData();
        if (
          facilities.every(
            ({ facilityId: id }) =>
              h[id]?.lastAttempt &&
              h[id].lastAttempt !== health[id]?.lastAttempt &&
              (h[id].eventCount === 0 ||
                h[id].status === "error" ||
                results.some(
                  (e) =>
                    e.facilityId === id &&
                    e.lastScrapedAt === h[id].lastSuccess,
                )),
          )
        ) {
          say(
            inputs
              ? h[inputs.facility]?.errorMessage ||
                  "Import finished. Check the schedule."
              : "Refresh finished. Check facility status below.",
          );
          return;
        }
      }
      say("Still waiting. Check GitHub Actions for progress.");
    } catch {
      say("Refresh unavailable. Check your connection and settings.");
    } finally {
      loading("");
    }
  }
  const has = (x: string) => filters.includes(x);
  const check = (x: string, checked: boolean) => (
    <label key={x}>
      <input
        type="checkbox"
        checked={checked}
        onChange={() =>
          toggle(has(x) ? filters.filter((v) => v !== x) : [...filters, x])
        }
      />
      {x}
    </label>
  );
  const [am, pm, free, hide] = flags.map(has);
  const list = events
    .filter(
      (e) =>
        Date.parse(e.endIso) > now &&
        !has(e.facilityName) &&
        (!has("Hide nap conflicts") || napFit(e, nap) !== "Overlaps nap") &&
        (cat === "All" ||
          e.category === cat.toLowerCase() ||
          (cat === "Swimming" && e.category === "swim")) &&
        ((!am && !pm) ||
          (am && e.startTime < "12:00") ||
          (pm && e.startTime > "14:30")) &&
        (!free || e.isPlayFree) &&
        (!hide || !e.isCancelled),
    )
    .sort(
      (a, b) =>
        (sort === "Distance"
          ? a.distanceKm - b.distanceKm
          : sort === "Drive time"
            ? a.driveMinutes - b.driveMinutes
            : 0) ||
        a.startIso.localeCompare(b.startIso) ||
        a.driveMinutes - b.driveMinutes,
    );
  const month = mode === "Month";
  const anchor = new Date(
    Date.UTC(
      day(today).getUTCFullYear(),
      day(today).getUTCMonth() + offset,
      1,
      12,
    ),
  );
  const first = month
    ? anchor.toISOString().slice(0, 10)
    : shift(today, 7 * offset);
  const start = shift(first, -((day(first).getUTCDay() + 6) % 7));
  const inMonth = (date: string) => date.slice(0, 7) === first.slice(0, 7);
  const focusDate = inMonth(picked)
    ? picked
    : (list
        .map((e) => e.date)
        .filter(inMonth)
        .sort()[0] ?? (offset === 0 ? today : first));
  const categories = ["All", "Swimming", "Gymnastics", "Library", "Skating"];
  const sortControl = (
    <select
      aria-label="Sort by"
      value={sort}
      onChange={(e) => order(e.target.value)}
    >
      {["Time", "Drive time", "Distance"].map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
  const activeFilters = filters.filter(
    (x) => nap.enabled || x !== "Hide nap conflicts",
  ).length;
  const groups: [string, Session[]][] = [
    [
      "Happening now",
      list.filter((e) => !e.isCancelled && Date.parse(e.startIso) <= now),
    ],
    [
      "Up next today",
      list.filter(
        (e) =>
          e.date === today && (e.isCancelled || Date.parse(e.startIso) > now),
      ),
    ],
    ["Tomorrow", list.filter((e) => e.date === tomorrow)],
  ];
  const latest = Object.values(health)
    .map((x) => x.lastSuccess)
    .filter(Boolean)
    .sort()
    .pop();
  function open(e?: Session) {
    select(e);
    modal.current?.querySelector("form")?.reset();
    modal.current
      ?.querySelector<HTMLInputElement>("[name=napEnd]")
      ?.setCustomValidity("");
    modal.current?.showModal();
    if (modal.current) modal.current.scrollTop = 0;
  }
  return (
    <div className="out">
      <div className="ow">
        <div className="obar">
          <button onClick={back}>‹ Flex Space</button>
          {phone ? (
            <button
              className="sourceToggle"
              aria-expanded={sources}
              onClick={() => showSources(!sources)}
              aria-label="Facility status"
            >
              {ago(latest || "", now).replace("Last synced", "Synced")}{" "}
              {sources ? "▴" : "▾"}
            </button>
          ) : (
            <small>{ago(latest || "", now)}</small>
          )}
          <button aria-label="Settings" onClick={() => open()}>
            ⚙
          </button>
          <button className="on" disabled={!!busy} onClick={() => refresh()}>
            {busy ? <span role="status">{busy}</span> : "↻ Refresh"}
          </button>
        </div>
        <header>
          <small>OTTAWA, ON　 /　 {label(today)}</small>
          <h1>Little Outings</h1>
          <div>Swims, skating, gymnastics & library programs</div>
          <svg viewBox="0 0 360 175" aria-hidden="true">
            <circle cx="190" cy="95" r="72" fill="#ffbf49" />
            <path
              d="M170 82v6m36-6v6m-25 9q7 10 15 0"
              stroke="#26394a"
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
            <path d="M15 175Q60 90 140 119T360 107V175" fill="#45bcb9" />
            <g fill="none" strokeWidth="9" stroke="#255567">
              <path d="M263 145V57a16 16 0 0 1 32 0M310 147V57a16 16 0 0 1 32 0M263 82h47m-47 24h47" />
            </g>
            <circle cx="95" cy="113" r="40" fill="#fff9ef" />
            <path
              d="M55 113q22-23 48-10Q86 85 95 73a40 40 0 0 1 40 40q-12-17-32-10q18 16 8 46a40 40 0 0 1-56-36"
              fill="#fa735a"
            />
            <path
              d="M0 175Q62 128 122 145T249 136T360 139V175"
              fill="#2585ae"
            />
            <path
              fill="white"
              d="M30 51h58m-41 0q14-35 29 0"
              stroke="white"
              strokeWidth="14"
              strokeLinecap="round"
            />
          </svg>
        </header>
        {!month && <OutingWeather today={today} />}
        {saved && (
          <p role="status">
            {events.length
              ? "Showing saved schedules. Times may have changed."
              : "No saved sessions available. Connect to load schedules."}
          </p>
        )}
        <div className="health" hidden={phone && !sources}>
          {facilities.map((f, i) => {
            const h = health[f.facilityId];
            return (
              <a
                key={f.facilityId}
                href={f.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className={h?.status}
                title={h?.errorMessage || h?.status || "Awaiting sync"}
              >
                ●　{names[i]} ↗
              </a>
            );
          })}
        </div>
        {msg && <p role="status">{msg}</p>}
        {Object.values(health).some((x) => x.status === "error") && (
          <p>
            Red facilities failed to sync. Saved times may be outdated.{" "}
            {facilities.some(
              (f) =>
                f.category === "swim" &&
                health[f.facilityId]?.status === "error",
            ) && (
              <>
                City schedule unavailable.{" "}
                <button onClick={() => open()}>Paste schedule</button>
              </>
            )}
          </p>
        )}
        <div className="opanel">
          <div className="obar">
            {["Today", "Week", "Month"].map((x) => (
              <button
                key={x}
                aria-pressed={mode === x}
                className={mode === x ? "on" : ""}
                onClick={(e) => {
                  if (phone && window.scrollY > 0) {
                    const panel = e.currentTarget.closest(".opanel");
                    requestAnimationFrame(() =>
                      panel?.scrollIntoView({ block: "start" }),
                    );
                  }
                  pick("");
                  view(x);
                  page(0);
                }}
              >
                {x}
              </button>
            ))}
            {phone ? (
              <button
                className="filters-open"
                onClick={() => {
                  sheet.current?.showModal();
                  if (sheet.current) sheet.current.scrollTop = 0;
                }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path d="M1 6h5m4 0h9M1 14h9m4 0h5" />
                  <circle cx="8" cy="6" r="2" />
                  <circle cx="12" cy="14" r="2" />
                </svg>
                Filters{activeFilters ? " · " + activeFilters : ""}
              </button>
            ) : (
              sortControl
            )}
          </div>
          {phone ? (
            <>
              <div className="quick-row">
                <select
                  aria-label="Activity"
                  value={cat}
                  onChange={(e) => category(e.target.value)}
                >
                  {categories.map((x) => (
                    <option key={x} value={x}>
                      {x === "All" ? "All activities" : x}
                    </option>
                  ))}
                </select>{" "}
                {sortControl}
              </div>
              <dialog ref={sheet} aria-label="Filters" className="filter-sheet">
                <div className="sheet-head">
                  <h2>Filters</h2>
                  <button onClick={() => toggle([])}>Reset</button>
                </div>
                {flags.map((x) => check(x, has(x)))}
                {nap.enabled &&
                  check("Hide nap conflicts", has("Hide nap conflicts"))}
                <h3>Facilities</h3>
                {facilities.map((f) =>
                  check(f.facilityName, !has(f.facilityName)),
                )}
                <div className="sheet-foot">
                  <button className="on" onClick={() => sheet.current?.close()}>
                    Done
                  </button>
                </div>
              </dialog>
            </>
          ) : (
            <>
              {" "}
              <div className="obar">
                {categories.map((x) => (
                  <button
                    key={x}
                    className={cat === x ? "on" : ""}
                    onClick={() => category(x)}
                  >
                    {x}
                  </button>
                ))}
                <details>
                  <summary>Facilities ▾</summary>
                  <div>
                    {facilities.map((f) =>
                      check(f.facilityName, !has(f.facilityName)),
                    )}
                  </div>
                </details>
              </div>
              <div className="obar">
                {flags.map((x) => check(x, has(x)))}
                {nap.enabled &&
                  check("Hide nap conflicts", has("Hide nap conflicts"))}
              </div>
            </>
          )}
        </div>
        {phone && mode === "Week" && shift(start, 6) < today && (
          <p>
            Only upcoming outings are shown.{" "}
            <button onClick={() => page(0)}>This week</button>
          </p>
        )}
        {mode === "Today" ? (
          groups.map(([title, items], i) =>
            i === 0 && !items.length ? null : (
              <section key={title}>
                <h2>
                  {title}　<small>{label(i === 2 ? tomorrow : today)}</small>
                </h2>
                <div className="ocards">
                  {items.map((e) => (
                    <Card key={e.id} e={e} nap={nap} />
                  ))}
                </div>
                {!items.length && (
                  <div className="empty">
                    {busy ||
                      (!events.length
                        ? "No schedule loaded. Use the facility links above to verify times."
                        : "No matching sessions.")}
                  </div>
                )}
              </section>
            ),
          )
        ) : (
          <>
            <div className="obar date-nav">
              <button
                aria-label="Previous period"
                onClick={() => {
                  pick("");
                  page(offset - 1);
                }}
              >
                ‹
              </button>
              <strong>
                {month
                  ? anchor.toLocaleDateString("en-CA", {
                      month: "long",
                      year: "numeric",
                      timeZone: zone,
                    })
                  : label(start) + " – " + label(shift(start, 6))}
              </strong>
              <button
                aria-label="Next period"
                onClick={() => {
                  pick("");
                  page(offset + 1);
                }}
              >
                ›
              </button>
            </div>
            {phone && month && (
              <div className="date-picker">
                {["M", "T", "W", "T", "F", "S", "S"].map((x, i) => (
                  <b key={i}>{x}</b>
                ))}
                {Array.from({ length: 42 }, (_, i) => {
                  const date = shift(start, i),
                    count = list.filter((e) => e.date === date).length;
                  if (!inMonth(date))
                    return date < first ? <span key={date} /> : null;
                  return (
                    <button
                      key={date}
                      aria-label={label(date) + ", " + count + " outings"}
                      aria-pressed={focusDate === date}
                      aria-current={date === today ? "date" : undefined}
                      onClick={() => pick(date)}
                    >
                      {Number(date.slice(-2))}
                      {count > 0 && <i />}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="ogrid">
              {Array.from({ length: month ? 42 : 7 }, (_, i) => {
                const date = shift(start, i),
                  items = list.filter((e) => e.date === date);
                if (phone && (month ? date !== focusDate : date < today))
                  return null;
                return (
                  <div key={date} className={date === today ? "current" : ""}>
                    <b>{label(date)}</b>
                    {phone && !items.length && (
                      <small> · No matching outings</small>
                    )}
                    {items.map((e) => (
                      <button
                        key={e.id}
                        className={
                          e.category +
                          (!month && napFit(e, nap) === "Overlaps nap"
                            ? " dimmed"
                            : "")
                        }
                        onClick={() => open(e)}
                      >
                        {!month && <Fit value={napFit(e, nap)} />}
                        <span className="activity-kind">{e.category}</span>
                        {e.isCancelled ? "Cancelled " : ""}
                        {time(e.startTime)}
                        {phone && " – " + time(e.endTime)} · {e.title}
                        <br />
                        {e.facilityName}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          </>
        )}
        <p>Drive estimates from 103 Prince Albert St · Ottawa local time</p>
        <p>
          Recreation schedules © City of Ottawa ·{" "}
          <a href="https://github.com/ottrec/scraper">
            OttRec data © Patrick Gaskin
          </a>
        </p>
        <dialog
          ref={modal}
          className="out-detail"
          aria-label={selected?.title || "Settings"}
        >
          <button
            style={{ float: "right" }}
            onClick={() => modal.current?.close()}
          >
            Close
          </button>
          {selected ? (
            <>
              <h2>{label(selected.date)}</h2>
              <Card e={selected} nap={nap} detail />
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const next = {
                  enabled: data.has("napEnabled"),
                  start: String(data.get("napStart")),
                  end: String(data.get("napEnd")),
                  buffer: Number(data.get("napBuffer")),
                };
                if (next.start >= next.end) {
                  const el =
                    e.currentTarget.querySelector<HTMLInputElement>(
                      "[name=napEnd]",
                    )!;
                  el.setCustomValidity("Choose an end time after nap start.");
                  el.reportValidity();
                  return;
                }
                setNap(next);
                localStorage.setItem("outings.nap", JSON.stringify(next));
                localStorage.outingRepo = data.get("repo");
                localStorage.outingToken = data.get("token");
                modal.current?.close();
                if (
                  (e.nativeEvent as SubmitEvent).submitter?.id ===
                  "quick-import"
                ) {
                  const schedule = String(data.get("schedule") || "").trim();
                  if (
                    !schedule ||
                    !localStorage.outingToken ||
                    !localStorage.outingRepo
                  ) {
                    say(
                      "Provide a schedule, repository and Actions token in settings.",
                    );
                    return;
                  }
                  void refresh({
                    facility: String(data.get("facility")),
                    schedule,
                  });
                }
              }}
            >
              <h2>Settings</h2>
              <fieldset
                className="nap"
                onInput={(e) =>
                  e.currentTarget
                    .querySelector<HTMLInputElement>("[name=napEnd]")
                    ?.setCustomValidity("")
                }
              >
                <legend>Toddler Nap Window</legend>
                <label>
                  <input
                    type="checkbox"
                    name="napEnabled"
                    defaultChecked={nap.enabled}
                  />{" "}
                  Enable Nap Window Filter
                </label>
                <div>
                  <label>
                    Nap Start
                    <input
                      required
                      type="time"
                      name="napStart"
                      defaultValue={nap.start}
                    />
                  </label>
                  <label>
                    Nap End
                    <input
                      required
                      type="time"
                      name="napEnd"
                      defaultValue={nap.end}
                    />
                  </label>
                </div>
                <label>
                  Drive + Prep Buffer (minutes)
                  <input
                    type="number"
                    name="napBuffer"
                    min="0"
                    max="1440"
                    required
                    defaultValue={nap.buffer}
                  />
                </label>
                <button className="on">Save settings</button>
              </fieldset>
              <h3>Refresh settings</h3>Leave blank to reload Firestore only.
              GitHub credentials stay in this browser’s local storage,
              accessible to scripts on this site. Use a trusted device.
              <label>
                GitHub repository
                <input
                  name="repo"
                  placeholder="owner/repo"
                  pattern="[A-Za-z0-9_.\-]+/[A-Za-z0-9_.\-]+"
                  defaultValue={localStorage.outingRepo}
                />
              </label>
              <label>
                Actions write token
                <input
                  name="token"
                  type="password"
                  defaultValue={localStorage.outingToken}
                />
              </label>
              <button className="on">Save refresh settings</button>
              <h3>Paste schedule / Quick Import</h3>
              <p>
                Send public City schedules only to GitHub Actions. Paste a dated
                HTML table, tab-separated table with date heading, or one line
                per session. Imports add or update matching times without
                clearing other sessions.
              </p>
              <label>
                City facility
                <select name="facility">
                  {facilities
                    .filter((f) => f.category === "swim")
                    .map((f) => (
                      <option key={f.facilityId} value={f.facilityId}>
                        {f.facilityName}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Schedule
                <textarea
                  name="schedule"
                  maxLength={40000}
                  rows={5}
                  placeholder={today + " Public Swim 10:00–11:30"}
                />
              </label>
              <button id="quick-import" disabled={!!busy}>
                Save and import
              </button>
            </form>
          )}
        </dialog>
      </div>
    </div>
  );
}
