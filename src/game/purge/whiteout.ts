/* Where the pipe leaves the map, the storm gets so thick that nobody sees anything but the pipe. The player
   keeps walking, and when it clears up they are somewhere else. There is no other cut than that. */

import type { Game } from "./types";

/* In tiles past the last lamp: where it starts, and where the other place begins. */
const STARTS_AFTER = 1;
const ENDS_AFTER = 7.5;
/* Seconds until it has cleared up on the other side. */
const CLEARS_IN = 4.5;
/* All that's left to see. */
export const WHITEOUT_SIGHT = 3.4;

const clampShare = (value: number) => Math.max(0, Math.min(1, value));

/* From 0, nothing special, to 1. */
export function whiteoutOf(game: Game): number {
  const { special, player, exit, time, floorStartedAt, panelki, snow } = game;
  /* Seen from the bus. */
  if (snow?.storm !== undefined) return snow.storm;
  if (special === "snow") {
    const past = player.x - exit.x - STARTS_AFTER;
    return clampShare(past / (ENDS_AFTER - STARTS_AFTER - 1));
  }
  /* courtyard is null as long as nobody has been in a house. */
  if (special === "panelki" && panelki?.courtyard === null) {
    return 1 - clampShare((time - floorStartedAt) / CLEARS_IN);
  }
  return 0;
}

export const hasWalkedThrough = ({ player, exit }: Game) => player.x > exit.x + ENDS_AFTER;
