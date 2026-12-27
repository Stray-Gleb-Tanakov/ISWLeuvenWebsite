/* The next bus comes in 412 minutes, and that's true: real minutes, also while the tab is closed. The clock
   starts when somebody reads the sign for the first time. The game never says that it means it. */

import type { Game } from "./types";

const MINUTE = 60_000;
export const WAITING_TIME = 412;

/* Null as long as nobody has read the sign. */
export function minutesLeft(dueAt: number | null, now = Date.now()): number {
  if (dueAt === null) return WAITING_TIME;
  return Math.max(0, Math.min(WAITING_TIME, Math.ceil((dueAt - now) / MINUTE)));
}

export function isBusDue({ busDueAt }: Pick<Game, "busDueAt">, now = Date.now()): boolean {
  return busDueAt !== null && now >= busDueAt;
}

/* The browser has to remember this, so there's an event with it. */
export function startBusClock(game: Game, now = Date.now()) {
  game.busDueAt = now + WAITING_TIME * MINUTE;
  game.events.push({ type: "busClockSet", dueAt: game.busDueAt });
}

/* It has been there. Whoever reads the sign after that starts from the beginning. */
export function stopBusClock(game: Game) {
  game.busDueAt = null;
  game.events.push({ type: "busClockSet", dueAt: null });
}
