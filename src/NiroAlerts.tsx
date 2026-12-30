import { useEffect, useState } from "react";
import {
  doc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  type Firestore,
} from "firebase/firestore";
export function NiroAlerts({ db, uid }: { db: Firestore; uid: string }) {
  const [target, T] = useState(false),
    [unlock, U] = useState(false),
    [delay, D] = useState(30),
    [staleHours, setStaleHours] = useState(0),
    [from, F] = useState(22),
    [to, E] = useState(7),
    [msg, M] = useState(""),
    [busy, B] = useState(true);
  const ref = doc(db, "ev_devices", uid);
  const supported =
    "Notification" in window &&
    "PushManager" in window &&
    "serviceWorker" in navigator;
  useEffect(() => {
    let active = true;
    getDocFromServer(ref)
      .then((s) => {
        if (!active) return;
        const d = s.data();
        if (d) {
          T(d.target);
          U(d.unlock);
          D(d.delay);
          setStaleHours(d.staleHours ?? 0);
          F(d.from);
          E(d.to);
        }
      })
      .catch(() => active && M("Unable to read alert preferences."))
      .finally(() => active && B(false));
    return () => {
      active = false;
    };
  }, [db, uid]);
  async function save() {
    B(true);
    try {
      if (!target && !unlock && !staleHours) {
        await deleteDoc(ref);
        M("Alerts disabled.");
        return;
      }
      if ((await Notification.requestPermission()) !== "granted")
        throw Error("Allow notifications in browser settings.");
      const reg = await navigator.serviceWorker.register(
        "/niro/alerts-worker.js",
        { scope: "/niro/", updateViaCache: "none" },
      );
      if (!reg.active && reg.installing) {
        const worker = reg.installing;
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => finish(false), 15000);
          function finish(ok: boolean) {
            clearTimeout(timeout);
            worker.removeEventListener("statechange", change);
            if (ok) resolve();
            else reject(Error("Push service is unavailable. Try again."));
          }
          function change() {
            if (worker.state === "activated") finish(true);
            else if (worker.state === "redundant") finish(false);
          }
          worker.addEventListener("statechange", change);
          change();
        });
      }
      const { publicKey } =
        (await getDocFromServer(doc(db, "ewo_config/push"))).data() ?? {};
      if (!publicKey) throw Error("Push delivery has not been configured.");
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: Uint8Array.from(
            atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")),
            (v) => v.charCodeAt(0),
          ),
        }));
      const { endpoint, keys } = sub.toJSON();
      await setDoc(ref, {
        target,
        unlock,
        delay,
        staleHours,
        from,
        to,
        subscription: { endpoint, keys },
      });
      M("Alerts saved for this device.");
    } catch (e) {
      M(e instanceof Error ? e.message : "Unable to save alerts.");
    } finally {
      B(false);
    }
  }
  return (
    <details>
      <summary>Vehicle notifications</summary>
      {supported ? (
        <>
          <p>Deliver to this device. Times are in Ottawa.</p>
          <label>
            <input
              type="checkbox"
              checked={target}
              onChange={(e) => T(e.target.checked)}
            />{" "}
            Charging target reached
          </label>
          <label>
            <input
              type="checkbox"
              checked={unlock}
              onChange={(e) => U(e.target.checked)}
            />{" "}
            Vehicle remains unlocked
          </label>
          <label>
            Unlocked delay
            <select value={delay} onChange={(e) => D(+e.target.value)}>
              {[15, 30, 60].map((n) => (
                <option value={n} key={n}>
                  {n} minutes
                </option>
              ))}
            </select>
          </label>
          <label>
            Vehicle report overdue
            <select
              value={staleHours}
              onChange={(e) => setStaleHours(+e.target.value)}
            >
              {[0, 6, 12, 24, 48].map((n) => (
                <option key={n} value={n}>
                  {n ? n + " hours" : "Off"}
                </option>
              ))}
            </select>
          </label>
          {[
            [from, F, "Quiet from"],
            [to, E, "Quiet until"],
          ].map(([v, f, l]) => (
            <label key={String(l)}>
              {String(l)}
              <select
                value={Number(v)}
                onChange={(e) => (f as typeof F)(+e.target.value)}
              >
                {Array.from({ length: 24 }, (_, n) => (
                  <option key={n} value={n}>
                    {String(n).padStart(2, "0")}:00
                  </option>
                ))}
              </select>
            </label>
          ))}
          <button disabled={busy} onClick={save}>
            Save notifications
          </button>
        </>
      ) : (
        <p>
          Push is unavailable here. On iPhone, open Flex Space from the Home
          Screen.
        </p>
      )}
      <p role="status">{msg}</p>
    </details>
  );
}
