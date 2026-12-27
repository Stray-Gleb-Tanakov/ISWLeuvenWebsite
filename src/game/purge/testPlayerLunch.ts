/* How the test player deals with the second floor. A staple in the teeth and then hitting it, as long as there are
   staples. Without them it steps back when the arms open, and hits it when they have closed on nothing. */

import { LUNCH } from "./canteenConfig";
import { isSmashable } from "./iceWall";
import { lunchInReach } from "./lunch";
import { angleDifference, angleTo, distanceBetween } from "./geometry";
import { hasShots, useWeaponOn } from "./testPlayerHands";
import type { Game, Input, Point, Robot, Wreck } from "./types";

/* It only starts a fight when it has to, or for a fuse. */
const LEAVES_ALONE_BEYOND = 3;

/* Somebody on hold only if they stand in the way. */
const IN_THE_WAY = 1.35;

export const isWorthFighting = (game: Game, robot: Robot): boolean => {
  /* It's ice. */
  if (robot.kind === "ice") return isSmashable(robot);
  /* Nobody hits somebody who only sits there. */
  if (robot.call && robot.call.state !== "up") return false;
  if (robot.kind === "onhold" || robot.kind === "dialup") return distanceBetween(robot, game.player) < IN_THE_WAY;
  if (robot.kind !== "lunch" || robot.belly === "fuse") return true;
  return distanceBetween(robot, game.player) < LEAVES_ALONE_BEYOND;
};

/* Returns the angle to walk at, or null to stand still. */
export function fightLunch(game: Game, input: Input, enemy: Robot): number | null {
  const { player, time } = game;
  const angle = angleTo(player, enemy);
  const distance = distanceBetween(player, enemy);
  const isAiming = angleDifference(angle, player.angle) < 0.2;
  const side = Math.floor(time / 2.3) % 2 === 0 ? 1 : -1;
  const isHelpless = enemy.stunTime > 0.35 || (enemy.cooldown > 0.45 && enemy.windup <= 0);
  if (isHelpless) {
    useWeaponOn(game, input, "cutter", distance, isAiming);
    return distance > 1.1 ? angle : null;
  }
  const canJam = hasShots(game, "stapler") && time > enemy.jamsAgainAt;
  if (canJam && distance < 3) {
    useWeaponOn(game, input, "stapler", distance, isAiming);
    return angle + Math.PI + side * 0.3;
  }
  /* Back, and a bit to the side. */
  if (enemy.windup > 0 || distance < LUNCH.opensWithin) return angle + Math.PI + side * 0.55;
  return distance > LUNCH.opensWithin + 0.5 ? angle : null;
}

/* Something has it. */
export function struggle(game: Game, input: Input) {
  const { grab, heldButtons } = game;
  input.use = true;
  if (grab?.by !== "lunch" || !hasShots(game, "stapler")) return;
  input.weapon = "stapler";
  input.attack = !heldButtons.attack;
}

/* One that is lying there with something in its belly, unless it's about to wake up. */
export function findMouth({ wrecks, time }: Game, stepsTo: (point: Point) => number): Point | null {
  const isPossible = ({ fed }: Wreck) => {
    if (!fed || fed.belly === null) return false;
    const walkingTime = stepsTo(fed.mouth) / 1.8;
    return walkingTime + LUNCH.reachTime < fed.risesAt - time;
  };
  return wrecks.find(isPossible)?.fed?.mouth ?? null;
}

export const isAtMouth = (game: Game): boolean => lunchInReach(game) !== null;
