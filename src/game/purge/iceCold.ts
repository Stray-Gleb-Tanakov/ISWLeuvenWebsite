/* What the ICE does to everything around it. Batteries die, lamps go out where it has been, and it's a lot
   faster as long as nobody is looking at it. */

import { angleDifference, angleTo, distanceBetween, hasLineOfSight } from "./geometry";
import { ICE, VALVE } from "./iceConfig";
import { isSolid, tileIndex } from "./level";
import { eyesOf } from "./player";
import type { Game, Robot } from "./types";

export const theIce = ({ robots }: Pick<Game, "robots">): Robot | null => {
  return robots.find(({ kind, health }) => kind === "ice" && health > 0) ?? null;
};

/* About as high as the faces in it. */
const MIDDLE = 0.6;

function isInSight({ level, player }: Game, robot: Robot): boolean {
  return hasLineOfSight(level, eyesOf(player), { x: robot.x, y: robot.y, z: robot.z + MIDDLE });
}

export function isLookedAt(game: Game, robot: Robot): boolean {
  const { player } = game;
  const isInView = angleDifference(angleTo(player, robot), player.angle) < ICE.seenBeside;
  return isInView && isInSight(game, robot);
}

/* From 0 far away to 1 right in front of it. */
function coldAt(game: Game): number {
  const ice = theIce(game);
  if (!ice) return 0;
  const distance = distanceBetween(ice, game.player);
  return Math.max(0, Math.min(1, (ICE.coldWithin - distance) / (ICE.coldWithin - ICE.coldest)));
}

/* What the cold leaves of the flashlight. */
export const lightInTheCold = (game: Game): number => 1 - coldAt(game) * (1 - ICE.lightLeft);

/* How much faster the battery runs out. */
export const drainInTheCold = (game: Game): number => 1 + coldAt(game) * (ICE.drain - 1);

/* Whoever is in there looks back, from 0 to 1. Only when somebody comes close to its front. */
export function howWatchful(game: Game, robot: Robot): number {
  const { player } = game;
  const distance = distanceBetween(robot, player);
  const isInFront = angleDifference(angleTo(robot, player), robot.facing) < 1.2;
  if (!isInFront || distance > ICE.watchesWithin || !isInSight(game, robot)) return 0;
  return Math.min(1, (ICE.watchesWithin - distance) / ICE.touches) * ICE.watchful;
}

/* It never gets light again where it has been. Only the small lamps on the heaters stay on: the player will
   need them. */
export function putOutLamps({ level, props }: Game, robot: Robot, seconds: number) {
  const left = Math.exp(-ICE.darkens * seconds);
  const reach = Math.ceil(ICE.darkensWithin);
  for (let y = Math.floor(robot.y) - reach; y <= robot.y + reach; y++) {
    for (let x = Math.floor(robot.x) - reach; x <= robot.x + reach; x++) {
      const place = { x: x + 0.5, y: y + 0.5 };
      if (distanceBetween(place, robot) > ICE.darkensWithin || isSolid(level, x, y)) continue;
      const isAtHeater = props.some((prop) => {
        return prop.kind === "valve" && distanceBetween(prop, place) < VALVE.lightReaches;
      });
      if (!isAtHeater) level.light[tileIndex(level, x, y)] *= left;
    }
  }
}
