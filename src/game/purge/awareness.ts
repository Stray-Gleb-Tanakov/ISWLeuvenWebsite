/* How robots notice the player: by sight, by sound, or by being bumped into. */

import { ALARMING_LOUDNESS, AWARENESS, LOUDNESS, ROBOTS } from "./config";
import {
  angleDifference,
  angleTo,
  castRay,
  distanceBetween,
  hasLineOfSight,
  normalizeAngle,
} from "./geometry";
import { dialUpHears } from "./dialUp";
import { floorAt } from "./level";
import { chestOf } from "./player";
import { isFlying, robotCentre, walkSafely } from "./robotBody";
import { placeSeenFrom } from "./seam";
import { isRoomLit, isTorchWorking } from "./torch";
import type { Game, Point, Robot } from "./types";

export function startHunting(game: Game, robot: Robot) {
  robot.awareness = "hunting";
  robot.suspicion = 1;
  robot.lostFor = 0;
  game.events.push({ type: "robotNotices", kind: robot.kind, x: robot.x, y: robot.y });
}

export function stopHunting(game: Game, robot: Robot) {
  robot.awareness = "patrol";
  robot.suspicion = 0.3;
  robot.patrolGoal = null;
  robot.restTime = 1;
  robot.windup = 0;
  robot.shotsLeft = 0;
  game.events.push({ type: "robotGivesUp", x: robot.x, y: robot.y });
}

/* Lets every robot within earshot hear something. Sleeping robots hear half as far. */
export function makeNoise(game: Game, source: Point, loudness: number) {
  for (const robot of game.robots) {
    if (robot.kind === "dialup") {
      dialUpHears(game, robot, source, loudness);
      continue;
    }
    if (robot.kind === "roof") {
      const technician = game.stuckLift?.technician;
      if (technician) Object.assign(technician, { heardAt: game.time, heard: { ...source } });
      continue;
    }
    const canReact = robot.awareness !== "hunting" && robot.health > 0;
    if (!canReact || robot.kind === "night" || robot.kind === "echo") continue;

    const hearingRange = robot.awareness === "asleep" ? loudness / 2 : loudness;
    if (distanceBetween(robot, source) > hearingRange) continue;

    if (loudness >= ALARMING_LOUDNESS) startHunting(game, robot);
    else hearFaintNoise(game, robot, source);
  }
}

function hearFaintNoise(game: Game, robot: Robot, source: Point) {
  robot.suspicion += AWARENESS.noiseSuspicion;
  if (robot.suspicion >= 1) {
    startHunting(game, robot);
    return;
  }
  robot.facing = angleTo(robot, source);
  robot.patrolGoal = null;
  robot.restTime = 1.2;
  game.events.push({ type: "robotSuspicious", x: robot.x, y: robot.y });
}

/* How far away the player can be spotted right now. */
export function visibilityRange(game: Game): number {
  const { player } = game;
  const isLit = isTorchWorking(game) || isRoomLit(game, player);
  const range = isLit ? AWARENESS.sightInLight : AWARENESS.sightInDark;
  const { crouching } = player;
  return crouching ? range * AWARENESS.crouchMultiplier : range;
}

function canSeePlayer(game: Game, robot: Robot): boolean {
  if (robot.awareness === "asleep") return false;
  const player = placeSeenFrom(game.level.seam, robot, game.player);
  if (distanceBetween(robot, player) > visibilityRange(game)) return false;
  const angleToPlayer = angleTo(robot, player);
  if (angleDifference(angleToPlayer, robot.facing) > AWARENESS.sightAngle) return false;
  return hasLineOfSight(game.level, robotCentre(robot), chestOf(game.player));
}

/* How fast suspicion grows, per second. The closer the player, the faster. */
function suspicionRate(game: Game, robot: Robot): number {
  const distance = distanceBetween(robot, placeSeenFrom(game.level.seam, robot, game.player));
  const isTouching = distance < AWARENESS.touchRange && !game.player.crouching;
  if (isTouching) return robot.awareness === "asleep" ? 0.8 : 2;
  if (!canSeePlayer(game, robot)) return 0;
  const closeness = 1 - distance / visibilityRange(game);
  return 1 + closeness * 3.2;
}

/* One step for a robot that hasn't noticed the player. */
export function updateUnawareRobot(game: Game, robot: Robot, seconds: number) {
  const rate = suspicionRate(game, robot);
  if (rate === 0) {
    robot.suspicion = Math.max(0, robot.suspicion - seconds * 0.3);
  } else {
    const wasCalm = robot.suspicion < AWARENESS.suspicious;
    robot.suspicion += rate * seconds;
    if (robot.suspicion >= 1) {
      startHunting(game, robot);
      return;
    }
    const isSuspicious = robot.suspicion >= AWARENESS.suspicious;
    if (wasCalm && isSuspicious) {
      game.events.push({ type: "robotSuspicious", x: robot.x, y: robot.y });
    }
    if (isSuspicious && robot.awareness === "patrol") {
      const player = placeSeenFrom(game.level.seam, robot, game.player);
      turnTowards(robot, angleTo(robot, player), seconds * 4);
      return;
    }
  }

  const canWalk = robot.awareness === "patrol" && ROBOTS[robot.kind].speed > 0;
  if (canWalk) patrol(game, robot, seconds);
}

function turnTowards(robot: Robot, angle: number, amount: number) {
  robot.facing += normalizeAngle(angle - robot.facing) * Math.min(1, amount);
}

function patrol(game: Game, robot: Robot, seconds: number) {
  if (robot.restTime > 0) {
    robot.restTime -= seconds;
    return;
  }
  robot.patrolGoal ??= pickPatrolGoal(game, robot);
  if (!robot.patrolGoal) return;

  const goalAngle = angleTo(robot, robot.patrolGoal);
  turnTowards(robot, goalAngle, seconds * 5);
  if (angleDifference(goalAngle, robot.facing) > 0.5) return;

  const { speed } = ROBOTS[robot.kind];
  const hitWall = walkSafely(game, robot, goalAngle, speed * 0.35 * seconds);
  if (hitWall || distanceBetween(robot, robot.patrolGoal) < 0.2) {
    robot.patrolGoal = null;
    robot.restTime = 0.8 + game.random() * 3;
  }
}

/* A spot a few tiles away in a random direction, or null if there's a wall right there. */
function pickPatrolGoal(game: Game, robot: Robot): Point | null {
  const angle = game.random() * Math.PI * 2;
  const freeDistance = castRay(game.level, robotCentre(robot), angle, 0, 7).distance;
  if (freeDistance < 2) return null;
  const distance = Math.min(freeDistance - 0.8, 1.5 + game.random() * 4);
  const goal = {
    x: robot.x + Math.cos(angle) * distance,
    y: robot.y + Math.sin(angle) * distance,
  };
  /* Robots on patrol stay on their own floor, so they don't walk off balconies. */
  const isSameHeight = Math.abs(floorAt(game.level, goal.x, goal.y) - robot.z) < 0.7;
  return isSameHeight || isFlying(robot) ? goal : null;
}

/* The sound of a footstep, 0 when crouching. */
export function footstepLoudness(game: Game): number {
  if (game.player.crouching) return 0;
  const { running } = LOUDNESS;
  return game.player.upgrades.includes("socks") ? running / 2 : running;
}
