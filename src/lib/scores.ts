/* Client for the Mainframe Breach leaderboard (food-api: /api/scores) */

export interface LeaderboardEntry {
  name: string;
  score: number;
  gameScore: number;
  flagsFound: number;
  badge: string | null;
  floor: number;
  className: string;
  won: boolean;
  createdAt: string;
}

export interface ScoreSubmission {
  version: number;
  name: string;
  className: string;
  floor: number;
  won: boolean;
  gameScore: number;
  flags: string[];
  badge: string | null;
  /* The token from startRun() when this run began: the server checks the score fits the time played */
  run: string | null;
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  const res = await fetch("/api/scores");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function submitScore(entry: ScoreSubmission): Promise<{ score: number; flagsFound: number; rank: number }> {
  const res = await fetch("/api/scores", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entry),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

/* Called when a run starts. null if the server can't be reached: the score then can't be submitted */
export async function startRun(): Promise<string | null> {
  try {
    const res = await fetch("/api/scores/run", { method: "POST" });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return typeof data?.run === "string" ? data.run : null;
  } catch {
    return null;
  }
}
