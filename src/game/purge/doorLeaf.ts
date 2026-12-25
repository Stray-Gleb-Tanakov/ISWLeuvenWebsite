/* The door of an apartment on its hinges: how wide it is, and how far it's open. */

import type { Flat, Game } from "./types";
import { PANELKI } from "./specialConfig";

/* In tiles. The rest of the tile is the frame. */
export const DOOR_LEAF = 0.8;
export const JAMB_WIDTH = (1 - DOOR_LEAF) / 2;
export const LEAF_THICKNESS = 0.045;
/* Not quite against the wall, so it can be seen from the landing. */
const WIDE_OPEN = 1.32;

/* In radians. It starts slowly, and slows down again at the end. */
export function doorAngle({ time }: Pick<Game, "time">, { door, openedAt }: Flat): number {
  if (door === "shut") return 0;
  if (door === "open") return WIDE_OPEN;
  const share = Math.max(0, Math.min(1, (time - openedAt) / PANELKI.doorOpensIn));
  return WIDE_OPEN * share * share * (3 - 2 * share);
}
