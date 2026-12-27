/* What comes out of the guns. When that happens is up to handling.ts. */

import { findCameraOnLine, findRobotOnLine, pointAhead } from "./aiming";
import { makeNoise } from "./awareness";
import { HITS_BEFORE_PRAISE, LOUDNESS, MISSES_BEFORE_MOCKING, PING } from "./config";
import { breakDoor, damageRobot, pushPlayer } from "./damage";
import { castRay } from "./geometry";
import { GUNS, type GunId } from "./handlingConfig";
import { eyesOf } from "./player";
import { breakCamera } from "./securityCameras";
import { seesFlash } from "./root";
import type { Game, HitMethod } from "./types";

/* From wide to narrow, in radians: the longer it's held still, the closer together. */
export function spreadOf({ player }: Pick<Game, "player">, gun: GunId): number {
  const [wide, narrow] = GUNS[gun].spread;
  return wide + (narrow - wide) * player.hands.steady;
}

export function fire(game: Game, gun: GunId) {
  const { player } = game;
  game.events.push({ type: "shoot", weapon: gun });
  makeNoise(game, player, gun === "stapler" ? LOUDNESS.stapler : LOUDNESS.bigGun);
  seesFlash(game);
  pushPlayer(game, player.angle + Math.PI, GUNS[gun].pushesBack);
  if (gun === "stapler") rememberAim(game, fireStapler(game));
  if (gun === "shredder") rememberAim(game, fireShredder(game));
  if (gun === "ping") firePing(game);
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

/* ---------- one by one ---------- */

/* Both return true if they hit something. */
function fireStapler(game: Game): boolean {
  const { damage, push } = GUNS.stapler;
  const isDoubled = game.player.upgrades.includes("staples");
  return fireBullet(game, spreadOf(game, "stapler"), isDoubled ? damage * 2 : damage, "staple", push);
}

const PELLETS = 9;

function fireShredder(game: Game): boolean {
  const { damage, push } = GUNS.shredder;
  let hits = 0;
  for (let pellet = 0; pellet < PELLETS; pellet++) {
    if (fireBullet(game, spreadOf(game, "shredder"), damage / PELLETS, "shred", push / PELLETS)) hits++;
  }
  return hits > 0;
}

function firePing(game: Game) {
  const { player } = game;
  const spread = spreadOf(game, "ping");
  const angle = player.angle + (game.random() - 0.5) * spread;
  game.shots.push({
    id: game.nextId++,
    kind: "ping",
    ...eyesOf(player),
    speedX: Math.cos(angle) * PING.speed,
    speedY: Math.sin(angle) * PING.speed,
    speedZ: player.pitch * PING.speed,
    damage: GUNS.ping.damage,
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
