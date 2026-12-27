/* The Night Shift: a maintenance robot that walks towards the player, but stands still while it is
   being looked at. It can't be destroyed. After touching the player it disappears for a while. */

import { HIDING, NIGHT_SHIFT, ROBOTS } from "./config";
import { removeNightShift } from "./damage";
import {
  angleDifference,
  angleTo,
  distanceBetween,
  followSteps,
  hasLineOfSight,
} from "./geometry";
import { nightShiftGrabs } from "./nightShiftGrab";
import { eyesOf } from "./player";
import { moveRobot, robotCentre, updateRobotHeight } from "./robotBody";
import { createRobot } from "./spawn";
import { isRoomLit, isTorchWorking } from "./torch";
import { findHiddenPlaces } from "./hiddenPlaces";
import type { Game, Robot } from "./types";

/* It scrapes over the floor this often while it moves, in seconds. */
const SCRAPE_INTERVAL = 0.55;
const RETRY_DELAY = 10;
const LOST_AFTER = 5;
const FINDS_ANOTHER_WAY = 9;

export function isBeingWatched(game: Game, target: Robot): boolean {
  const { player } = game;
  const isLit = isTorchWorking(game) || isRoomLit(game, target);
  const range = isLit ? NIGHT_SHIFT.watchRangeInLight : NIGHT_SHIFT.watchRangeInDark;
  if (distanceBetween(player, target) > range) return false;
  const angle = angleDifference(angleTo(player, target), player.angle);
  if (angle >= NIGHT_SHIFT.watchAngle) return false;
  return hasLineOfSight(game.level, eyesOf(player), robotCentre(target));
}

/* Puts it somewhere out of sight, a fair walk away. */
export function spawnNightShift(game: Game) {
  const hidingPlaces = findHiddenPlaces(game, 15, 33);
  if (hidingPlaces.length === 0) {
    game.nightShiftArrivesAt = game.time + RETRY_DELAY;
    return;
  }
  const position = hidingPlaces[Math.floor(game.random() * hidingPlaces.length)];
  game.robots.push(createRobot(game, "night", position, "hunting"));
  game.nightShiftArrivesAt = Infinity;
  game.events.push({ type: "nightShiftArrives", ...position });
}

export function updateNightShift(game: Game, robot: Robot, seconds: number) {
  /* It has its hands full, see nightShiftGrab.ts. */
  if (game.grab?.robotId === robot.id) return;
  robot.stunTime = Math.max(0, robot.stunTime - seconds);
  updateRobotHeight(game, robot, seconds);
  if (hasOtherWork(game, robot)) {
    removeNightShift(game, robot, NIGHT_SHIFT.backAfterTouch);
    game.events.push({ type: "nightShiftLeaves", x: robot.x, y: robot.y });
    return;
  }
  const wasFrozen = robot.frozen;
  robot.frozen = isBeingWatched(game, robot);
  if (robot.frozen || robot.stunTime > 0) return;

  /* A short pause after the player looks away. */
  if (wasFrozen) robot.cooldown = 0.25;
  robot.cooldown -= seconds;
  if (robot.cooldown > 0) return;

  const isAtTheDoor = game.hiding && distanceBetween(robot, game.hiding.locker) < HIDING.standsWithin;
  if (isAtTheDoor) return;
  approachPlayer(game, robot, seconds);
  const isSameHeight = Math.abs(robot.z - game.player.z) < 0.9;
  const isClose = distanceBetween(robot, game.player) < NIGHT_SHIFT.touchRange;
  const canTouch = isClose && isSameHeight && !game.grab;
  if (canTouch) nightShiftGrabs(game, robot);
}

/* It can't open a locker. It stands in front of it for a while, as close as it can, and then it has other work to
   do. */
function hasOtherWork({ hiding, time }: Game, robot: Robot): boolean {
  if (!hiding || time - hiding.enteredAt < HIDING.nightShiftWaits) return false;
  return distanceBetween(robot, hiding.locker) < HIDING.nightShiftIsNear;
}

/* The player has gone up, and it can't follow. So it takes another way. */
function lookSomewhereElse(game: Game, robot: Robot, seconds: number) {
  robot.stuckTime += seconds;
  const isOnAnotherStorey = game.level.storeys !== null && robot.stuckTime > LOST_AFTER;
  if (isOnAnotherStorey) removeNightShift(game, robot, FINDS_ANOTHER_WAY);
}

function approachPlayer(game: Game, robot: Robot, seconds: number) {
  const straight = angleTo(robot, game.player);
  const isClose = distanceBetween(robot, game.player) < 1.5;
  const route = followSteps(game.level, game.stepsToPlayer, robot, "closer");
  const angle = isClose ? straight : route;
  robot.facing = straight;
  if (angle === null) {
    lookSomewhereElse(game, robot, seconds);
    return;
  }
  robot.stuckTime = 0;

  moveRobot(game, robot, angle, ROBOTS.night.speed * seconds);
  robot.closeTo = distanceBetween(robot, game.player);
  const scrapes = Math.floor(robot.age / SCRAPE_INTERVAL);
  const scrapesBefore = Math.floor((robot.age - seconds) / SCRAPE_INTERVAL);
  if (scrapes !== scrapesBefore) {
    game.events.push({ type: "nightShiftMoves", x: robot.x, y: robot.y });
  }
}

