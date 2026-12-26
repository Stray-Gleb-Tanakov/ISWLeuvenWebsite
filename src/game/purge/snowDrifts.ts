/* Snow where it doesn't belong. On the floors right under the courtyard it came in with the player, and through
   every gap. On the second floor it's already there, around the lift. */

import { liftOf } from "./draught";
import { countStepsTo, createRandom, distanceBetween, stepsAt, wallBeside } from "./geometry";
import { floorAt, surfaceAt, tileIndex, type Level } from "./level";
import type { Game, Point } from "./types";

/* For floors 1 to 5. */
const DRIFTS_PER_FLOOR = [0, 6, 7, 3, 0];
const DRIFT_SIZE = 1.9;
const FLOOR_ABOVE_THE_SNOW = 1;
/* The first one lies where the snow comes in. */
const CLOSE_BY = 5;
/* Up there it hasn't come far yet. In steps. */
const HIGHEST_REACH = 17;

export function addSnowDrifts(game: Game) {
  const count = DRIFTS_PER_FLOOR[game.floor] ?? 0;
  if (count === 0) return;
  const isAboveTheSnow = game.floor === FLOOR_ABOVE_THE_SNOW;
  const steps = isAboveTheSnow ? countStepsTo(game.level, liftOf(game)) : game.stepsToPlayer;
  const isWithin = (reach: number) => (spot: Point) => {
    const distance = stepsAt(game.level, steps, spot);
    return distance >= 0 && distance <= reach;
  };
  const everywhere = findSpots(game);
  const spots = isAboveTheSnow ? everywhere.filter(isWithin(HIGHEST_REACH)) : everywhere;
  const closeBy = spots.filter(isWithin(CLOSE_BY));
  /* Its own random numbers, so that everything else on the floor stays the way it is. */
  const random = createRandom(game.levelSeed * 13 + game.floor);
  for (let drift = 0; drift < count; drift++) {
    const choices = drift === 0 && closeBy.length > 0 ? closeBy : spots;
    if (choices.length === 0) return;
    pileUp(game.level, choices[Math.floor(random() * choices.length)], random);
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

function pileUp(level: Level, middle: Point, random: () => number) {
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
