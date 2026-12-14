// Approximate monthly Ottawa daytime highs, used only for outing reminders.
const highs = [-6, -4, 2, 11, 19, 24, 27, 25, 20, 13, 5, -2];
export function reminders(
  date: string,
  high: number,
  feels: number,
  precip: number,
  chance: number,
  snow: number,
) {
  const normal = highs[Number(date.slice(5, 7)) - 1];
  const alerts: string[] = [];
  if (precip > 0 || snow > 0 || chance >= 60)
    alerts.push(snow > 0 ? "Snow expected" : "Precipitation expected");
  if (feels <= -15) alerts.push("Unusually cold");
  else if (high >= normal + 8 || high >= 30 || feels >= 32)
    alerts.push("Unusually warm");
  else if (high <= normal - 8) alerts.push("Unusually cold");
  return alerts;
}
export function windLevel(speed: number) {
  return speed >= 40 ? "Strong" : speed >= 20 ? "Breezy" : "Light";
}
export function airLevel(n: number) {
  return n <= 50
    ? "Good"
    : n <= 100
      ? "Moderate"
      : n <= 150
        ? "Unhealthy for sensitive groups"
        : n <= 200
          ? "Unhealthy"
          : n <= 300
            ? "Very unhealthy"
            : "Hazardous";
}
