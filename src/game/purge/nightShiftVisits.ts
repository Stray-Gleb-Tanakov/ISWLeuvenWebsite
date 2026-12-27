/* When the Night Shift comes. It has the first floor, and once, much further down, when nobody thinks of it any more,
   it's there again. */

import { STOREY_FLOOR } from "./storeyConfig";
import type { Game } from "./types";

interface Visit {
  /* After this many fuses, and this many seconds more. */
  fuses: number;
  after: number;
}

/* On the fourth floor the light attracts ROOT, and in the dark nobody can see what's coming from behind. */
const VISITS: Partial<Record<number, Visit>> = {
  0: { fuses: 1, after: 16 },
  [STOREY_FLOOR]: { fuses: 2, after: 14 },
};

/* Somebody has just found a fuse. */
export function callNightShift(game: Game) {
  const visit = VISITS[game.floor];
  if (!visit || game.wayUp || game.fusesFound !== visit.fuses) return;
  game.nightShiftArrivesAt = game.time + visit.after;
}

/* On the first floor it always comes back. */
export const staysAway = ({ floor }: Pick<Game, "floor">): boolean => floor !== 0;
