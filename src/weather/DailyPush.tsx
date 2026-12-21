import { useState } from "react";
import { getAuth, signInAnonymously } from "firebase/auth";
import {
  doc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import { Bell } from "lucide-react";
import { db } from "../publicDb";

const choices = {
  feels: "Feels like",
  temp: "Temperature",
  highLow: "High and low",
  wind: "Wind speed",
  chance: "Precipitation chance",
  amount: "Precipitation total",
  snow: "Snowfall",
};
type Field = keyof typeof choices;
type Settings = { enabled: boolean; time: string; fields: Field[] };
const initial: Settings = {
  enabled: false,
  time: "07:00",
  fields: ["feels", "chance", "amount", "snow"],
};
const key = "ewoDailyPush";
function read(): Settings {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? initial;
  } catch {
    return initial;
  }
}
const available =
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;
const installFirst =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
async function registration() {
  const worker = await navigator.serviceWorker.getRegistration("/weather/");
  if (!worker) throw Error("Reload EWO online to finish installing updates.");
  return navigator.serviceWorker.ready;
}
async function store(settings: Settings) {
  if (!navigator.onLine)
    throw Error("Reconnect to save notification settings.");
  if (settings.enabled) {
    if (!available)
      throw Error("Open EWO from your home screen to enable notifications.");
    if (
      Notification.permission !== "granted" &&
      (await Notification.requestPermission()) !== "granted"
    )
      throw Error(
        "Allow notifications for EWO in your device settings, then try again.",
      );
  }
  const auth = getAuth(db.app);
  await auth.authStateReady();
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
  const ref = doc(db, "ewo_devices", user.uid);
  if (!settings.enabled) {
    await deleteDoc(ref);
    if (available)
      await (
        await (await registration()).pushManager.getSubscription()
      )?.unsubscribe();
  } else {
    const manager = (await registration()).pushManager;
    const { publicKey } =
      (await getDocFromServer(doc(db, "ewo_config", "push"))).data() ?? {};
    if (!publicKey)
      throw Error(
        "Daily notifications are still being set up. Please try again later.",
      );
    const existing = await manager.getSubscription();
    const sub =
      existing ??
      (await manager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: publicKey,
      }));
    const { endpoint, keys } = sub.toJSON();
    try {
      await setDoc(ref, {
        subscription: { endpoint, keys },
        time: settings.time,
        fields: settings.fields,
        enabledAt: serverTimestamp(),
      });
    } catch (e) {
      if (!existing) await sub.unsubscribe().catch(() => {});
      throw e;
    }
  }
  localStorage.setItem(key, JSON.stringify(settings));
}

export function useDailyPush() {
  const [draft, set] = useState(read),
    [error, fail] = useState(""),
    [saving, busy] = useState(false);
  function reset() {
    const saved = read();
    set(saved);
    fail(
      saved.enabled && available && Notification.permission !== "granted"
        ? "Notifications are blocked. Check your device settings."
        : "",
    );
  }
  async function save() {
    const saved = read();
    if (JSON.stringify(saved) === JSON.stringify(draft)) return true;
    if (draft.enabled && (!draft.time || !draft.fields.length)) {
      fail("Choose a time and at least one weather detail.");
      return false;
    }
    busy(true);
    fail("");
    try {
      if (!draft.enabled && !saved.enabled)
        localStorage.setItem(key, JSON.stringify(draft));
      else await store(draft);
      return true;
    } catch (e) {
      fail(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Couldn’t save notifications. Check your connection and notification permission, then try again.",
      );
      return false;
    } finally {
      busy(false);
    }
  }
  const controls = (
    <section className="wt-push">
      <label className="wt-decimals">
        <input
          type="checkbox"
          checked={draft.enabled}
          disabled={saving || (!available && !draft.enabled)}
          onChange={(e) => {
            set({ ...draft, enabled: e.target.checked });
            fail("");
          }}
        />
        <Bell size={17} />
        Daily notification
      </label>
      {!available && (
        <p>
          {installFirst
            ? "In Safari, choose Share → Add to Home Screen. Open EWO from its icon to enable notifications (iOS 16.4 or later)."
            : "Use a browser with Web Push support to enable notifications."}
        </p>
      )}
      {draft.enabled && (
        <fieldset disabled={saving}>
          <label>
            Delivery time · Ottawa
            <input
              type="time"
              value={draft.time}
              onChange={(e) => set({ ...draft, time: e.target.value })}
            />
          </label>
          <strong>Include in the notification</strong>
          {(Object.keys(choices) as Field[]).map((k) => (
            <label className="wt-decimals" key={k}>
              <input
                type="checkbox"
                checked={draft.fields.includes(k)}
                onChange={(e) =>
                  set({
                    ...draft,
                    fields: e.target.checked
                      ? [...draft.fields, k]
                      : draft.fields.filter((f) => f !== k),
                  })
                }
              />
              {choices[k]}
            </label>
          ))}
          <p>
            Once daily on this device. Zero precipitation values are hidden.
            Delivery may be delayed. Tap Save and allow notifications when
            prompted.
          </p>
        </fieldset>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
  return { controls, reset, save, saving };
}
