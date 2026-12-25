/* A snowman. It is always somewhere else when the player looks again, and it always points at the place
   they have to go to. It never does anything else. */

import { angleDifference, angleTo, distanceBetween, normalizeAngle } from "./geometry";
import { findFlat } from "./flats";
import { isSolid, surfaceAt } from "./level";
import { findGenerator } from "./snowPlaces";
import type { Game, Panelki, Point } from "./types";
import { sightDistance } from "./snowSight";
import { SNOWMAN } from "./specialConfig";

/* Where the player should go next. */
export function snowmanPointsAt(game: Game): Point {
  /* The basement under the caretaker is also the way down. */
  if (game.panelki) return houseWithTheKey(game.panelki);
  const door = { x: game.exit.x + 0.5, y: game.exit.y + 0.5 };
  if (game.snow!.poweredAt !== null) return door;
  return findGenerator(game) ?? door;
}

function houseWithTheKey(panelki: Panelki): Point {
  const { house, entrance } = findFlat(panelki, "caretaker");
  return panelki.houses[house].entrances[entrance];
}

/* True if its arm points to the right side of the screen. */
export function isPointingRight(game: Game): boolean {
  const { snowman } = game.snow!;
  const goal = angleTo(snowman, snowmanPointsAt(game));
  return normalizeAngle(goal - angleTo(game.player, snowman)) > 0;
}

export function updateSnowman(game: Game) {
  const { snowman } = game.snow!;
  if (snowman.isPlaced && isVisibleFrom(game, snowman)) {
    notice(game);
    return;
  }
  if (game.time < snowman.movesAt) return;
  const spot = findSpot(game);
  snowman.movesAt = game.time + (spot ? SNOWMAN.pause : 1);
  if (spot) Object.assign(snowman, spot, { isPlaced: true, isNoticed: false });
}

function notice(game: Game) {
  const { snowman } = game.snow!;
  snowman.movesAt = game.time + SNOWMAN.pause * 0.6;
  const isClose = distanceBetween(snowman, game.player) < SNOWMAN.seenFrom;
  if (snowman.isNoticed || !isClose) return;
  snowman.isNoticed = true;
  snowman.timesNoticed++;
  game.events.push({ type: "snowmanSeen", times: snowman.timesNoticed });
}

/* Could the player see something at this point? Hills don't count, to be on the safe side. */
function isVisibleFrom(game: Game, point: Point): boolean {
  const { player } = game;
  if (distanceBetween(player, point) > sightDistance(game)) return false;
  return angleDifference(angleTo(player, point), player.angle) < SNOWMAN.viewAngle;
}

/* On the way to where it points: just out of sight in the fog, or behind the player's back. */
function findSpot(game: Game): Point | null {
  const { player, level } = game;
  const goal = snowmanPointsAt(game);
  const goalAngle = angleTo(player, goal);
  const distanceToGoal = distanceBetween(player, goal);
  for (const distance of [...SNOWMAN.distances, sightDistance(game) + 1.5]) {
    for (const turn of [0.25, -0.25, 0.5, -0.5]) {
      const x = Math.floor(player.x + Math.cos(goalAngle + turn) * distance) + 0.5;
      const y = Math.floor(player.y + Math.sin(goalAngle + turn) * distance) + 0.5;
      const isPastGoal = distance > distanceToGoal - 2;
      const isFree = !isSolid(level, x, y) && surfaceAt(level, x, y) === "snow";
      if (!isPastGoal && isFree && !isVisibleFrom(game, { x, y })) return { x, y };
    }
  }
  return null;
}
