/* LEGALLY DISTINCT.exe: a first-person dungeon crawl in real time. Sneak or fight
   through a floor, find the fuses, power the lift and go down.

   createGame() starts a run and updateGame() moves it on. Nothing here draws or makes a sound:
   everything that happens is added to game.events for the screen to show. */

import {
  ARENA_SUPPLY_POINTS,
  FLOOR_COUNT,
  NEXUS,
  ROBOTS,
  TURN,
  UPGRADES,
} from "./config";
import { enterFloor } from "./floors";
import {
  angleDifference,
  castRay,
  countStepsTo,
  createRandom,
  distanceBetween,
} from "./geometry";
import { floorAt, isSolid, updateLifts } from "./level";
import { createArena } from "./levelGenerator";
import { tellNexusToSit } from "./nexus";
import { spawnNightShift } from "./nightShift";
import {
  createPlayer,
  eyesOf,
  lockerInReach,
  movePlayer,
  openLocker,
  pickUpNearbyItems,
} from "./player";
import { separateRobots, updateRobot } from "./robots";
import { updateCameras } from "./securityCameras";
import { dropItem, isArena } from "./spawn";
import { isRoomLit, isTorchWorking, toggleTorch, updateBattery } from "./torch";
import { updateVents } from "./vents";
import { updatePatrols } from "./waves";
import type { ChanMood, Game, HeldButtons, Input, ItemKind, Robot, UpgradeId } from "./types";
import { throwBlade, updateShots, updateThrownBlade, useSudo, useWeapon } from "./weapons";

const NO_BUTTONS: HeldButtons = {
  attack: false,
  throwBlade: false,
  dash: false,
  jump: false,
  torch: false,
  sudo: false,
  sit: false,
  use: false,
};
export const NO_INPUT: Input = {
  ...NO_BUTTONS,
  forward: 0,
  sideways: 0,
  turn: 0,
  look: 0,
  crouch: false,
};

const LIFT_REACH = 0.6;
const LIFT_HEAL = 20;
const FLOOR_SCORE = 500;
const ROUTE_UPDATE_INTERVAL = 0.2;
const SUPPLY_INTERVAL = 9;
const MAX_ARENA_SUPPLIES = 6;
const ARENA_SUPPLIES: ItemKind[] = ["heal", "staples", "toner", "heal", "pings"];

export function createGame(seed: number, floor = 0, chanMood: ChanMood = "curious"): Game {
  const game: Game = {
    seed,
    random: createRandom(seed),
    status: "playing",
    time: 0,
    floor,
    level: createArena(),
    player: createPlayer(),
    robots: [],
    shots: [],
    blade: null,
    items: [],
    wrecks: [],
    lockers: [],
    cameras: [],
    vents: [],
    events: [],
    heldButtons: { ...NO_BUTTONS },
    exit: { x: 0, y: 0 },
    fusesFound: 0,
    fusesNeeded: 0,
    liftPowered: false,
    upgradeChoices: [],
    stepsToPlayer: new Int16Array(0),
    stepsUpdatedAt: 0,
    seenTiles: new Set(),
    nightShiftArrivesAt: Infinity,
    nextAmbushAt: Infinity,
    nextPatrolAt: Infinity,
    nextSupplyAt: 0,
    chanMood,
    chanActsAt: 25,
    torchDeadUntil: 0,
    nextId: 1,
    score: 0,
    kills: 0,
    silentKills: 0,
    damageTaken: 0,
    shotsFired: 0,
    shotsHit: 0,
    missStreak: 0,
    hitStreak: 0,
    killer: null,
    sparedNexus: false,
  };
  enterFloor(game, floor);
  return game;
}

export function updateGame(game: Game, input: Input, seconds: number) {
  if (game.status !== "playing") return;
  game.time += seconds;

  moveLifts(game, seconds);
  movePlayer(game, input, seconds);
  handleButtons(game, input, seconds);
  game.heldButtons = {
    attack: input.attack,
    throwBlade: input.throwBlade,
    dash: input.dash,
    jump: input.jump,
    torch: input.torch,
    sudo: input.sudo,
    sit: input.sit,
    use: input.use,
  };
  if (!isStillPlaying(game)) return;

  updateThrownBlade(game, seconds);
  updateRoutes(game);
  if (game.time > game.nightShiftArrivesAt) spawnNightShift(game);

  for (const robot of [...game.robots]) {
    if (robot.health > 0) updateRobot(game, robot, seconds);
  }
  game.robots = game.robots.filter((robot) => robot.health > 0);
  separateRobots(game);
  updateCameras(game, seconds);
  updateVents(game, seconds);
  updatePatrols(game);
  updateBattery(game, seconds);
  updateShots(game, seconds);
  if (!isStillPlaying(game)) return;

  pickUpNearbyItems(game);
  if (isArena(game)) dropArenaSupplies(game);
  letChanInterfere(game);
  if (game.liftPowered && isAtLift(game)) takeLift(game);
}

/* A separate function, because the status can change halfway through updateGame(). */
function isStillPlaying(game: Game): boolean {
  return game.status === "playing";
}

/* ---------- buttons ---------- */

function handleButtons(game: Game, input: Input, seconds: number) {
  const { player, heldButtons } = game;
  const pressed = (button: keyof HeldButtons) => input[button] && !heldButtons[button];

  player.weaponCooldown -= seconds;
  player.comboTime -= seconds;
  player.sitCooldown -= seconds;

  if (pressed("torch")) toggleTorch(game);
  if (input.weapon && input.weapon !== player.weapon && player.weapons.includes(input.weapon)) {
    player.weapon = input.weapon;
    player.weaponCooldown = Math.max(player.weaponCooldown, 0.15);
  }

  const nexus = game.robots.find((robot) => robot.kind === "nexus");
  if (nexus && canDecideAboutNexus(game, nexus)) {
    if (pressed("use")) winGame(game, true);
    else if (pressed("attack")) winGame(game, false);
    return;
  }

  if (input.attack && player.weaponCooldown <= 0) useWeapon(game);
  if (pressed("throwBlade")) throwBlade(game);
  if (pressed("sudo") && player.sudoReady) useSudo(game);
  if (pressed("sit") && nexus && canSit(game, nexus)) tellNexusToSit(game, nexus);
  if (pressed("use")) {
    const locker = lockerInReach(game);
    if (locker) openLocker(game, locker);
  }
}

function canSit(game: Game, nexus: Robot): boolean {
  const isBusy = nexus.action === "charge" || nexus.action === "down";
  return !isBusy && game.player.sitCooldown <= 0;
}

/* NEXUS is down and the player is next to him: pat him or finish him. */
export function canDecideAboutNexus(game: Game, nexus: Robot): boolean {
  const isClose = distanceBetween(nexus, game.player) < NEXUS.mercyRange;
  return nexus.action === "down" && isClose;
}

function winGame(game: Game, spared: boolean) {
  game.status = "won";
  game.sparedNexus = spared;
  game.score += ROBOTS.nexus.score;
  if (spared) game.score += NEXUS.spareBonus;
  else game.kills++;
  game.events.push({ type: "won", spared });
}

/* ---------- the lift ---------- */

function isAtLift(game: Game): boolean {
  const lift = { x: game.exit.x + 0.5, y: game.exit.y + 0.5 };
  const heightDifference = Math.abs(floorAt(game.level, lift.x, lift.y) - game.player.z);
  return distanceBetween(game.player, lift) < LIFT_REACH && heightDifference < 0.6;
}

function takeLift(game: Game) {
  game.score += FLOOR_SCORE;
  game.status = "choosingUpgrade";
  const available = (Object.keys(UPGRADES) as UpgradeId[]).filter(
    (upgrade) => !game.player.upgrades.includes(upgrade),
  );
  game.upgradeChoices = [];
  while (game.upgradeChoices.length < 3 && available.length > 0) {
    const index = Math.floor(game.random() * available.length);
    game.upgradeChoices.push(...available.splice(index, 1));
  }
}

export function chooseUpgrade(game: Game, upgrade: UpgradeId) {
  const isOffered = game.upgradeChoices.includes(upgrade);
  if (game.status !== "choosingUpgrade" || !isOffered) return;

  const { player } = game;
  player.upgrades = [...player.upgrades, upgrade];
  if (upgrade === "coffee") {
    player.maxHealth += 40;
    player.health += 40;
  }
  player.health = Math.min(player.maxHealth, player.health + LIFT_HEAL);
  enterFloor(game, Math.min(game.floor + 1, FLOOR_COUNT));
}

/* ---------- things that happen by themselves ---------- */

function moveLifts(game: Game, seconds: number) {
  const { level, player, robots } = game;
  const isStanding = (rider: { x: number; y: number; z: number }) =>
    rider.z <= floorAt(level, rider.x, rider.y) + 0.1;
  const riders = [player, ...robots].filter(isStanding);
  for (const lift of updateLifts(level, riders, seconds)) {
    game.events.push({ type: "liftMoves", ...lift.tiles[0] });
  }
}

function updateRoutes(game: Game) {
  if (game.time - game.stepsUpdatedAt < ROUTE_UPDATE_INTERVAL) return;
  game.stepsToPlayer = countStepsTo(game.level, game.player);
  game.stepsUpdatedAt = game.time;
  rememberSeenTiles(game);
}

/* Fills in the map, but only as far as the player's light reaches. */
function rememberSeenTiles(game: Game) {
  const { player, level, seenTiles } = game;
  const rays = 48;
  const isInLitRoom = isRoomLit(game, player);
  for (let index = 0; index < rays; index++) {
    const angle = (index / rays) * TURN;
    const isInBeam = isTorchWorking(game) && angleDifference(angle, player.angle) < 0.5;
    const wall = castRay(level, eyesOf(player), angle, 0, isInBeam || isInLitRoom ? 11 : 4);
    seenTiles.add(wall.tileY * 1000 + wall.tileX);
    for (let distance = 0; distance < wall.distance; distance += 0.6) {
      const tileX = Math.floor(player.x + Math.cos(angle) * distance);
      const tileY = Math.floor(player.y + Math.sin(angle) * distance);
      seenTiles.add(tileY * 1000 + tileX);
    }
  }
}

function dropArenaSupplies(game: Game) {
  const nexusIsDown = game.robots.some((robot) => robot.action === "down");
  if (nexusIsDown || game.time < game.nextSupplyAt) return;
  game.nextSupplyAt = game.time + SUPPLY_INTERVAL;
  if (game.items.length >= MAX_ARENA_SUPPLIES) return;
  const point = ARENA_SUPPLY_POINTS[Math.floor(game.random() * ARENA_SUPPLY_POINTS.length)];
  const kind = ARENA_SUPPLIES[Math.floor(game.random() * ARENA_SUPPLIES.length)];
  dropItem(game, kind, point);
}

/* If ISW-Chan likes the player she drops health when they're nearly dead. If she doesn't, she
   switches their torch off for a while when a robot is close. */
function letChanInterfere(game: Game) {
  const { player } = game;
  if (game.torchDeadUntil > 0 && game.time > game.torchDeadUntil) {
    game.torchDeadUntil = 0;
    game.events.push({ type: "torchReturns" });
  }
  if (game.time < game.chanActsAt) return;

  if (game.chanMood === "attached" && player.health < 35) {
    const inFront = {
      x: player.x + Math.cos(player.angle) * 0.9,
      y: player.y + Math.sin(player.angle) * 0.9,
    };
    const isBlocked = isSolid(game.level, inFront.x, inFront.y);
    dropItem(game, "heal", isBlocked ? player : inFront);
    game.chanActsAt = game.time + 60;
    game.events.push({ type: "chanHelps" });
  }

  const robotIsClose = game.robots.some(
    (robot) => robot.awareness === "hunting" && distanceBetween(robot, player) < 8,
  );
  if (game.chanMood === "cold" && player.torchOn && robotIsClose) {
    game.torchDeadUntil = game.time + 7;
    game.chanActsAt = game.time + 60;
    game.events.push({ type: "torchDies" });
  }
}
