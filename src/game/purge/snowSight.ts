/* How far somebody can see in the snow. */

import type { Game } from "./types";
import { MORNING, PANELKI, SNOW_FLOOR } from "./specialConfig";
import { blizzardStrength } from "./weather";

export function sightDistance({ special, time }: Pick<Game, "special" | "time">): number {
  if (special === "morning") return MORNING.sight;
  const { clearSight, blizzardSight } = special === "panelki" ? PANELKI : SNOW_FLOOR;
  return clearSight + (blizzardSight - clearSight) * blizzardStrength(time);
}
