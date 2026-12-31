import { Timestamp, type DocumentData } from "firebase/firestore";
// Keep a minimal offline view in the current signed-in tab only.
function key(uid: string) {
  return "niro-offline-" + uid;
}
export function forgetOffline(uid: string) {
  try {
    sessionStorage.removeItem(key(uid));
  } catch {}
}
export function rememberOffline(uid: string, data: DocumentData) {
  const allowed = [
    "ev_battery_percentage",
    "ev_driving_range",
    "ev_battery_is_charging",
    "ev_battery_is_plugged_in",
    "ev_target_range_charge_AC",
    "ev_charge_limits_dc",
    "car_battery_percentage",
    "is_locked",
    "air_control_is_on",
    "odometer",
    "last_error",
    "poll_mode",
  ];
  const saved = Object.fromEntries(
    allowed.filter((k) => k in data).map((k) => [k, data[k]]),
  );
  for (const k of ["last_attempt_at", "last_updated_at", "polled_at"])
    saved[k] = data[k]?.toMillis?.() ?? null;
  saved.retained = Object.fromEntries(
    Object.entries(data.retained ?? {}).map(([k, t]) => [
      k,
      (t as Timestamp)?.toMillis?.() ?? null,
    ]),
  );
  try {
    sessionStorage.setItem(
      key(uid),
      JSON.stringify({ saved, verified: Date.now() }),
    );
  } catch {}
}
export function offlineReading(uid: string) {
  try {
    const { saved, verified } = JSON.parse(
      sessionStorage.getItem(key(uid)) ?? "null",
    );
    if (Date.now() - verified > 86400000) return null;
    for (const k of ["last_attempt_at", "last_updated_at", "polled_at"])
      saved[k] = Number.isFinite(saved[k])
        ? Timestamp.fromMillis(saved[k])
        : null;
    for (const k of Object.keys(saved.retained))
      saved.retained[k] = Number.isFinite(saved.retained[k])
        ? Timestamp.fromMillis(saved.retained[k])
        : null;
    return saved as DocumentData;
  } catch {
    return null;
  }
}
