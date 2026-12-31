// Evaluate only timestamped vehicle observations. Repeated cached polls do not advance a delay.
export function evaluate(settings, latest, previous, target, now, hour) {
  const time = latest.last_updated_at?.toMillis();
  const quiet =
    settings.from < settings.to
      ? hour >= settings.from && hour < settings.to
      : settings.from > settings.to &&
        (hour >= settings.from || hour < settings.to);
  if (
    settings.staleHours > 0 &&
    Number.isFinite(time) &&
    now - time >= settings.staleHours * 3600000 &&
    !quiet &&
    previous.overdue !== time
  ) {
    return {
      state: { ...previous, overdue: time },
      messages: [
        "Kia’s last vehicle report is " +
          Math.floor((now - time) / 3600000) +
          " hours old.",
      ],
    };
  }
  if (
    !Number.isFinite(time) ||
    time <= (previous.time ?? 0) ||
    time > now ||
    now - time > 45 * 60000 ||
    latest.last_error
  )
    return null;
  const soc = latest.retained?.ev_battery_percentage
    ? null
    : latest.ev_battery_percentage;
  const above = Number.isFinite(soc) ? soc >= target : null;
  const unlocked = latest.is_locked === false;
  const since =
    unlocked && previous.unlocked && time - previous.time <= 45 * 60000
      ? previous.since
      : time;
  const state = { ...previous, time, above, target, unlocked, since };
  const messages = [];
  if (
    settings.target &&
    above === true &&
    previous.above === false &&
    previous.target === target &&
    !quiet &&
    now - (previous.targetSent ?? 0) >= 3600000
  ) {
    messages.push("Battery reached your " + target + "% target.");
    state.targetSent = now;
  }
  if (
    settings.unlock &&
    unlocked &&
    time - since >= settings.delay * 60000 &&
    previous.unlockSession !== since &&
    !quiet &&
    now - (previous.unlockSent ?? 0) >= 3600000
  ) {
    messages.push(
      "Vehicle reported unlocked across readings " +
        Math.floor((time - since) / 60000) +
        " minutes apart.",
    );
    state.unlockSession = since;
    state.unlockSent = now;
  }
  return { state, messages };
}
