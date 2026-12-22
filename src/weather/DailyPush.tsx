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
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(
            Error(
              "EWO's notification worker isn't ready. Reload online and retry.",
            ),
          ),
        12000,
      ),
    ),
  ]);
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
    let existing = await manager.getSubscription();
    const keyBytes = Uint8Array.from(
      atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")),
      (c) => c.charCodeAt(0),
    );
    const previous = existing?.options.applicationServerKey;
    if (
      existing &&
      previous &&
      (previous.byteLength !== keyBytes.length ||
        new Uint8Array(previous).some((byte, i) => byte !== keyBytes[i]))
    ) {
      await existing.unsubscribe();
      existing = null;
    }
    const sub =
      existing ??
      (await manager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes,
      }));
    const { endpoint, keys } = sub.toJSON();
    try {
      const saved = existing && (await getDocFromServer(ref)).data();
      if (
        !saved ||
        saved.subscription?.endpoint !== endpoint ||
        saved.subscription.keys?.auth !== keys?.auth ||
        saved.time !== settings.time ||
        JSON.stringify(saved.fields) !== JSON.stringify(settings.fields)
      )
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
  const [result, report] = useState("");
  async function testDisplay() {
    busy(true);
    fail("");
    report("");
    try {
      if (
        Notification.permission !== "granted" &&
        (await Notification.requestPermission()) !== "granted"
      )
        throw Error("Allow notifications in your browser’s site settings.");
      const worker = await registration();
      await worker.showNotification("EWO · Ottawa", {
        body: "Test notification from EWO",
        icon: "/ewo-192.png",
        badge: "/ewo-badge.png",
        tag: "ewo-test",
        data: { app: "weather" },
      });
      const subscription = await worker.pushManager.getSubscription();
      report(
        "Display test sent. If nothing appeared, check system notification settings and Focus mode. " +
          (subscription && read().enabled
            ? "Browser subscription found."
            : "Save to register daily delivery."),
      );
    } catch (e) {
      fail(e instanceof Error ? e.message : "Unable to display notifications.");
    } finally {
      busy(false);
    }
  }
  function reset() {
    report("");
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
    if (!draft.enabled && JSON.stringify(saved) === JSON.stringify(draft))
      return true;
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
        e instanceof Error && e.name === "NotAllowedError"
          ? "Allow notifications in browser site settings, then save again."
          : e instanceof Error && e.name === "AbortError"
            ? "Browser push registration failed. Check the browser’s push messaging service and retry."
            : e instanceof Error && e.name === "Error"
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
      {available && (
        <button type="button" disabled={saving} onClick={testDisplay}>
          Test notification
        </button>
      )}
      {result && <p role="status">{result}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
  return { controls, reset, save, saving };
}
