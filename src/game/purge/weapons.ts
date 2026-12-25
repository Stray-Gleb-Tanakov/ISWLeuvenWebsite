/* The player's weapons, and everything that flies through the air. */

import { makeNoise } from "./awareness";
import {
  BLADE,
  CAMERA,
  HITS_BEFORE_PRAISE,
  LOUDNESS,
  MISSES_BEFORE_MOCKING,
  PING,
  ROBOTS,
  SHOT_OWNER,
  SHREDDER,
  STAPLER,
  SUDO,
  WEAPONS,
} from "./config";
import { breakDoor, damagePlayer, damageRobot, explode } from "./damage";
import {
  angleDifference,
  angleTo,
  castRay,
  distanceBetween,
  hasLineOfSight,
} from "./geometry";
import { findCameraOnLine, findRobotOnLine, pointAhead } from "./aiming";
import { ceilingAt, floorAt, isSolid, tileAt } from "./level";
import { fireHyperBeam } from "./iswlibur";
import { bodyOf, chestOf, eyesOf } from "./player";
import { heightOf, robotCentre } from "./robotBody";
import { breakCamera, breakCamerasNear } from "./securityCameras";
import { placeSeenFrom, shiftOnTheWay } from "./seam";
import { addStyle } from "./style";
import type { Game, HitMethod, Point, Point3, Robot, Shot } from "./types";
import { OFF } from "./specialConfig";

export function useWeapon(game: Game) {
  const { player } = game;
  if (player.weapon === "cutter") {
    if (!game.blade) swingBlade(game);
    return;
  }

  const { ammo, cooldown } = WEAPONS[player.weapon];
  if (player.weapon === "iswlibur") {
    player.weaponCooldown = cooldown;
    fireHyperBeam(game);
    return;
  }
  if (ammo) {
    if (player.ammo[ammo] <= 0) {
      game.events.push({ type: "outOfAmmo" });
      player.weapon = "cutter";
      player.weaponCooldown = 0.3;
      return;
    }
    player.ammo[ammo]--;
  }

  player.weaponCooldown = cooldown;
  game.events.push({ type: "shoot", weapon: player.weapon });
  const loudness = player.weapon === "stapler" ? LOUDNESS.stapler : LOUDNESS.bigGun;
  makeNoise(game, player, loudness);

  if (player.weapon === "stapler") rememberAim(game, fireStapler(game));
  if (player.weapon === "shredder") rememberAim(game, fireShredder(game));
  if (player.weapon === "ping") firePing(game);
}

/* Counts hits and misses, so ISW-Chan can say something about it. */
function rememberAim(game: Game, isHit: boolean) {
  game.shotsFired++;
  if (isHit) {
    game.shotsHit++;
    game.hitStreak++;
    game.missStreak = 0;
    if (game.hitStreak % HITS_BEFORE_PRAISE === 0) {
      game.events.push({ type: "goodAim", streak: game.hitStreak });
    }
    return;
  }
  game.missStreak++;
  game.hitStreak = 0;
  if (game.missStreak % MISSES_BEFORE_MOCKING === 0) {
    game.events.push({ type: "shotMissed", streak: game.missStreak });
  }
}

/* ---------- blade ---------- */

function swingBlade(game: Game) {
  const { player } = game;
  player.combo = player.comboTime > 0 ? (player.combo % 3) + 1 : 1;
  player.comboTime = BLADE.comboWindow;
  const isFinisher = player.combo === 3;
  const isLunge = game.time < player.lungeUntil;
  player.weaponCooldown = isFinisher ? BLADE.finisherCooldown : WEAPONS.cutter.cooldown;
  game.events.push({ type: "swing", combo: player.combo });

  let damage = isFinisher ? BLADE.finisherDamage : BLADE.damage;
  if (isLunge) damage *= BLADE.lungeMultiplier;
  if (player.upgrades.includes("whetstone")) damage *= 1.5;

  let reach = isFinisher ? BLADE.finisherReach : BLADE.reach;
  if (isLunge) reach = BLADE.lungeReach;
  const arc = isFinisher ? BLADE.finisherArc : BLADE.arc;

  const robotsHit = game.robots.filter((robot) => isInSwing(game, robot, reach, arc));
  for (const robot of robotsHit) {
    damageRobot(game, robot, damage, isLunge ? "lunge" : "blade", player, 4);
  }
  const parried = parryShots(game);
  if (parried) addStyle(game, "denied");
  breakCamerasNear(game, pointAhead(game, reach * 0.8), 0.9, "blade");
  hitWallWithBlade(game, reach, robotsHit.length > 0 || parried);
}

function isInSwing(game: Game, robot: Robot, reach: number, arc: number): boolean {
  const { player } = game;
  if (robot.health <= 0) return false;
  const place = placeSeenFrom(game.level.seam, player, robot);
  const distance = distanceBetween(player, place);
  if (distance > reach + ROBOTS[robot.kind].radius) return false;
  if (angleDifference(angleTo(player, place), player.angle) > arc) return false;
  /* The swing goes where the player looks, up or down. */
  const centre = robotCentre(robot);
  const bladeHeight = chestOf(player).z + player.pitch * distance;
  const reachUpDown = BLADE.verticalReach + heightOf(robot) / 2;
  if (Math.abs(centre.z - bladeHeight) > reachUpDown) return false;
  return hasLineOfSight(game.level, eyesOf(player), centre);
}

/* Sends shots back to where the player is looking. Returns true if there was one. */
function parryShots(game: Game): boolean {
  const { player } = game;
  const canParry = (shot: Shot) =>
    !shot.fromPlayer &&
    distanceBetween(player, shot) < BLADE.parryReach &&
    Math.abs(shot.z - chestOf(player).z) < BLADE.verticalReach &&
    angleDifference(angleTo(player, shot), player.angle) < BLADE.parryArc;

  const parried = game.shots.filter(canParry);
  for (const shot of parried) {
    const speed = Math.hypot(shot.speedX, shot.speedY) * BLADE.parrySpeedMultiplier;
    shot.speedX = Math.cos(player.angle) * speed;
    shot.speedY = Math.sin(player.angle) * speed;
    shot.speedZ = player.pitch * speed;
    shot.damage *= BLADE.parryDamageMultiplier;
    shot.fromPlayer = true;
    shot.timeLeft = 3;
    game.events.push({ type: "reflect", x: shot.x, y: shot.y, z: shot.z });
  }
  return parried.length > 0;
}

function hitWallWithBlade(game: Game, reach: number, hitSomethingElse: boolean) {
  const { player, level } = game;
  const wall = castRay(level, eyesOf(player), player.angle, player.pitch, reach);
  if (wall.surface === "nothing") return;

  const tile = tileAt(level, wall.tileX, wall.tileY);
  if (tile === "D") {
    breakDoor(game, wall.tileX, wall.tileY);
    return;
  }
  const metalDoor = level.metalDoors.find(({ tiles }) => {
    return tiles.some(({ x, y }) => x === wall.tileX && y === wall.tileY);
  });
  if (metalDoor) game.events.push({ type: "metalDoorHit", number: metalDoor.number });
  if (hitSomethingElse) return;
  game.events.push({ type: "clang", ...pointAhead(game, wall.distance) });
  makeNoise(game, player, LOUDNESS.bladeOnWall);
}

export function throwBlade(game: Game) {
  if (game.blade) return;
  const { player } = game;
  game.blade = {
    ...chestOf(player),
    speedX: Math.cos(player.angle) * BLADE.throwSpeed,
    speedY: Math.sin(player.angle) * BLADE.throwSpeed,
    speedZ: player.pitch * BLADE.throwSpeed,
    age: 0,
    returning: false,
    hitTimes: {},
  };
  game.events.push({ type: "bladeThrown" });
}

export function updateThrownBlade(game: Game, seconds: number) {
  const { blade } = game;
  if (!blade) return;
  blade.age += seconds;

  if (blade.returning) {
    const wasCaught = moveBladeBack(game, seconds);
    if (wasCaught) return;
  } else {
    moveBladeOut(game, seconds);
  }
  hitRobotsWithThrownBlade(game);
}

function moveBladeOut(game: Game, seconds: number) {
  const { level } = game;
  const blade = game.blade!;
  const angle = Math.atan2(blade.speedY, blade.speedX);
  const speed = Math.hypot(blade.speedX, blade.speedY);
  const wall = castRay(level, blade, angle, blade.speedZ / speed, speed * seconds + 0.12);
  const isBlocked = wall.surface !== "nothing";

  if (isBlocked) {
    if (tileAt(level, wall.tileX, wall.tileY) === "D") {
      breakDoor(game, wall.tileX, wall.tileY);
    } else {
      game.events.push({ type: "clang", x: blade.x, y: blade.y, z: blade.z });
      makeNoise(game, blade, LOUDNESS.bladeOnWall);
    }
  } else {
    const nextY = blade.y + blade.speedY * seconds;
    blade.y = nextY + shiftOnTheWay(level.seam, blade.x, blade.y, nextY);
    blade.x += blade.speedX * seconds;
    blade.z += blade.speedZ * seconds;
  }
  if (isBlocked || blade.age > BLADE.throwTime) blade.returning = true;
}

/* When the player has gone up or down the stairs in the meantime. */
function comeToPlayersStorey({ level }: Game, blade: Point3, hand: Point3) {
  if (!level.seam) return;
  const { pitch } = level.seam;
  if (Math.abs(hand.y - blade.y) > pitch / 2) blade.y += Math.sign(hand.y - blade.y) * pitch;
}

/* Flies straight to the player's hand, through anything in between. True once it's caught. */
function moveBladeBack(game: Game, seconds: number): boolean {
  const { player } = game;
  const blade = game.blade!;
  const hand = chestOf(player);
  comeToPlayersStorey(game, blade, hand);
  const distance = Math.hypot(hand.x - blade.x, hand.y - blade.y, hand.z - blade.z);
  if (distance < 0.5) {
    game.blade = null;
    game.events.push({ type: "bladeCaught" });
    return true;
  }
  const speed = player.upgrades.includes("rebound") ? BLADE.returnSpeed * 1.6 : BLADE.returnSpeed;
  const share = Math.min(distance, speed * seconds) / distance;
  blade.x += (hand.x - blade.x) * share;
  blade.y += (hand.y - blade.y) * share;
  blade.z += (hand.z - blade.z) * share;
  return false;
}

function hitRobotsWithThrownBlade(game: Game) {
  const blade = game.blade!;
  const hasRebound = game.player.upgrades.includes("rebound");
  const damage = hasRebound ? BLADE.throwDamage * 2 : BLADE.throwDamage;
  breakCamerasNear(game, blade, CAMERA.radius + 0.3, "thrown");

  for (const robot of [...game.robots]) {
    if (robot.health <= 0) continue;
    const { radius } = ROBOTS[robot.kind];
    if (distanceBetween(blade, robot) > radius + 0.35) continue;
    if (Math.abs(robotCentre(robot).z - blade.z) > heightOf(robot) / 2 + 0.35) continue;
    const lastHit = blade.hitTimes[robot.id] ?? -Infinity;
    if (blade.age - lastHit < BLADE.rehitTime) continue;
    blade.hitTimes[robot.id] = blade.age;
    damageRobot(game, robot, damage, "thrown", blade, 2);
  }
}

/* ---------- guns ---------- */

/* Both return true if they hit something. */
function fireStapler(game: Game): boolean {
  const isDoubled = game.player.upgrades.includes("staples");
  const damage = isDoubled ? STAPLER.damage * 2 : STAPLER.damage;
  return fireBullet(game, STAPLER.spread, damage, "staple", STAPLER.push);
}

function fireShredder(game: Game): boolean {
  let hits = 0;
  for (let pellet = 0; pellet < SHREDDER.pellets; pellet++) {
    const isHit = fireBullet(game, SHREDDER.spread, SHREDDER.damage, "shred", SHREDDER.push);
    if (isHit) hits++;
  }
  return hits > 0;
}

function firePing(game: Game) {
  const { player } = game;
  game.shots.push({
    id: game.nextId++,
    kind: "ping",
    ...eyesOf(player),
    speedX: Math.cos(player.angle) * PING.speed,
    speedY: Math.sin(player.angle) * PING.speed,
    speedZ: player.pitch * PING.speed,
    damage: PING.damage,
    radius: PING.radius,
    fromPlayer: true,
    timeLeft: 4,
    bouncesLeft: PING.bounces,
  });
}

/* Hits the first robot or camera on a straight line, or the wall behind it. */
function fireBullet(
  game: Game,
  spread: number,
  damage: number,
  method: HitMethod,
  push: number,
): boolean {
  const { player, level } = game;
  const angle = player.angle + (game.random() - 0.5) * spread;
  const slope = player.pitch + (game.random() - 0.5) * spread;
  const wall = castRay(level, eyesOf(player), angle, slope);

  const camera = findCameraOnLine(game, angle, slope, wall.distance);
  if (camera) {
    breakCamera(game, camera);
    return true;
  }
  const target = findRobotOnLine(game, angle, slope, wall.distance);
  if (target) {
    damageRobot(game, target, damage, method, player, push);
    return true;
  }

  const hit = pointAhead(game, wall.distance - 0.05, angle, slope);
  game.events.push({ type: "wallHit", ...hit });
  const breaksThrough = game.random() < 0.35;
  if (breaksThrough) breakDoor(game, wall.tileX, wall.tileY);
  return false;
}

function sudoDamageFor(robot: Robot): number {
  if (robot.kind === "off") return OFF.sudoDamage;
  return robot.kind === "nexus" ? SUDO.nexusDamage : SUDO.damage;
}

export function useSudo(game: Game) {
  const { player } = game;
  player.sudoReady = false;
  game.events.push({ type: "sudo" });
  game.shots = game.shots.filter((shot) => shot.fromPlayer);

  for (const robot of [...game.robots]) {
    const place = placeSeenFrom(game.level.seam, player, robot);
    const isInRange = distanceBetween(player, place) < SUDO.range;
    if (robot.health <= 0 || !isInRange) continue;
    if (!hasLineOfSight(game.level, eyesOf(player), robotCentre(robot))) continue;
    const damage = sudoDamageFor(robot);
    damageRobot(game, robot, damage, "sudo", player);
  }
  makeNoise(game, player, LOUDNESS.sudo);
}

/* ---------- shots in the air ---------- */

export function updateShots(game: Game, seconds: number) {
  for (const shot of game.shots) {
    shot.timeLeft -= seconds;
    const distance = Math.hypot(shot.speedX, shot.speedY) * seconds;
    const steps = Math.max(1, Math.ceil(distance / 0.15));
    for (let step = 0; step < steps && shot.timeLeft > 0; step++) {
      moveShot(game, shot, seconds / steps);
    }
  }
  game.shots = game.shots.filter((shot) => shot.timeLeft > 0);
}

function isInsideWall(game: Game, { x, y, z }: Point3): boolean {
  const { level } = game;
  if (isSolid(level, x, y)) return true;
  return z < floorAt(level, x, y) || z > ceilingAt(level, x, y);
}

function moveShot(game: Game, shot: Shot, seconds: number) {
  if (shot.gravity) shot.speedZ -= shot.gravity * seconds;
  const nextY = shot.y + shot.speedY * seconds;
  const next = {
    x: shot.x + shot.speedX * seconds,
    y: nextY + shiftOnTheWay(game.level.seam, shot.x, shot.y, nextY),
    z: shot.z + shot.speedZ * seconds,
  };
  if (isInsideWall(game, next)) {
    hitWallWithShot(game, shot, next);
    return;
  }
  Object.assign(shot, next);
  if (shot.fromPlayer) hitRobotWithShot(game, shot);
  else hitPlayerWithShot(game, shot);
}

function hitWallWithShot(game: Game, shot: Shot, next: Point3) {
  if (shot.blast) {
    explodeShot(game, shot);
    return;
  }
  if (shot.fromPlayer) breakDoor(game, Math.floor(next.x), Math.floor(next.y));
  if (shot.bouncesLeft <= 0) {
    game.events.push({ type: "wallHit", x: shot.x, y: shot.y, z: shot.z });
    shot.timeLeft = 0;
    return;
  }
  const hitsX = isInsideWall(game, { x: next.x, y: shot.y, z: shot.z });
  const hitsY = isInsideWall(game, { x: shot.x, y: next.y, z: shot.z });
  const hitsZ = isInsideWall(game, { x: shot.x, y: shot.y, z: next.z });
  const hitsCorner = !hitsX && !hitsY && !hitsZ;
  if (hitsX || hitsCorner) shot.speedX *= -1;
  if (hitsY || hitsCorner) shot.speedY *= -1;
  if (hitsZ) shot.speedZ *= -1;
  shot.bouncesLeft--;
  shot.damage *= PING.bounceMultiplier;
  game.events.push({ type: "clang", x: shot.x, y: shot.y, z: shot.z });
}

/* A can that was sent back doesn't hurt the player any more. */
function explodeShot(game: Game, shot: Shot) {
  shot.timeLeft = 0;
  const { x, y, z, blast, damage, fromPlayer, kind } = shot;
  explode(game, { x, y, z }, blast!, damage, !fromPlayer, SHOT_OWNER[kind]);
}

function hitRobotWithShot(game: Game, shot: Shot) {
  breakCamerasNear(game, shot, CAMERA.radius + shot.radius, "ping");
  const target = game.robots.find((robot) => {
    const { radius } = ROBOTS[robot.kind];
    const isSameHeight = Math.abs(robotCentre(robot).z - shot.z) < heightOf(robot) / 2 + 0.2;
    const isClose = distanceBetween(robot, shot) < radius + shot.radius;
    return robot.health > 0 && isClose && isSameHeight;
  });
  if (!target) return;
  if (shot.blast) {
    explodeShot(game, shot);
    return;
  }
  const method = shot.kind === "ping" ? "ping" : "reflect";
  damageRobot(game, target, shot.damage, method, comingFrom(shot), 3);
  shot.timeLeft = 0;
}

function hitPlayerWithShot(game: Game, shot: Shot) {
  const { player } = game;
  const isDashing = player.dashTime > 0;
  const { radius, height } = bodyOf(player);
  const isBeside = distanceBetween(player, shot) > radius + shot.radius;
  const isAboveOrBelow = shot.z < player.z || shot.z > player.z + height + shot.radius;
  if (isDashing || isBeside || isAboveOrBelow) return;
  if (shot.blast) {
    explodeShot(game, shot);
    return;
  }
  damagePlayer(game, shot.damage, comingFrom(shot), SHOT_OWNER[shot.kind]);
  shot.timeLeft = 0;
}

function comingFrom(shot: Shot): Point {
  return { x: shot.x - shot.speedX, y: shot.y - shot.speedY };
}
