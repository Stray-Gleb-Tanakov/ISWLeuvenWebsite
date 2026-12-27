/* What is left of the last ending when a new run starts. Whoever walked home is back anyway, together with
   whoever was with them. Whoever died at home doesn't come back: the next run is somebody else's.

   And whoever went back in lives the same day again, with the same floors. Dying doesn't end it either. Only
   going home does. */

import { LAST_ENDING } from "./config";
import { createIntern, speak } from "./intern";
import { DAYS_IN_LATE_SHIFT } from "./novella";
import type { Game, LastEnding } from "./types";

export function rememberEnding({ ending, intern, day, seed }: Game): LastEnding | null {
  const isStuckInThisDay = day > 1 && ending === null;
  if (isStuckInThisDay) return { ending: "stayed", hadIntern: false, day: day + 1, seed };
  /* Quite a few of them have gone by in the ending itself. */
  if (ending === "stayed") {
    return { ending, hadIntern: false, day: Math.max(day, DAYS_IN_LATE_SHIFT) + 1, seed };
  }
  return ending ? { ending, hadIntern: intern !== null } : null;
}

/* From 1 on. */
export function dayAfter(last: LastEnding | null): number {
  return last?.ending === "stayed" ? (last.day ?? 2) : 1;
}

/* The Intern came back too, so nobody has to look for it. */
export function cameWithIntern(last: LastEnding | null): boolean {
  return last !== null && last.ending !== "stayed" && last.hadIntern;
}

export function isSomebodyElse(last: LastEnding | null): boolean {
  return last?.ending === "alone";
}

export function applyLastEnding(game: Game, last: LastEnding | null) {
  if (cameWithIntern(last)) {
    game.intern = createIntern(game, game.player);
    speak(game, "backAgain");
  }
  if (last?.ending !== "stayed") return;
  /* She left the lamps on. */
  game.lightsUntil = game.time + LAST_ENDING.lampsFor;
  game.lightsAreOn = true;
}
