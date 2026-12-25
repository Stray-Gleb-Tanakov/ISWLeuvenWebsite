/* What the player is aiming at. Used by the guns and by the hook. */

import { CAMERA, ROBOTS } from "./config";
import { eyesOf } from "./player";
import { heightOf, robotCentre } from "./robotBody";
import { placeSeenFrom } from "./seam";
import type { Game, Point3, Robot, SecurityCamera } from "./types";

interface LinePosition {
  along: number;
  beside: number;
  /* How far the line passes above the point. Negative is below it. */
  above: number;
}

/* Where a point is compared to a line from the player's eyes. */
function positionOnLine(game: Game, point: Point3, angle: number, slope: number): LinePosition {
  const eyes = eyesOf(game.player);
  const place = placeSeenFrom(game.level.seam, eyes, point);
  const offsetX = place.x - eyes.x;
  const offsetY = place.y - eyes.y;
  const along = offsetX * Math.cos(angle) + offsetY * Math.sin(angle);
  const beside = Math.abs(offsetY * Math.cos(angle) - offsetX * Math.sin(angle));
  return { along, beside, above: eyes.z + slope * along - point.z };
}

/* Shots are forgiving up and down: aiming at both is hard enough with a mouse. */
const VERTICAL_FORGIVENESS = 0.22;

/* From close by to far away. extraWidth makes them easier to hit. */
export function findRobotsOnLine(
  game: Game,
  angle: number,
  slope: number,
  maxDistance: number,
  extraWidth = 0.1,
): Robot[] {
  const hits: { robot: Robot; along: number }[] = [];
  for (const robot of game.robots) {
    if (robot.health <= 0) continue;
    const { radius } = ROBOTS[robot.kind];
    const { along, beside, above } = positionOnLine(game, robotCentre(robot), angle, slope);
    const isBeside = beside < radius + extraWidth;
    const isAtHeight = Math.abs(above) < heightOf(robot) / 2 + VERTICAL_FORGIVENESS;
    const isInRange = along > 0 && along < maxDistance + 0.3;
    if (isInRange && isBeside && isAtHeight) hits.push({ robot, along });
  }
  return hits.sort((first, second) => first.along - second.along).map(({ robot }) => robot);
}

export function findRobotOnLine(
  game: Game,
  angle: number,
  slope: number,
  maxDistance: number,
  extraWidth = 0.1,
): Robot | null {
  return findRobotsOnLine(game, angle, slope, maxDistance, extraWidth)[0] ?? null;
}

export function findCameraOnLine(
  game: Game,
  angle: number,
  slope: number,
  maxDistance: number,
): SecurityCamera | null {
  const camera = game.cameras.find((candidate) => {
    if (candidate.isBroken) return false;
    const { along, beside, above } = positionOnLine(game, candidate, angle, slope);
    const isOnLine = beside < CAMERA.radius && Math.abs(above) < CAMERA.radius;
    return isOnLine && along > 0 && along < maxDistance + 0.4;
  });
  return camera ?? null;
}

/* A point in front of the player's eyes. */
export function pointAhead(
  { player }: Game,
  distance: number,
  angle = player.angle,
  slope = player.pitch,
): Point3 {
  const eyes = eyesOf(player);
  return {
    x: eyes.x + Math.cos(angle) * distance,
    y: eyes.y + Math.sin(angle) * distance,
    z: eyes.z + slope * distance,
  };
}
