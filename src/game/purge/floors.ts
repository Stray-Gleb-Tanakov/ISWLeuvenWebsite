/* Setting up a floor: where the fuses, lockers, items, cameras and robots go. */

import {
  ARENA_NEXUS_START,
  ARENA_PLAYER_START,
  CAMERA,
  FLOORS,
  LOCKED_ROOM_ITEMS,
  LOOSE_ITEMS,
  MICE_PER_PACK,
  NEXUS_FLOOR,
  NIGHT_SHIFT,
  PLAYER,
  VENTS,
  WAVES,
} from "./config";
import { countStepsFrom, countStepsTo, distanceBetween, hasLineOfSight, wallBeside } from "./geometry";
import { ceilingAt, floorAt, isSolid, surfaceAt, tileAt } from "./level";
import { createArena, generateLevel, type GeneratedLevel } from "./levelGenerator";
import { eyesOf, maxDashes } from "./player";
import { angleOfLongestView } from "./securityCameras";
import { createRobot, dropItem } from "./spawn";
import { createVent } from "./vents";
import type { Game, ItemKind, LockerContent, Point, RobotKind } from "./types";

const MAX_LEVEL_ATTEMPTS = 60;
const ROOM_SIZE = 15;
/* Better loot, for places that take some climbing. */
const TREASURES: ItemKind[] = ["plate", "heal", "toner", "pings"];

interface Spot extends Point {
  /* Steps to the player's start. */
  steps: number;
}

export function enterFloor(game: Game, floor: number) {
  game.floor = floor;
  game.status = "playing";
  game.robots = [];
  game.shots = [];
  game.items = [];
  game.wrecks = [];
  game.lockers = [];
  game.cameras = [];
  game.vents = [];
  game.blade = null;
  game.fusesFound = 0;
  game.fusesNeeded = 0;
  game.liftPowered = false;
  game.upgradeChoices = [];
  game.seenTiles = new Set();
  game.torchDeadUntil = 0;

  const { player } = game;
  Object.assign(player, { speedX: 0, speedY: 0, speedZ: 0, dashTime: 0, pitch: 0 });
  player.dashesLeft = maxDashes(player);
  player.sudoReady = true;
  player.sitCooldown = 0;
  player.torchOn = true;
  player.battery = PLAYER.maxBattery;
  game.nextAmbushAt = game.time + VENTS.firstAmbush;
  game.nextPatrolAt = floor === NEXUS_FLOOR ? Infinity : game.time + WAVES.firstPatrol;

  if (floor === NEXUS_FLOOR) setUpArena(game);
  else setUpFloor(game);
  player.z = floorAt(game.level, player.x, player.y);
  player.isOnGround = true;
  game.stepsToPlayer = countStepsTo(game.level, player);
  game.stepsUpdatedAt = game.time;
  game.events.push({ type: "floorEntered", floor });
}

function setUpArena(game: Game) {
  const { player } = game;
  game.level = createArena();
  game.exit = { x: -1, y: -1 };
  game.nightShiftArrivesAt = Infinity;
  game.nextSupplyAt = game.time + 4;
  Object.assign(player, ARENA_PLAYER_START, { angle: -Math.PI / 2 });
  player.ammo.staples = Math.max(player.ammo.staples, 40);
  if (player.weapons.includes("shredder")) {
    player.ammo.toner = Math.max(player.ammo.toner, 8);
  }

  const nexus = createRobot(game, "nexus", ARENA_NEXUS_START, "hunting");
  nexus.actionTime = 2.2;
  game.robots.push(nexus);
}

function setUpFloor(game: Game) {
  const { level, start, exit, treasures } = findGoodLevel(game);
  const { player } = game;
  game.level = level;
  game.exit = exit;
  Object.assign(player, start, { z: floorAt(level, start.x, start.y) });

  const spots = new SpotPicker(game);
  placeFuses(game, spots);
  placeLockers(game, spots);
  placeItems(game, spots, treasures);
  placeCameras(game, spots);
  placeVents(game, spots);
  placeRobots(game, spots);

  player.angle = angleOfLongestView(game, eyesOf(player));
  const isFirstFloor = game.floor === 0;
  const delay = NIGHT_SHIFT.firstArrival + game.random() * NIGHT_SHIFT.firstArrivalSpread;
  game.nightShiftArrivesAt = isFirstFloor ? Infinity : game.time + delay;
}

/* Furniture can end up in front of a hallway. Then the level is thrown away and built again. */
function findGoodLevel(game: Game): GeneratedLevel {
  for (let attempt = 0; attempt < MAX_LEVEL_ATTEMPTS; attempt++) {
    const generated = generateLevel(game.seed + game.floor * 7919 + attempt * 104729);
    if (isFullyConnected(generated)) return generated;
  }
  throw new Error("no level with a route to everywhere");
}

/* Every piece of ground must have a route to the start and back, without jumping. */
function isFullyConnected({ level, start }: GeneratedLevel): boolean {
  const stepsBack = countStepsTo(level, start);
  const stepsThere = countStepsFrom(level, start);
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const surface = surfaceAt(level, x, y);
      const isGround = surface === "ground" || surface === "step";
      const isOpen = !isSolid(level, x, y);
      const index = y * level.width + x;
      const hasRoute = stepsBack[index] >= 0 && stepsThere[index] >= 0;
      if (isOpen && isGround && !hasRoute) return false;
    }
  }
  return true;
}

/* Hands out random free tiles that can be walked to, never the same one twice. */
class SpotPicker {
  private spots: Spot[] = [];

  constructor({ level, exit, player, random }: Game) {
    const steps = countStepsTo(level, player);
    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        const tileSteps = steps[y * level.width + x];
        const isExit = x === exit.x && y === exit.y;
        if (isExit || tileSteps < 0 || surfaceAt(level, x, y) === "lift") continue;
        this.spots.push({ x: x + 0.5, y: y + 0.5, steps: tileSteps });
      }
    }
    this.shuffle(random);
  }

  private shuffle(random: () => number) {
    for (let index = this.spots.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      const spot = this.spots[index];
      this.spots[index] = this.spots[other];
      this.spots[other] = spot;
    }
  }

  take(isSuitable: (spot: Spot) => boolean): Spot | null {
    const index = this.spots.findIndex(isSuitable);
    if (index < 0) return null;
    return this.spots.splice(index, 1)[0];
  }
}

function roomOf(point: Point): string {
  return `${Math.floor(point.x / ROOM_SIZE)},${Math.floor(point.y / ROOM_SIZE)}`;
}

/* Where somebody can walk to and also walk back from. */
function canReturnFrom(game: Game, spot: Point): boolean {
  const surface = surfaceAt(game.level, spot.x, spot.y);
  return surface === "ground" || surface === "step";
}

/* Far from the start, and in different rooms where possible. */
function placeFuses(game: Game, spots: SpotPicker) {
  const usedRooms = new Set<string>();
  game.fusesNeeded = FLOORS[game.floor].fuses;
  for (let count = 0; count < game.fusesNeeded; count++) {
    const isInNewRoom = (spot: Spot) => spot.steps > 24 && !usedRooms.has(roomOf(spot));
    const spot =
      spots.take((candidate) => isInNewRoom(candidate) && canReturnFrom(game, candidate)) ??
      spots.take((candidate) => candidate.steps > 8 && canReturnFrom(game, candidate));
    if (!spot) continue;
    usedRooms.add(roomOf(spot));
    dropItem(game, "fuse", spot);
  }
}

/* A normal piece of floor against a wall. */
function isAgainstWall({ level }: Game, spot: Point): boolean {
  return surfaceAt(level, spot.x, spot.y) === "ground" && wallBeside(level, spot) !== null;
}

/* Spread out. The first one is close to where the player starts. */
function placeLockers(game: Game, spots: SpotPicker) {
  for (let index = 0; index < FLOORS[game.floor].lockers; index++) {
    const maxSteps = index === 0 ? 14 : Infinity;
    const spot = spots.take((candidate) => {
      if (candidate.steps < 2 || candidate.steps >= maxSteps) return false;
      if (!isAgainstWall(game, candidate)) return false;
      return game.lockers.every((locker) => distanceBetween(locker, candidate) >= 3);
    });
    if (!spot) continue;

    const wall = wallBeside(game.level, spot)!;
    game.lockers.push({
      x: spot.x + wall.x * 0.28,
      y: spot.y + wall.y * 0.28,
      open: false,
      content: pickLockerContent(game, index === 0),
    });
  }
}

function pickLockerContent(game: Game, isFirstLocker: boolean): LockerContent {
  /* The two big guns are always in the first locker of floors 1 and 2. */
  if (isFirstLocker && game.floor === 0) return "toner";
  if (isFirstLocker && game.floor === 1) return "pings";

  const isDeeper = game.floor > 0;
  const roll = game.random();
  if (roll < 0.28) return "heal";
  if (roll < 0.52) return "staples";
  if (roll < 0.68) return "toner";
  if (roll < 0.76 && isDeeper) return "pings";
  if (roll < 0.86) return "plate";
  if (roll < 0.94 && isDeeper) return "sweeper";
  return "nothing";
}

function placeItems(game: Game, spots: SpotPicker, treasures: Point[]) {
  for (const kind of [...LOOSE_ITEMS, ...LOCKED_ROOM_ITEMS]) {
    const spot = spots.take(({ steps }) => steps > 6);
    if (spot) dropItem(game, kind, spot);
  }
  for (const { x, y } of treasures) {
    const kind = TREASURES[Math.floor(game.random() * TREASURES.length)];
    dropItem(game, kind, { x: x + 0.5, y: y + 0.5 });
  }
}

function placeCameras(game: Game, spots: SpotPicker) {
  for (let count = 0; count < FLOORS[game.floor].cameras; count++) {
    const spot = spots.take((candidate) => {
      const isSpreadOut = game.cameras.every((camera) => distanceBetween(camera, candidate) > 9);
      return candidate.steps > 9 && isSpreadOut && isAgainstWall(game, candidate);
    });
    if (!spot) continue;
    const wall = wallBeside(game.level, spot)!;
    const position = {
      x: spot.x + wall.x * 0.36,
      y: spot.y + wall.y * 0.36,
      z: floorAt(game.level, spot.x, spot.y) + CAMERA.mountHeight,
    };
    const angle = angleOfLongestView(game, position);
    game.cameras.push({
      id: game.nextId++,
      ...position,
      baseAngle: angle,
      angle,
      watchTime: 0,
      cooldown: 0,
      isBroken: false,
    });
  }
}

/* High on the walls of rooms with enough space above the player's head. */
function placeVents(game: Game, spots: SpotPicker) {
  const { level } = game;
  for (let count = 0; count < FLOORS[game.floor].vents; count++) {
    const spot = spots.take((candidate) => {
      const { x, y } = candidate;
      const isHighEnough = ceilingAt(level, x, y) - floorAt(level, x, y) >= VENTS.minRoomHeight;
      const isSpreadOut = game.vents.every((vent) => distanceBetween(vent, candidate) > 5);
      if (candidate.steps < 8 || !isHighEnough || !isSpreadOut) return false;
      if (!isAgainstWall(game, candidate)) return false;
      const wall = wallBeside(level, candidate)!;
      return tileAt(level, x + wall.x, y + wall.y) === "#";
    });
    if (spot) game.vents.push(createVent(game, spot));
  }
}

/* What a kind of robot needs of its spot. */
function isSpotFor(game: Game, kind: RobotKind, spot: Point): boolean {
  const surface = surfaceAt(game.level, spot.x, spot.y);
  if (kind === "walker" || kind === "vending") return isAgainstWall(game, spot);
  /* High up, where it can see the whole room. */
  if (kind === "projector") return surface === "platform" || surface === "crate";
  return true;
}

/* Out of sight of the start. Walkers stand against a wall, like any other server rack. */
function placeRobots(game: Game, spots: SpotPicker) {
  const eyes = eyesOf(game.player);
  const counts = Object.entries(FLOORS[game.floor].robots) as [RobotKind, number][];
  for (const [kind, count] of counts) {
    for (let index = 0; index < count; index++) {
      const spot = spots.take((candidate) => {
        if (candidate.steps <= 9) return false;
        if (!isSpotFor(game, kind, candidate)) return false;
        const z = floorAt(game.level, candidate.x, candidate.y) + 0.5;
        return !hasLineOfSight(game.level, { ...candidate, z }, eyes);
      });
      if (!spot) continue;
      const amount = kind === "mouse" ? MICE_PER_PACK : 1;
      for (let member = 0; member < amount; member++) {
        const offset = amount > 1 ? (member % 2) * 0.4 - 0.2 : 0;
        const otherOffset = amount > 1 ? Math.floor(member / 2) * 0.4 - 0.2 : 0;
        const position = { x: spot.x + offset, y: spot.y + otherOffset };
        game.robots.push(createRobot(game, kind, position));
      }
    }
  }
}
