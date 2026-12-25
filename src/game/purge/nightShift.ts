/* The Night Shift: a maintenance robot that walks towards the player, but stands still while it is
   being looked at. It can't be destroyed. After touching the player it disappears for a while. */

import { NIGHT_SHIFT, ROBOTS } from "./config";
import { damagePlayer, removeNightShift } from "./damage";
import {
  angleDifference,
  angleTo,
  distanceBetween,
  followSteps,
  hasLineOfSight,
  stepsAt,
} from "./geometry";
import { floorAt } from "./level";
import { eyesOf } from "./player";
import { moveRobot, robotCentre, updateRobotHeight } from "./robotBody";
import { createRobot } from "./spawn";
import { isRoomLit, isTorchWorking } from "./torch";
import { findHiddenPlaces } from "./waves";
import type { Game, Point, Robot } from "./types";

/* It scrapes over the floor this often while it moves, in seconds. */
const SCRAPE_INTERVAL = 0.55;
const RETRY_DELAY = 10;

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
  robot.stunTime = Math.max(0, robot.stunTime - seconds);
  updateRobotHeight(game, robot, seconds);
  const wasFrozen = robot.frozen;
  robot.frozen = isBeingWatched(game, robot);
  if (robot.frozen || robot.stunTime > 0) return;

  /* A short pause after the player looks away. */
  if (wasFrozen) robot.cooldown = 0.25;
  robot.cooldown -= seconds;
  if (robot.cooldown > 0) return;

  approachPlayer(game, robot, seconds);
  const isDashing = game.player.dashTime > 0;
  const isSameHeight = Math.abs(robot.z - game.player.z) < 0.9;
  const isClose = distanceBetween(robot, game.player) < NIGHT_SHIFT.touchRange;
  const canTouch = isClose && isSameHeight;
  if (canTouch && !isDashing) touchPlayer(game, robot);
}

function approachPlayer(game: Game, robot: Robot, seconds: number) {
  const straight = angleTo(robot, game.player);
  const isClose = distanceBetween(robot, game.player) < 1.5;
  const route = followSteps(game.level, game.stepsToPlayer, robot, "closer");
  const angle = isClose ? straight : route;
  robot.facing = straight;
  if (angle === null) return;

  moveRobot(game, robot, angle, ROBOTS.night.speed * seconds);
  const scrapes = Math.floor(robot.age / SCRAPE_INTERVAL);
  const scrapesBefore = Math.floor((robot.age - seconds) / SCRAPE_INTERVAL);
  if (scrapes !== scrapesBefore) {
    game.events.push({ type: "nightShiftMoves", x: robot.x, y: robot.y });
  }
}

function touchPlayer(game: Game, robot: Robot) {
  const damage = NIGHT_SHIFT.damage + game.floor * NIGHT_SHIFT.damagePerFloor;
  damagePlayer(game, damage, robot, ROBOTS.night.name);
  removeNightShift(game, robot, NIGHT_SHIFT.backAfterTouch);
  game.events.push({ type: "nightShiftTouches", x: robot.x, y: robot.y });
}
