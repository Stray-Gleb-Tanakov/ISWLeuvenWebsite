/* Things that somebody has done at least once. They stay in the browser, like the endings. */

export type AchievementId = "fiveOClock" | "youToo";

interface Achievement {
  title: string;
  /* What it was for. Only shown to somebody who has it. */
  text: string;
}

export const ACHIEVEMENTS: Record<AchievementId, Achievement> = {
  fiveOClock: { title: "five o'clock", text: "you clocked everybody out" },
  youToo: { title: "you too", text: "you clocked yourself out" },
};
export const ACHIEVEMENT_IDS = Object.keys(ACHIEVEMENTS) as AchievementId[];

const STORAGE_KEY = "purge_achievements";

const isKnown = (id: unknown): id is AchievementId => ACHIEVEMENT_IDS.includes(id as AchievementId);

export function loadAchievements(): AchievementId[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isKnown) : [];
  } catch {
    return [];
  }
}

/* Returns true if it's a new one. */
export function rememberAchievement(id: AchievementId): boolean {
  const known = loadAchievements();
  if (known.includes(id)) return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...known, id]));
  } catch {
    /* Then it's only for today. */
  }
  return true;
}
