import { shift, type Day } from "./analytics";
export function sampleDays(end: string): Day[] {
  return Array.from({ length: 100 }, (_, i) => {
    const day = shift(end, i - 99),
      k = Math.sin(i * 0.7),
      m = Math.cos(i * 0.3);
    return {
      day,
      hrv: Math.round(47 + 8 * k),
      rhr: Math.round(54 + 4 * m),
      sleep_score: Math.round(82 + 6 * k),
      activity_score: Math.round(77 + 10 * m),
      readiness_score: Math.round(83 + 5 * k),
      temperature_deviation: 0.2 * m,
      spo2: 96.5 + 0.5 * k,
      efficiency: 90 + 3 * k,
      steps: Math.round(7400 + 2200 * k),
      active_calories: Math.round(360 + 80 * k),
      total_sleep: 27000 + 1800 * k,
      deep_sleep: 5000 + 500 * k,
      rem_sleep: 6500 + 700 * k,
      bedtime: shift(day, -1) + "T22:" + String(30 + (i % 27)) + ":00-05:00",
      waketime: day + "T06:" + String(10 + (i % 38)) + ":00-05:00",
      hypnogram: "22221111222233332222111122223333".repeat(3),
      tags: i % 3 === 0 ? ["evening walk"] : [],
      workouts: i % 4 === 0 ? [{ activity: "running" }] : [],
    };
  });
}
