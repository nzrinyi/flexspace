// Earlier snapshots arrive in capture order. Prefer the scheduled 06 slot.
export function reconcileToday(day, today, history, openWeatherActive) {
  const preferred = history.find((s) => s.snapshotId === today + "_06");
  const earlier = [preferred, ...history]
    .filter(Boolean)
    .map((s) => s.days[today]);
  const result = { ...day };
  const ec = day.ec_official;
  const daytime = earlier.find((d) =>
    Number.isFinite(d?.ec_official?.highC),
  )?.ec_official;
  if (ec && ec.highC == null && daytime) {
    result.ec_official = {
      ...ec,
      highC: daytime.highC,
      highFromMorningSnapshot: true,
    };
    for (const k of ["precipMm", "snowCm", "precipProb"])
      result.ec_official[k] ??= daytime[k] ?? null;
  }
  if (!openWeatherActive) return result;
  const first = earlier.find((d) => d?.openweather)?.openweather;
  const current = day.openweather;
  if (!current && !first) return result;
  const blockCount = current?.blockCount ?? 0;
  // The final block can already have passed when a late manual run starts.
  const ow = {
    ...(current ?? first),
    blockCount,
    isPartialDay: blockCount < 6,
  };
  if (first) {
    if (Number.isFinite(first.highC))
      ow.highC = Math.max(first.highC, ow.highC ?? -Infinity);
    if (blockCount < (first.blockCount ?? 8)) {
      for (const k of ["precipMm", "snowCm", "precipProb"])
        ow[k] = first[k] ?? ow[k];
      ow.carriedForward = true;
    }
  }
  result.openweather = ow;
  return result;
}
