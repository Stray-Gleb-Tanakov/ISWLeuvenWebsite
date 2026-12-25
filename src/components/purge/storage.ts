/* What LEGALLY DISTINCT.exe remembers in this browser: the best run and the mouse speed. */

import type { Game } from "@/game/purge/types";

const BEST_RUN_KEY = "purge_best";
const MOUSE_SPEED_KEY = "purge_look";
export const MOUSE_SPEED = { min: 0.3, max: 3, step: 0.1 };

export interface BestRun {
  score: number;
  floor: number;
  won: boolean;
  seconds: number;
}

/* Reading and writing fail when the browser blocks storage. The game works without it. */
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Nothing is saved then. */
  }
}

export function loadBestRun(): BestRun | null {
  try {
    const run = JSON.parse(read(BEST_RUN_KEY) ?? "null") as BestRun | null;
    return typeof run?.score === "number" ? run : null;
  } catch {
    return null;
  }
}

/* Returns true if this run is the new best one. */
export function saveIfBest(game: Game): boolean {
  const bestScore = loadBestRun()?.score ?? 0;
  if (game.score <= bestScore) return false;
  const run: BestRun = {
    score: game.score,
    floor: game.floor,
    won: game.status === "won",
    seconds: game.time,
  };
  write(BEST_RUN_KEY, JSON.stringify(run));
  return true;
}

export function loadMouseSpeed(): number {
  const speed = Number(read(MOUSE_SPEED_KEY)) || 1;
  return Math.min(MOUSE_SPEED.max, Math.max(MOUSE_SPEED.min, speed));
}

export function saveMouseSpeed(speed: number) {
  write(MOUSE_SPEED_KEY, String(speed));
}
