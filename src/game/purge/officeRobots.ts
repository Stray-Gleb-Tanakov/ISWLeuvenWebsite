/* Three robots that used to be office equipment: a vending machine that lobs exploding cans, a
   projector that burns, and a Firewall that hides behind a real wall. */

import { PLAYER } from "./config";
import { damagePlayer, pushPlayer } from "./damage";
import {
  angleDifference,
  angleTo,
  castRay,
  distanceBetween,
  normalizeAngle,
  slopeTo,
} from "./geometry";
import { chestOf } from "./player";
import { addRobotShot, angleToChase, scaleDamage, walk, type View } from "./robotActions";
import { robotCentre } from "./robotBody";
import type { Game, Point, Robot } from "./types";

/* ---------- vending machine ---------- */

const VENDING = {
  range: 13,
  cans: 3,
  firstWindup: 0.7,
  nextWindup: 0.32,
  cooldown: 2.6,
  canSpeed: 6.5,
  canDamage: 15,
  canBlast: 1.2,
};

/* Stands still. Its cans fly in a high curve, so tables and crates don't stop them. */
export function updateVending(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.shotsLeft === 0) {
    const canAttack = view.canSee && robot.cooldown <= 0 && view.distance < VENDING.range;
    if (!canAttack) return;
    robot.shotsLeft = VENDING.cans;
    robot.windup = VENDING.firstWindup;
    return;
  }
  robot.windup -= seconds;
  if (robot.windup > 0) return;

  lobCan(game, robot, view);
  robot.shotsLeft--;
  robot.windup = robot.shotsLeft > 0 ? VENDING.nextWindup : 0;
  if (robot.shotsLeft === 0) robot.cooldown = VENDING.cooldown + game.random();
}

function lobCan(game: Game, robot: Robot, view: View) {
  const angle = view.angle + (game.random() - 0.5) * 0.25;
  const flightTime = Math.max(0.5, Math.min(1.7, view.distance / VENDING.canSpeed));
  const speed = view.distance / flightTime;
  const heightDifference = game.player.z - robotCentre(robot).z;
  /* The speed upwards that makes it land exactly at the player's feet. */
  const speedZ = heightDifference / flightTime + (PLAYER.gravity * flightTime) / 2;
  addRobotShot(game, robot, angle, {
    kind: "can",
    speedX: Math.cos(angle) * speed,
    speedY: Math.sin(angle) * speed,
    speedZ,
    damage: scaleDamage(game, VENDING.canDamage),
    radius: 0.12,
    gravity: PLAYER.gravity,
    blast: VENDING.canBlast,
  });
  game.events.push({ type: "robotShoots", kind: "vending", x: robot.x, y: robot.y });
}

/* ---------- projector ---------- */

const PROJECTOR = {
  range: 18,
  windup: 1.25,
  /* This long before it fires, the beam stops following the player. */
  lockTime: 0.28,
  cooldown: 2.2,
  damage: 20,
  beamRadius: 0.32,
};

/* Shows its beam first, so the player can step out of it, dash, or break the line of sight. */
export function updateProjector(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.windup <= 0) {
    if (!view.canSee || robot.cooldown > 0 || view.distance > PROJECTOR.range) return;
    robot.windup = PROJECTOR.windup;
    game.events.push({ type: "beamCharges", x: robot.x, y: robot.y });
    return;
  }

  const isStillAiming = robot.windup > PROJECTOR.lockTime;
  if (isStillAiming && !view.canSee) {
    robot.windup = 0;
    robot.cooldown = 0.8;
    return;
  }
  if (isStillAiming) {
    robot.chargeAngle = view.angle;
    robot.aimSlope = slopeTo(robotCentre(robot), chestOf(game.player));
  }
  robot.windup -= seconds;
  if (robot.windup > 0) return;

  robot.cooldown = PROJECTOR.cooldown + game.random();
  game.events.push({ type: "beamFires", x: robot.x, y: robot.y });
  if (isPlayerInBeam(game, robot)) {
    damagePlayer(game, scaleDamage(game, PROJECTOR.damage), robot, "a projector. in 4K");
  }
}

function isPlayerInBeam(game: Game, robot: Robot): boolean {
  const lens = robotCentre(robot);
  const chest = chestOf(game.player);
  const distance = distanceBetween(lens, chest);
  const wall = castRay(game.level, lens, robot.chargeAngle, robot.aimSlope, distance);
  if (wall.distance < distance - 0.2) return false;
  const offAngle = normalizeAngle(angleTo(lens, chest) - robot.chargeAngle);
  const beside = Math.abs(Math.sin(offAngle)) * distance;
  const above = Math.abs(lens.z + robot.aimSlope * distance - chest.z);
  return beside < PROJECTOR.beamRadius && above < 0.45;
}

/* ---------- Firewall ---------- */

const FIREWALL = {
  turnSpeed: 2.3,
  /* Half the width of what its wall covers, in radians. */
  coveredAngle: 1.1,
  bashDistance: 1.5,
  bashWindup: 0.45,
  bashSpeed: 9,
  bashReach: 1,
  bashDamage: 14,
  cooldown: 1.7,
};

/* It turns slowly, so running or dashing around it works. */
export function turnFirewall(robot: Robot, wantedAngle: number, seconds: number) {
  const maxTurn = FIREWALL.turnSpeed * seconds;
  const turn = normalizeAngle(wantedAngle - robot.facing);
  robot.facing = normalizeAngle(robot.facing + Math.max(-maxTurn, Math.min(maxTurn, turn)));
}

export function isBehindFirewall(robot: Robot, source: Point): boolean {
  if (robot.shield <= 0 || robot.stunTime > 0) return false;
  return angleDifference(angleTo(robot, source), robot.facing) < FIREWALL.coveredAngle;
}

export function updateFirewall(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.windup > 0) {
    robot.windup -= seconds;
    if (robot.windup <= 0) {
      robot.pushX = Math.cos(robot.facing) * FIREWALL.bashSpeed;
      robot.pushY = Math.sin(robot.facing) * FIREWALL.bashSpeed;
      robot.cooldown = FIREWALL.cooldown;
    }
    return;
  }

  const isBashing = Math.hypot(robot.pushX, robot.pushY) > 3;
  const isSameHeight = Math.abs(robot.z - game.player.z) < 0.9;
  const isInFront = angleDifference(view.angle, robot.facing) < FIREWALL.coveredAngle;
  if (isBashing && isSameHeight && isInFront && view.distance < FIREWALL.bashReach) {
    damagePlayer(game, scaleDamage(game, FIREWALL.bashDamage), robot, "a Firewall. it blocked you");
    pushPlayer(game, robot.facing, 11);
    robot.pushX = 0;
    robot.pushY = 0;
    return;
  }

  const canBash = view.distance < FIREWALL.bashDistance && isInFront && isSameHeight;
  if (canBash && robot.cooldown <= 0) {
    robot.windup = FIREWALL.bashWindup;
    return;
  }
  if (view.distance > 0.8) walk(game, robot, angleToChase(game, robot, view), seconds);
}
