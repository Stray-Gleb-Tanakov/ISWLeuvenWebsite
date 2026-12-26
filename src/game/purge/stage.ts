/* Rooms in which something is only shown, like the intro and the opening. Nothing happens in them by itself. */

import type { Level } from "./level";
import type { Game } from "./types";

/* Takes everything out of the game that was in it, and puts another level around the player. */
export function clearStage(game: Game, level: Level) {
  Object.assign(game, {
    level,
    robots: [],
    items: [],
    lockers: [],
    cameras: [],
    vents: [],
    cables: [],
    fans: [],
    terminals: [],
    phones: [],
    props: [],
    events: [],
    exit: { x: 1, y: 1 },
    nextPatrolAt: Infinity,
    nextAmbushAt: Infinity,
    nextCallAt: Infinity,
  });
}
