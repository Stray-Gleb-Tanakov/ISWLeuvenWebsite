/* Snow on the floors right under the courtyard. It came in with the player, and through every gap. */

import { distanceBetween, stepsAt, wallBeside } from "./geometry";
import { floorAt, surfaceAt, tileIndex } from "./level";
import type { Game, Point } from "./types";

/* For floors 1 to 5. */
const DRIFTS_PER_FLOOR = [0, 0, 7, 3, 0];
const DRIFT_SIZE = 1.9;
/* The first one lies where the player comes in. */
const ENTRANCE_STEPS = 5;

export function addSnowDrifts(game: Game) {
  const count = DRIFTS_PER_FLOOR[game.floor] ?? 0;
  if (count === 0) return;
  const spots = findSpots(game);
  const nearEntrance = spots.filter((spot) => isNearEntrance(game, spot));
  for (let drift = 0; drift < count; drift++) {
    const choices = drift === 0 && nearEntrance.length > 0 ? nearEntrance : spots;
    if (choices.length === 0) return;
    pileUp(game, choices[Math.floor(game.random() * choices.length)]);
  }
}

/* Normal floor, against a wall. */
function findSpots({ level }: Game): Point[] {
  const spots: Point[] = [];
  for (let y = 1; y < level.height - 1; y++) {
    for (let x = 1; x < level.width - 1; x++) {
      const isGround = level.tiles[y][x] === "." && surfaceAt(level, x, y) === "ground";
      if (isGround && wallBeside(level, { x, y })) spots.push({ x: x + 0.5, y: y + 0.5 });
    }
  }
  return spots;
}

function isNearEntrance({ level, stepsToPlayer }: Game, spot: Point): boolean {
  const steps = stepsAt(level, stepsToPlayer, spot);
  return steps >= 0 && steps <= ENTRANCE_STEPS;
}

function pileUp({ level, random }: Game, middle: Point) {
  const height = floorAt(level, middle.x, middle.y);
  const reach = Math.ceil(DRIFT_SIZE);
  for (let offsetY = -reach; offsetY <= reach; offsetY++) {
    for (let offsetX = -reach; offsetX <= reach; offsetX++) {
      const tile = { x: middle.x + offsetX, y: middle.y + offsetY };
      const isOpen = level.tiles[Math.floor(tile.y)]?.[Math.floor(tile.x)] === ".";
      if (!isOpen || distanceBetween(tile, middle) > DRIFT_SIZE - random() * 0.9) continue;
      const isSameFloor = floorAt(level, tile.x, tile.y) === height;
      const isGround = surfaceAt(level, tile.x, tile.y) === "ground";
      if (isSameFloor && isGround) level.surfaces[tileIndex(level, tile.x, tile.y)] = "snow";
    }
  }
}
