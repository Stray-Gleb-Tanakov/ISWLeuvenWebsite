/* NEXUS, the boss: a guard dog. He stalks the player, then picks one of three attacks. Telling him to
   sit works for a moment, and a charge into a wall leaves him dazed. */

import { NEXUS, ROBOTS, TURN } from "./config";
import { damagePlayer, pushPlayer } from "./damage";
import { angleTo, distanceBetween, hasLineOfSight, slopeTo } from "./geometry";
import { chestOf } from "./player";
import { moveRobot, robotCentre } from "./robotBody";
import type { Game, NexusAction, Robot } from "./types";

export function updateNexus(game: Game, nexus: Robot, seconds: number) {
  nexus.actionTime -= seconds;
  nexus.cooldown -= seconds;
  switch (nexus.action) {
    case "down":
      return;
    case "sit":
    case "dazed":
      if (nexus.actionTime <= 0) startAction(nexus, "stalk", 1);
      return;
    case "stalk":
      return stalk(game, nexus, seconds);
    case "crouch":
      return crouch(game, nexus);
    case "charge":
      return charge(game, nexus, seconds);
    case "ring":
    case "spray":
      return bark(game, nexus, seconds);
  }
}

export function tellNexusToSit(game: Game, nexus: Robot) {
  startAction(nexus, "sit", NEXUS.sitTime);
  game.player.sitCooldown = NEXUS.sitCooldown;
  game.events.push({ type: "nexusSits" });
}

function startAction(nexus: Robot, action: NexusAction, duration: number) {
  nexus.action = action;
  nexus.actionTime = duration;
  nexus.shotsLeft = 0;
  nexus.windup = 0;
}

function stalk(game: Game, nexus: Robot, seconds: number) {
  const { player } = game;
  const angle = angleTo(nexus, player);
  const canSee = hasLineOfSight(game.level, robotCentre(nexus), chestOf(player));
  nexus.chargeAngle = angle;

  if (distanceBetween(nexus, player) > 1.5) {
    if (canSee) walkOrLeap(game, nexus, angle, seconds);
    else walkAroundPillar(game, nexus, angle, seconds);
  }
  if (canReach(game, nexus, 1.6) && nexus.cooldown <= 0) {
    damagePlayer(game, NEXUS.touchDamage, nexus, "NEXUS");
    pushPlayer(game, angle, 11);
    nexus.cooldown = 1.2;
  }
  if (canSee && nexus.actionTime <= 0) pickAttack(game, nexus);
}

/* He can't bite what stands on a high block. */
function canReach({ player }: Game, nexus: Robot, distance: number): boolean {
  const heightDifference = Math.abs(player.z - nexus.z);
  return distanceBetween(nexus, player) < distance && heightDifference < 1;
}

function walk(game: Game, nexus: Robot, angle: number, seconds: number): boolean {
  return moveRobot(game, nexus, angle, ROBOTS.nexus.speed * seconds);
}

/* He walks at the player. When something stays in the way, he leaps over it. */
const PATIENCE = 0.4;
const LEAP_SPEED = 6.4;

function walkOrLeap(game: Game, nexus: Robot, angle: number, seconds: number) {
  const isInAir = nexus.speedZ !== 0;
  const isBlocked = walk(game, nexus, angle, isInAir ? seconds * 2.5 : seconds);
  nexus.stuckTime = isBlocked && !isInAir ? nexus.stuckTime + seconds : 0;
  if (nexus.stuckTime < PATIENCE) return;
  nexus.stuckTime = 0;
  nexus.speedZ = LEAP_SPEED;
  game.events.push({ type: "robotShoots", kind: "nexus", x: nexus.x, y: nexus.y });
}

/* Circles the player. If that side is blocked, he tries the other one now and then. */
function walkAroundPillar(game: Game, nexus: Robot, angle: number, seconds: number) {
  const sideways = angle + nexus.strafeSide * 1.45;
  const hitWall = walk(game, nexus, sideways, seconds * 1.6);
  if (hitWall && game.random() < 0.04) {
    nexus.strafeSide = nexus.strafeSide === 1 ? -1 : 1;
  }
}

function pickAttack(game: Game, nexus: Robot) {
  const roll = game.random();
  if (roll < 0.4) startAction(nexus, "crouch", 0.8 - nexus.phase * 0.1);
  else if (roll < 0.75) startAction(nexus, "ring", 1.9 + nexus.phase * 0.5);
  else startAction(nexus, "spray", 1.6 + nexus.phase * 0.3);
}

/* He keeps aiming until just before he goes. After that the player can step aside. */
function crouch(game: Game, nexus: Robot) {
  if (nexus.actionTime > 0.2) nexus.chargeAngle = angleTo(nexus, game.player);
  if (nexus.actionTime <= 0) startAction(nexus, "charge", 1.3);
}

function charge(game: Game, nexus: Robot, seconds: number) {
  const speed = NEXUS.chargeSpeed + nexus.phase * 1.2;
  const hitWall = moveRobot(game, nexus, nexus.chargeAngle, speed * seconds);

  if (canReach(game, nexus, 1.2) && nexus.cooldown <= 0) {
    damagePlayer(game, NEXUS.chargeDamage, nexus, "NEXUS");
    pushPlayer(game, nexus.chargeAngle, 14);
    nexus.cooldown = 1;
  }
  if (hitWall) {
    startAction(nexus, "dazed", NEXUS.dazedTime);
    game.events.push({ type: "explosion", ...robotCentre(nexus), radius: 1 });
  } else if (nexus.actionTime <= 0) {
    startAction(nexus, "stalk", 1.2);
  }
}

/* shotsLeft counts up here: it is the number of barks so far, and turns each ring a little. */
function bark(game: Game, nexus: Robot, seconds: number) {
  nexus.windup -= seconds;
  if (nexus.windup <= 0) {
    game.events.push({ type: "robotShoots", kind: "nexus", x: nexus.x, y: nexus.y });
    if (nexus.action === "ring") barkRing(game, nexus);
    else barkSpray(game, nexus);
    nexus.shotsLeft++;
  }
  if (nexus.actionTime <= 0) startAction(nexus, "stalk", 1.6 - nexus.phase * 0.3);
}

/* Barks in every direction, low over the floor: jump over them, or slip through a gap. */
function barkRing(game: Game, nexus: Robot) {
  const count = 14 + nexus.phase * 3;
  const offset = nexus.shotsLeft * 0.17;
  for (let index = 0; index < count; index++) {
    const isGap = index % 7 === 0;
    if (isGap) continue;
    const angle = (index / count) * TURN + offset;
    addBark(game, nexus, angle, { speed: 5.4, damage: NEXUS.ringDamage, radius: 0.14 });
  }
  nexus.windup = 0.66;
}

function barkSpray(game: Game, nexus: Robot) {
  const spreads = nexus.phase > 0 ? [-0.3, -0.1, 0.1, 0.3] : [-0.18, 0, 0.18];
  const sway = Math.sin(nexus.age * 5) * 0.15;
  const aim = angleTo(nexus, game.player) + sway;
  for (const spread of spreads) {
    addBark(game, nexus, aim + spread, {
      speed: 8,
      damage: NEXUS.sprayDamage,
      radius: 0.12,
      isAimed: true,
    });
  }
  nexus.windup = 0.34;
}

interface Bark {
  speed: number;
  damage: number;
  radius: number;
  /* Aimed barks go up to where the player is. The others stay low. */
  isAimed?: boolean;
}
const LOW_BARK_HEIGHT = 0.3;

function addBark(game: Game, nexus: Robot, angle: number, bark: Bark) {
  const muzzle = ROBOTS.nexus.radius * 0.8;
  const mouth = robotCentre(nexus);
  const slope = bark.isAimed ? slopeTo(mouth, chestOf(game.player)) : 0;
  game.shots.push({
    id: game.nextId++,
    kind: "bark",
    x: nexus.x + Math.cos(angle) * muzzle,
    y: nexus.y + Math.sin(angle) * muzzle,
    z: bark.isAimed ? mouth.z : nexus.z + LOW_BARK_HEIGHT,
    speedX: Math.cos(angle) * bark.speed,
    speedY: Math.sin(angle) * bark.speed,
    speedZ: slope * bark.speed,
    damage: bark.damage,
    radius: bark.radius,
    fromPlayer: false,
    timeLeft: 6,
    bouncesLeft: 0,
  });
}
