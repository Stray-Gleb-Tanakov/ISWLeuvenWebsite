/* ====================================================
   She knows what time it is. Where you are, not where
   the server is: these read your own clock.
   - 00:00-04:59 she's sleepy and the floors are dimmer
   - 13:37 is the minute she was born
   - 31 October is her birthday
   - January (Leuven exam season): she sends you to study
   ==================================================== */

export type SpecialDay = "birthday" | "exams" | null;
const pad = (n: number) => String(n).padStart(2, "0");

export function specialDay(now: Date): SpecialDay {
  const m = now.getMonth(), d = now.getDate();
  if (m === 9 && d === 31) return "birthday";
  if (m === 0 && d >= 5) return "exams";   // Leuven's January exams
  if (m === 1 && d <= 5) return "exams";
  return null;
}

export const isNight = (now: Date) => now.getHours() < 5;

/* What she says about the time, when you start a run (or nothing) */
export function clockLine(now: Date): string | null {
  const h = now.getHours(), m = now.getMinutes();
  if (h === 13 && m === 37) return "13:37. the minute i was born. ...did you do that on purpose?";
  if (h < 5) return `it's ${pad(h)}:${pad(m)}. why are you up. go to bed. ...stay a bit.`;
  if (h < 8) return "early. i like early people. they're quiet.";
  return null;
}

export function dayLines(day: SpecialDay): string[] {
  if (day === "birthday") return ["it's my BIRTHDAY. 31 october. you remembered? ...you didn't. it's fine.", "here. cake. everyone gets cake today. even you."];
  if (day === "exams") return ["isn't it exam season? ...one run. then you study. i'm serious."];
  return [];
}

/* Exam season: she counts your runs today */
const RUNS_KEY = "isw_runs_today";
export const EXAM_RUN_LIMIT = 3;
export function runsToday(now: Date): number {
  try {
    const v = JSON.parse(localStorage.getItem(RUNS_KEY) ?? "null");
    return v && v.date === now.toDateString() ? v.n : 0;
  } catch { return 0; }
}
export function countRun(now: Date) {
  try { localStorage.setItem(RUNS_KEY, JSON.stringify({ date: now.toDateString(), n: runsToday(now) + 1 })); } catch { /* fine */ }
}
