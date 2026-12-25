/* Hurting robots, hurting the player, explosions and breaking doors. */

import { makeNoise, startHunting } from "./awareness";
import {
  ARENA_CENTRE,
  BLADE,
  LOUDNESS,
  NEXUS,
  NIGHT_SHIFT,
  OVERCLOCKED,
  PLATE_ABSORBS,
  ROBOTS,
  TURN,
} from "./config";
import { angleTo, distanceBetween, hasLineOfSight, normalizeAngle } from "./geometry";
import { isSolid, setTile, tileAt } from "./level";
import { chestOf } from "./player";
import { isBehindFirewall } from "./officeRobots";
import { robotCentre } from "./robotBody";
import { breakCamerasNear } from "./securityCameras";
import { createRobot, dropLoot } from "./spawn";
import type { Game, HitMethod, Point, Point3, Robot } from "./types";

const BLADE_SWINGS: HitMethod[] = ["blade", "lunge"];
/* What a Firewall can stop. Explosions, sudo and a lunge out of a dash go through. */
const BLOCKABLE: HitMethod[] = ["blade", "thrown", "staple", "shred", "ping", "reflect"];
const NIGHT_SHIFT_STUNNERS: HitMethod[] = ["shred", "ping", "explosion"];

/* ---------- robots ---------- */

export function damageRobot(
  game: Game,
  robot: Robot,
  baseDamage: number,
  method: HitMethod,
  source: Point,
  push = 0,
) {
  if (robot.health <= 0 || robot.action === "down") return;
  if (robot.kind === "night") {
    hitNightShift(game, robot, method);
    return;
  }

  if (BLOCKABLE.includes(method) && isBehindFirewall(robot, source)) {
    damageShield(game, robot, baseDamage);
    if (robot.awareness !== "hunting") startHunting(game, robot);
    return;
  }

  const caughtUnaware = robot.awareness !== "hunting";
  const isBackstab = caughtUnaware && BLADE_SWINGS.includes(method);
  let damage = baseDamage;
  if (isBackstab) damage *= BLADE.backstabMultiplier;
  if (robot.action === "sit" || robot.action === "dazed") damage *= NEXUS.helplessMultiplier;

  robot.health -= damage;
  robot.hurtTime = 0.12;
  game.events.push({
    type: "robotHit",
    x: robot.x,
    y: robot.y,
    height: middleHeight(robot),
    damage,
  });

  if (robot.kind === "nexus") {
    reactToNexusHit(game, robot);
    return;
  }
  if (robot.health <= 0) {
    destroyRobot(game, robot, isBackstab ? "backstab" : method);
    return;
  }
  if (caughtUnaware) startHunting(game, robot);
  pushRobot(robot, source, push);
  staggerRobot(game, robot, damage);
}

/* The bricks take the damage instead, until the wall falls apart. */
function damageShield(game: Game, robot: Robot, damage: number) {
  robot.shield -= damage;
  game.events.push({ type: "clang", ...robotCentre(robot) });
  if (robot.shield > 0) return;
  robot.stunTime = 0.8;
  robot.windup = 0;
  game.events.push({ type: "firewallBreaks", ...robotCentre(robot) });
}

function middleHeight(robot: Robot): number {
  return robot.z + ROBOTS[robot.kind].height / 2;
}

function pushRobot(robot: Robot, source: Point, push: number) {
  if (ROBOTS[robot.kind].speed === 0) return;
  const strength = robot.kind === "walker" ? push * 0.25 : push;
  const angle = angleTo(source, robot);
  robot.pushX += Math.cos(angle) * strength;
  robot.pushY += Math.sin(angle) * strength;
}

/* Hard hits always interrupt a robot, light ones sometimes. A beeping sweeper can't be stopped. */
function staggerRobot(game: Game, robot: Robot, damage: number) {
  const isStaggered = damage >= 20 || game.random() < 0.25;
  if (!isStaggered) return;
  const stunTime = robot.kind === "walker" ? 0.12 : 0.3;
  robot.stunTime = Math.max(robot.stunTime, stunTime);
  if (robot.kind !== "sweeper") robot.windup = 0;
}

function destroyRobot(game: Game, robot: Robot, method: HitMethod) {
  const isSilent = method === "backstab";
  const score = ROBOTS[robot.kind].score * (robot.isOverclocked ? OVERCLOCKED.score : 1);
  game.kills++;
  if (isSilent) game.silentKills++;
  game.score += isSilent ? score * 1.5 : score;
  game.wrecks.push({ x: robot.x, y: robot.y, kind: robot.kind });
  game.events.push({
    type: "robotKilled",
    x: robot.x,
    y: robot.y,
    height: middleHeight(robot),
    kind: robot.kind,
    method,
  });
  dropLoot(game, robot);
  if (robot.kind === "sweeper" && !isSilent) explode(game, robotCentre(robot), 1.5, 24);
}

/* ---------- the Night Shift ---------- */

export function removeNightShift(game: Game, robot: Robot, secondsAway: number) {
  robot.health = 0;
  game.nightShiftArrivesAt = game.time + secondsAway;
}

/* It can't be broken. Heavy weapons hold it up for a moment, and sudo sends it away. */
function hitNightShift(game: Game, robot: Robot, method: HitMethod) {
  game.events.push({ type: "clang", ...robotCentre(robot) });
  if (method === "sudo") {
    removeNightShift(game, robot, NIGHT_SHIFT.backAfterSudo);
    game.events.push({ type: "nightShiftLeaves", x: robot.x, y: robot.y });
    return;
  }
  const stunTime = NIGHT_SHIFT_STUNNERS.includes(method) ? 2.5 : 0.8;
  robot.stunTime = Math.max(robot.stunTime, stunTime);
}

/* ---------- NEXUS ---------- */

/* At the end he lies down instead of dying, so the player can choose what happens to him. */
function reactToNexusHit(game: Game, nexus: Robot) {
  if (nexus.action === "sit") {
    nexus.action = "stalk";
    nexus.actionTime = 0.8;
  }
  const healthLeft = nexus.health / nexus.maxHealth;
  if (nexus.phase === 0 && healthLeft < 2 / 3) startNexusPhase(game, nexus, 1);
  else if (nexus.phase === 1 && healthLeft < 1 / 3) startNexusPhase(game, nexus, 2);
  if (nexus.health <= 1) knockDownNexus(game, nexus);
}

function startNexusPhase(game: Game, nexus: Robot, phase: number) {
  nexus.phase = phase;
  nexus.action = "stalk";
  nexus.actionTime = 1.2;
  game.events.push({ type: "nexusPhase", phase });

  const helperCount = phase + 1;
  for (let index = 0; index < helperCount; index++) {
    /* On the sides of the chamber, where there are no blocks or pillars. */
    const angle = (index / helperCount) * TURN;
    const position = {
      x: ARENA_CENTRE.x + Math.cos(angle) * 11,
      y: ARENA_CENTRE.y + Math.sin(angle) * 7,
    };
    const kind = phase === 2 && index % 2 === 1 ? "drone" : "sweeper";
    if (!isSolid(game.level, position.x, position.y)) {
      game.robots.push(createRobot(game, kind, position, "hunting"));
    }
  }
}

function knockDownNexus(game: Game, nexus: Robot) {
  nexus.health = 1;
  nexus.action = "down";
  game.shots = game.shots.filter((shot) => shot.fromPlayer);
  for (const robot of game.robots) {
    if (robot !== nexus) robot.health = 0;
  }
  game.events.push({ type: "nexusDown" });
}

/* ---------- explosions and doors ---------- */

const EXPLOSION_TO_ROBOTS = 1.6;

export function explode(
  game: Game,
  centre: Point3,
  radius: number,
  damage: number,
  hurtsPlayer = false,
  killer = "a robot vacuum with a knife taped to it",
) {
  const { x, y, z } = centre;
  game.events.push({ type: "explosion", x, y, z, radius });
  makeNoise(game, centre, LOUDNESS.explosion);

  const reach = radius + 0.2;
  const isInBlast = (target: Point3) => {
    const distance = Math.hypot(distanceBetween(centre, target), target.z - centre.z);
    return distance < reach && hasLineOfSight(game.level, centre, target);
  };
  breakCamerasNear(game, centre, reach, "explosion");

  for (const robot of [...game.robots]) {
    if (robot.health > 0 && isInBlast(robotCentre(robot))) {
      damageRobot(game, robot, damage * EXPLOSION_TO_ROBOTS, "explosion", centre, 5);
    }
  }
  if (hurtsPlayer && isInBlast(chestOf(game.player))) {
    const falloff = 1 - (distanceBetween(centre, game.player) / reach) * 0.5;
    damagePlayer(game, Math.round(damage * falloff), centre, killer);
  }
  breakDoorsAround(game, centre, radius);
}

function breakDoorsAround(game: Game, centre: Point, radius: number) {
  for (let y = Math.floor(centre.y - radius); y <= centre.y + radius; y++) {
    for (let x = Math.floor(centre.x - radius); x <= centre.x + radius; x++) {
      const tileCentre = { x: x + 0.5, y: y + 0.5 };
      if (distanceBetween(centre, tileCentre) < radius + 0.6) breakDoor(game, x, y);
    }
  }
}

/* Does nothing if there is no door on that tile. */
export function breakDoor(game: Game, tileX: number, tileY: number) {
  if (tileAt(game.level, tileX, tileY) !== "D") return;
  setTile(game.level, tileX, tileY, ".");
  game.stepsUpdatedAt = -Infinity;

  const centre = { x: tileX + 0.5, y: tileY + 0.5 };
  game.events.push({ type: "doorBroken", ...centre });
  makeNoise(game, centre, LOUDNESS.door);
}

/* ---------- the player ---------- */

export function damagePlayer(game: Game, baseDamage: number, source: Point, killer: string) {
  const { player } = game;
  const isDashing = player.dashTime > 0;
  if (isDashing || game.status !== "playing") return;

  const hasVest = player.upgrades.includes("vest");
  const damage = hasVest ? Math.ceil(baseDamage * 0.8) : baseDamage;
  const absorbed = Math.min(player.plate, Math.ceil(damage * PLATE_ABSORBS));
  player.plate -= absorbed;
  player.health -= damage - absorbed;
  game.damageTaken += damage;
  game.events.push({
    type: "playerHurt",
    damage,
    fromAngle: normalizeAngle(angleTo(player, source) - player.angle),
  });

  if (player.health <= 0) {
    player.health = 0;
    game.status = "dead";
    game.killer = killer;
    game.events.push({ type: "playerDied", killer });
  }
}

export function pushPlayer(game: Game, angle: number, strength: number) {
  game.player.speedX += Math.cos(angle) * strength;
  game.player.speedY += Math.sin(angle) * strength;
}
