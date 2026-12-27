/* Two robots that need snow: an ice drill that travels under it, and a snowplow. */

import { damagePlayer, pushPlayer } from "./damage";
import { angleDifference, angleTo, distanceBetween, normalizeAngle } from "./geometry";
import { floorAt } from "./level";
import { angleToChase, robotSpeed, scaleDamage, walk, type View } from "./robotActions";
import { walkSafely } from "./robotBody";
import type { Game, Point, Robot } from "./types";

/* ---------- Ice Auger ---------- */

const AUGER = {
  strikeDistance: 1.9,
  /* Seconds that the snow shakes before it comes up. Enough to step aside, for somebody who doesn't freeze. */
  warningTime: 1.2,
  reach: 0.72,
  damage: 26,
  throwsUp: 5,
  /* It has to get its breath back above the snow. That's when it can be hit. */
  standsFor: 3,
  cooldown: 4.5,
};

/* All that can be seen is a heap of snow that moves. Nothing can hit it in there. */
export function isUnderSnow(robot: Robot): boolean {
  const isUp = robot.awareness === "hunting" && robot.actionTime > 0;
  return robot.kind === "auger" && !isUp;
}

/* Digs to the player, and comes up where they stood when the snow began to shake. */
export function updateAuger(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.actionTime > 0) {
    robot.actionTime -= seconds;
    return;
  }
  if (robot.windup > 0) {
    robot.windup -= seconds;
    digTowards(game, robot, robot.patrolGoal!, seconds);
    if (robot.windup <= 0) comeUp(game, robot);
    return;
  }
  if (view.distance < AUGER.strikeDistance && robot.cooldown <= 0) {
    const { x, y } = game.player;
    robot.windup = AUGER.warningTime;
    robot.patrolGoal = { x, y };
    game.events.push({ type: "augerDigs", x, y });
    return;
  }
  walk(game, robot, angleToChase(game, robot, view), seconds);
}

/* It's there before the warning is over. */
function digTowards({ level }: Game, robot: Robot, spot: Point, seconds: number) {
  const share = Math.min(1, seconds * 7);
  robot.x += (spot.x - robot.x) * share;
  robot.y += (spot.y - robot.y) * share;
  robot.z = floorAt(level, robot.x, robot.y);
}

function comeUp(game: Game, robot: Robot) {
  const { player } = game;
  robot.actionTime = AUGER.standsFor;
  robot.cooldown = AUGER.cooldown;
  game.events.push({ type: "augerComesUp", x: robot.x, y: robot.y, z: robot.z });
  const isInTheAir = player.z > robot.z + 0.45;
  if (distanceBetween(robot, player) > AUGER.reach || isInTheAir) return;
  damagePlayer(game, scaleDamage(game, AUGER.damage), robot, "an ice drill. from below");
  player.speedZ = AUGER.throwsUp;
  player.isOnGround = false;
}

/* ---------- Snowplow ---------- */

const PLOW = {
  turnSpeed: 1.5,
  chargesFrom: 15,
  revTime: 1.4,
  /* This long before it leaves, it stops aiming. */
  lockTime: 0.3,
  chargeSpeed: 8,
  chargeTime: 2.6,
  reach: 1,
  damage: 27,
  push: 15,
  /* Seconds that it stands still: after a crash, and after a miss. */
  crashTime: 2.8,
  skidTime: 1.1,
  pause: 0.8,
  helplessMultiplier: 1.5,
  /* Half of what its blade covers, in radians. */
  bladeAngle: 1,
};

/* Its blade stops everything from the front, except while it stands still after a charge. */
export function isBehindBlade(robot: Robot, source: Point): boolean {
  if (robot.kind !== "plow" || robot.action === "dazed") return false;
  return angleDifference(angleTo(robot, source), robot.facing) < PLOW.bladeAngle;
}

/* A lot easier to hurt while it's stuck somewhere. */
export function damageToPlow({ action }: Robot, damage: number): number {
  return action === "dazed" ? damage * PLOW.helplessMultiplier : damage;
}

/* Turns around slowly, revs, and then goes in a straight line until something stops it. */
export function updatePlow(game: Game, robot: Robot, view: View, seconds: number) {
  robot.actionTime -= seconds;
  switch (robot.action) {
    case "crouch":
      if (robot.actionTime > PLOW.lockTime) turnPlow(robot, view.angle, seconds * 2);
      if (robot.actionTime <= 0) startAction(robot, "charge", PLOW.chargeTime);
      return;
    case "charge":
      charge(game, robot, view, seconds);
      return;
    case "dazed":
      if (robot.actionTime > 0) return;
      startAction(robot, "prowl", 0);
      robot.cooldown = PLOW.pause;
      return;
    default:
      drive(game, robot, view, seconds);
  }
}

function startAction(robot: Robot, action: Robot["action"], time: number) {
  robot.action = action;
  robot.actionTime = time;
}

function turnPlow(robot: Robot, wantedAngle: number, seconds: number) {
  const mostTurn = PLOW.turnSpeed * seconds;
  const turn = normalizeAngle(wantedAngle - robot.facing);
  robot.facing = normalizeAngle(robot.facing + Math.max(-mostTurn, Math.min(mostTurn, turn)));
}

function drive(game: Game, robot: Robot, view: View, seconds: number) {
  const route = angleToChase(game, robot, view);
  if (route !== null) turnPlow(robot, route, seconds);
  const isFacingPlayer = angleDifference(view.angle, robot.facing) < 0.4;
  const canCharge = view.canSee && isFacingPlayer && view.distance < PLOW.chargesFrom;
  if (canCharge && robot.cooldown <= 0) {
    startAction(robot, "crouch", PLOW.revTime);
    game.events.push({ type: "plowRevs", x: robot.x, y: robot.y });
    return;
  }
  walkSafely(game, robot, robot.facing, robotSpeed(robot) * seconds);
}

function charge(game: Game, robot: Robot, view: View, seconds: number) {
  const hitWall = walkSafely(game, robot, robot.facing, PLOW.chargeSpeed * seconds);
  if (hitWall) {
    startAction(robot, "dazed", PLOW.crashTime);
    game.events.push({ type: "plowCrashes", x: robot.x, y: robot.y });
    return;
  }
  const isSameHeight = Math.abs(robot.z - game.player.z) < 1;
  const isInFront = angleDifference(view.angle, robot.facing) < 1.3;
  if (view.distance < PLOW.reach && isSameHeight && isInFront) {
    damagePlayer(game, scaleDamage(game, PLOW.damage), robot, "a snowplow. you were in the way");
    pushPlayer(game, robot.facing, PLOW.push);
    startAction(robot, "dazed", PLOW.skidTime);
    return;
  }
  if (robot.actionTime <= 0) startAction(robot, "dazed", PLOW.skidTime);
}
