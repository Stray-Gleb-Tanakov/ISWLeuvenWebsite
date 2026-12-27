/* How far somebody can see in the snow. */

import type { Game } from "./types";
import { BUS_RIDE, MORNING, PANELKI, SNOW_FLOOR } from "./specialConfig";
import { blizzardStrength } from "./weather";
import { WHITEOUT_SIGHT, whiteoutOf } from "./whiteout";

/* The fog asks this for every cell of the screen, so the last answer is kept. */
let last = { time: NaN, x: NaN, special: null as Game["special"], startedAt: NaN, sight: 0 };

export function sightDistance(game: Game): number {
  const { time, special, player, floorStartedAt } = game;
  const isSame = last.time === time && last.x === player.x && last.special === special;
  if (isSame && last.startedAt === floorStartedAt) return last.sight;
  last = { time, x: player.x, special, startedAt: floorStartedAt, sight: findSight(game) };
  return last.sight;
}

function findSight(game: Game): number {
  const { special, time } = game;
  if (special === "morning") return MORNING.sight;
  /* From high up, and through a warm window. */
  const storm = game.snow?.storm;
  if (storm !== undefined) return BUS_RIDE.sight + (WHITEOUT_SIGHT - BUS_RIDE.sight) * Math.sqrt(storm);
  const { clearSight, blizzardSight } = special === "panelki" ? PANELKI : SNOW_FLOOR;
  const sight = clearSight + (blizzardSight - clearSight) * blizzardStrength(time);
  /* Seeing less goes much faster at first, or nobody would notice the storm until they're in it. */
  return sight + (WHITEOUT_SIGHT - sight) * Math.sqrt(whiteoutOf(game));
}
