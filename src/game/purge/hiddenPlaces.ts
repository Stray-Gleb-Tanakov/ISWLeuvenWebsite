/* Where somebody can come from without the player seeing it happen. */

import { hasLineOfSight, stepsAt } from "./geometry";
import { floorAt } from "./level";
import { eyesOf } from "./player";
import type { Game, Point } from "./types";

/* Places the player can't see, with a route to them that is this many steps long. */
export function findHiddenPlaces(game: Game, minSteps: number, maxSteps: number): Point[] {
  const { level, player } = game;
  const places: Point[] = [];
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const place = { x: x + 0.5, y: y + 0.5 };
      const steps = stepsAt(level, game.stepsToPlayer, place);
      if (steps < minSteps || steps > maxSteps) continue;
      const eyes = { ...place, z: floorAt(level, x, y) + 0.8 };
      if (!hasLineOfSight(level, eyes, eyesOf(player))) places.push(place);
    }
  }
  return places;
}
