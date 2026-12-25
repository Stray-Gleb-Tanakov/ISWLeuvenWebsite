/* A long bridge that collapses, and the fall after it.

   During the fall the player stays where they are and the shaft moves up past them. That way walking,
   shooting and hooking work the same as anywhere else. fallen counts how far the walls have moved. */

import { VOID } from "./config";
import { damagePlayer, pushPlayer } from "./damage";
import { distanceBetween } from "./geometry";
import { createLevel, setTile, tileIndex, type Level } from "./level";
import { createRobot } from "./spawn";
import type { Debris, Game, Input, Player, Point, RobotKind } from "./types";
import { SHAFT } from "./specialConfig";

const LENGTH = 70;
const WIDTH = 13;
const MIDDLE = (WIDTH - 1) / 2;
const PLATFORM_LENGTH = 6;

function createShaftLevel(): Level {
  const level = createLevel(LENGTH, WIDTH);
  level.ceilings.fill(SHAFT.ceiling);
  level.light.fill(0.02);
  for (let y = 1; y < WIDTH - 1; y++) {
    for (let x = 1; x < LENGTH - 1; x++) {
      setTile(level, x, y, ".");
      const isPlatform = x < PLATFORM_LENGTH || x >= LENGTH - PLATFORM_LENGTH;
      const isBridge = Math.abs(y - MIDDLE) <= 1;
      if (isBridge && !isPlatform) level.surfaces[tileIndex(level, x, y)] = "bridge";
      if (!isBridge && !isPlatform) makeVoid(level, x, y);
    }
  }
  return level;
}

function makeVoid(level: Level, x: number, y: number) {
  const index = tileIndex(level, x, y);
  level.surfaces[index] = "void";
  level.floors[index] = VOID.floor;
}

export function setUpShaft(game: Game) {
  game.level = createShaftLevel();
  /* The lift is really there. It even has power. */
  game.exit = { x: LENGTH - 3, y: MIDDLE };
  game.liftPowered = true;
  game.shaft = {
    phase: "bridge",
    time: 0,
    fallen: 0,
    speed: 0,
    brokenAt: null,
    killsBefore: game.kills,
    left: 1,
    right: LENGTH - 1,
    nextRobotAt: 0,
    nextDebrisAt: 0,
    debris: [],
  };
  Object.assign(game.player, { x: 2.5, y: MIDDLE + 0.5, angle: 0 });
}

/* True while the player floats and the walls move. */
export function isFreeFalling({ shaft }: Game): boolean {
  return shaft !== null && shaft.phase !== "bridge";
}

/* Returns true when the player has landed. */
export function updateShaft(game: Game, seconds: number): boolean {
  const shaft = game.shaft!;
  shaft.time += seconds;
  switch (shaft.phase) {
    case "bridge":
      updateBridge(game);
      return false;
    case "falling":
      updateFall(game, seconds);
      return false;
    case "landing":
      return updateLanding(game, seconds);
  }
}

/* ---------- the bridge ---------- */

function updateBridge(game: Game) {
  const shaft = game.shaft!;
  const { player } = game;
  if (shaft.brokenAt === null) {
    dropLoosePlates(game);
    if (player.x > SHAFT.breaksAt) breakBridge(game);
  } else {
    collapse(game, shaft.brokenAt);
  }
  if (player.z < SHAFT.fallsBelow) startFall(game);
}

/* Behind the player, one by one. That's the warning. */
function dropLoosePlates(game: Game) {
  const { player, level, shaft } = game;
  const plate = Math.floor(player.x) - 4;
  if (player.x < SHAFT.creaksAt || shaft!.time < 0.35 || plate < PLATFORM_LENGTH) return;
  shaft!.time = 0;
  const y = MIDDLE - 1 + Math.floor(game.random() * 3);
  if (level.surfaces[tileIndex(level, plate, y)] !== "bridge") return;
  makeVoid(level, plate, y);
  game.events.push({ type: "plateFalls", x: plate + 0.5, y: y + 0.5 });
}

function breakBridge(game: Game) {
  const shaft = game.shaft!;
  shaft.brokenAt = game.player.x;
  shaft.time = 0;
  game.player.hook = null;
  game.liftPowered = false;
  game.events.push({ type: "bridgeBreaks" });
}

/* From under the player's feet to both ends, after a moment to say "oh". */
function collapse(game: Game, brokenAt: number) {
  const { level } = game;
  const reach = (game.shaft!.time - SHAFT.breakDelay) * SHAFT.collapseSpeed;
  if (reach < 0) return;
  for (let x = 1; x < LENGTH - 1; x++) {
    if (Math.abs(x + 0.5 - brokenAt) > reach) continue;
    for (let y = 1; y < WIDTH - 1; y++) makeVoid(level, x, y);
  }
}

/* ---------- the fall ---------- */

function startFall(game: Game) {
  const { player, level } = game;
  const shaft = game.shaft!;
  Object.assign(shaft, { phase: "falling", time: 0, speed: -player.speedZ, nextRobotAt: 2.5 });
  shaft.nextDebrisAt = 4;
  level.ceilings.fill(SHAFT.noCeiling);
  /* In the dark nobody notices that the shaft is much shorter than the bridge was. */
  const middle = Math.max(SHAFT.halfLength + 1, Math.min(LENGTH - SHAFT.halfLength - 2, player.x));
  shaft.left = Math.floor(middle) - SHAFT.halfLength;
  shaft.right = Math.floor(middle) + SHAFT.halfLength + 1;
  for (let x = 1; x < LENGTH - 1; x++) {
    const isOpen = x >= shaft.left && x < shaft.right;
    for (let y = 1; y < WIDTH - 1; y++) {
      if (isOpen) makeVoid(level, x, y);
      else setTile(level, x, y, "#");
    }
  }
  Object.assign(player, { speedZ: 0, isOnGround: false, hook: null });
  player.ammo.staples = Math.max(player.ammo.staples, SHAFT.staples);
  game.isFalling = false;
  game.events.push({ type: "fallStarts" });
}

function updateFall(game: Game, seconds: number) {
  const shaft = game.shaft!;
  shaft.speed += (SHAFT.speed - shaft.speed) * Math.min(1, seconds * 1.2);
  shaft.fallen += shaft.speed * seconds;
  /* There is something bright at the bottom. */
  game.level.light.fill(SHAFT.light + (shaft.time / SHAFT.duration) * SHAFT.extraLight);
  rewardKills(game);
  updateDebris(game, seconds);
  if (shaft.time > shaft.nextRobotAt) throwOutRobot(game);
  if (shaft.time > shaft.nextDebrisAt) dropDebris(game);
  if (shaft.time < SHAFT.duration) return;
  shaft.phase = "landing";
  shaft.time = 0;
  game.events.push({ type: "groundInSight" });
}

/* There is nothing to pick up down here, so breaking things has to be enough. */
function rewardKills(game: Game) {
  const shaft = game.shaft!;
  const kills = game.kills - shaft.killsBefore;
  shaft.killsBefore = game.kills;
  const { player } = game;
  player.health = Math.max(
    player.health,
    Math.min(player.maxHealth, player.health + kills * SHAFT.healPerKill),
  );
  player.ammo.staples += kills * SHAFT.staplesPerKill;
}

/* Which robots fall out of the walls, from the start of the fall to the end. */
const FALLING_ROBOTS: RobotKind[] = [
  "sweeper",
  "drone",
  "sweeper",
  "courier",
  "drone",
  "crawler",
  "walker",
  "drone",
  "sweeper",
  "walker",
];

function throwOutRobot(game: Game) {
  const { player, random } = game;
  const shaft = game.shaft!;
  const share = shaft.time / SHAFT.duration;
  shaft.nextRobotAt = shaft.time + SHAFT.robotPause * (1.2 - share * 0.6);
  if (game.robots.length >= SHAFT.maxRobots) return;

  const progress = Math.floor(share * FALLING_ROBOTS.length + random() * 3);
  const kind = FALLING_ROBOTS[progress % FALLING_ROBOTS.length];
  const side = random() < 0.5 ? 1 : -1;
  const position = {
    x: clamp(player.x + (random() * 8 - 4), shaft.left, shaft.right),
    y: side > 0 ? 1.6 : WIDTH - 1.6,
  };
  const robot = createRobot(game, kind, position, "hunting");
  robot.z = player.z + random() * 3 - 1.5;
  robot.pushY = side * 11;
  robot.stunTime = 0.5;
  game.robots.push(robot);
  game.events.push({ type: "wallBursts", x: position.x, y: position.y, z: robot.z + 0.4 });
}

/* Not inside the walls. */
function clamp(position: number, from: number, to: number): number {
  return Math.max(from + 0.6, Math.min(to - 0.6, position));
}

/* ---------- things that fall too ---------- */

const DEBRIS_KINDS: Debris["kind"][] = ["chair", "locker", "terminal", "phone", "chair", "laptop"];

/* It falls slower than the player, so it comes up from below. */
function dropDebris(game: Game) {
  const { player, random } = game;
  const shaft = game.shaft!;
  shaft.nextDebrisAt = shaft.time + SHAFT.debrisPause * (0.5 + random());
  const isAimed = random() < SHAFT.aimedDebris;
  const spread = isAimed ? 0.4 : 7;
  shaft.debris.push({
    kind: DEBRIS_KINDS[Math.floor(random() * DEBRIS_KINDS.length)],
    x: clamp(player.x + (random() - 0.5) * spread, shaft.left, shaft.right),
    y: clamp(player.y + (random() - 0.5) * spread, 1, WIDTH - 1),
    z: player.z - SHAFT.debrisStart,
    speedZ: 6 + random() * 5,
    hasHit: false,
  });
}

function updateDebris(game: Game, seconds: number) {
  const shaft = game.shaft!;
  const { player } = game;
  for (const debris of shaft.debris) {
    const wasBelow = debris.z < player.z;
    debris.z += debris.speedZ * seconds;
    if (wasBelow && debris.z >= player.z) {
      game.events.push({ type: "debrisPasses", x: debris.x, y: debris.y });
    }
    const isAtHeight = Math.abs(debris.z + 0.3 - player.z) < 0.55;
    if (debris.hasHit || !isAtHeight || distanceBetween(debris, player) > 0.55) continue;
    debris.hasHit = true;
    damagePlayer(game, SHAFT.debrisDamage, debris, "office furniture, at speed");
    pushPlayer(game, player.angle + Math.PI, 5);
  }
  shaft.debris = shaft.debris.filter((debris) => debris.z < player.z + 12);
}

/* ---------- landing ---------- */

/* The ground comes up. Whatever is still falling along doesn't have a soft place to land. */
function updateLanding(game: Game, seconds: number): boolean {
  const shaft = game.shaft!;
  const { level, player } = game;
  shaft.fallen += shaft.speed * seconds;
  updateDebris(game, seconds);
  const depth = SHAFT.landingDepth - shaft.speed * shaft.time;
  level.floors.fill(player.z - Math.max(0, depth));
  level.surfaces.fill("snow");
  if (depth > 0) return false;
  game.shots = [];
  game.events.push({ type: "landsInSnow" });
  return true;
}

/* ---------- moving while falling ---------- */

/* Up and down a bit, and back to the middle by itself. */
export function floatInShaft(player: Player, input: Input, seconds: number) {
  const direction = Number(input.jump) - Number(input.crouch);
  const goal = direction * SHAFT.floatRange;
  const speed = direction === 0 ? SHAFT.floatSpeed * 0.4 : SHAFT.floatSpeed;
  const change = Math.max(-speed * seconds, Math.min(speed * seconds, goal - player.z));
  player.z += change;
  player.speedZ = 0;
  player.isOnGround = false;
  player.airTime = Infinity;
}

/* Robots keep up with the player, each at its own height. */
export function matchHeight(game: Game, robot: { id: number; z: number }, seconds: number) {
  const offset = ((robot.id % 5) - 2) * 0.3;
  const maxChange = SHAFT.robotFloatSpeed * seconds;
  const change = game.player.z + offset - robot.z;
  robot.z += Math.max(-maxChange, Math.min(maxChange, change));
}

export function placeBesideFaller(game: Game, point: Point & { z: number }, seconds: number) {
  const { player, time } = game;
  const share = Math.min(1, seconds * 3);
  point.x += (player.x + Math.cos(time * 0.8) * 1.5 - point.x) * share;
  point.y += (player.y + Math.sin(time * 0.8) * 1.5 - point.y) * share;
  point.z += (player.z + Math.sin(time * 2.1) * 0.5 - point.z) * share;
}
