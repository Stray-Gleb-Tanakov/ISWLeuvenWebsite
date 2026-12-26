/* Is the player in one of the apartment blocks, and is it warm there? */

import { distanceBetween } from "./geometry";
import { kitchenAt } from "./stairwell";
import type { Flat, Game } from "./types";
import { SNOW_FLOOR } from "./specialConfig";

/* On the stairs, in a kitchen or in the basement. */
export function isInHouse({ panelki }: Pick<Game, "panelki">): boolean {
  return panelki !== null && (panelki.stairwell !== null || panelki.basement !== null);
}

export function isInBasement({ panelki }: Pick<Game, "panelki">): boolean {
  return panelki !== null && panelki.basement !== null;
}

/* The courtyard itself. */
export function isInYard(game: Pick<Game, "panelki">): boolean {
  return game.panelki !== null && !isInHouse(game);
}

/* Under the open sky. */
export function isOutside({ level }: Pick<Game, "level">): boolean {
  return level.terrain !== null;
}

/* The kitchen the player is standing in. */
export function visitedFlat({ level, panelki, player }: Game): Flat | null {
  if (!panelki || panelki.stairwell === null) return null;
  const flat = kitchenAt(level, panelki.flats, panelki.stairwell, player);
  return flat?.door === "open" ? flat : null;
}

export function isWarmHere(game: Game): boolean {
  if (visitedFlat(game)?.isLit) return true;
  /* Some radiators are robots. They are just as warm. */
  return [...game.props, ...game.robots].some((thing) => {
    const isHot = thing.kind === "heater" || thing.kind === "radiator";
    return isHot && distanceBetween(thing, game.player) < SNOW_FLOOR.heaterReach;
  });
}
