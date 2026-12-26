/* Setting up a floor: where the fuses, lockers, items, cameras and robots go. */

import {
  ARENA_NEXUS_START,
  ARENA_PLAYER_START,
  CABLE,
  CAMERA,
  CHAN_DOORS,
  FLOORS,
  LOCKED_ROOM_ITEMS,
  LOOSE_ITEMS,
  MICE_PER_PACK,
  NEXUS_FLOOR,
  NIGHT_SHIFT,
  PHONE,
  PLAYER,
  TERMINAL,
  VENTS,
  WAVES,
} from "./config";
import {
  countStepsFrom,
  countStepsTo,
  createRandom,
  distanceBetween,
  hasLineOfSight,
  wallBeside,
} from "./geometry";
import {
  ceilingAt,
  floorAt,
  isSolid,
  isWalkingSurface,
  surfaceAt,
  tileAt,
} from "./level";
import { bringDogAlong } from "./dog";
import { bringInternAlong } from "./intern";
import { createArena, generateLevel, type GeneratedLevel } from "./levelGenerator";
import { holdMeeting, placeWhiteboard } from "./notes";
import { eyesOf, maxDashes } from "./player";
import { createStory } from "./quietFloor";
import { startRecording } from "./recording";
import { addSnowDrifts } from "./snowDrifts";
import { angleOfLongestView } from "./securityCameras";
import { createRobot, dropItem } from "./spawn";
import { createVent } from "./vents";
import type { TileArea } from "./voidRooms";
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
  clearFloor(game, floor);
  const isArena = floor === NEXUS_FLOOR;
  game.nextAmbushAt = game.time + VENTS.firstAmbush;
  game.nextPatrolAt = isArena ? Infinity : game.time + WAVES.firstPatrol;
  if (isArena) {
    setUpArena(game);
  } else {
    if (floor > 0) holdMeeting(game);
    setUpFloor(game);
    placeWhiteboard(game);
    game.recording = startRecording(game);
  }
  startFloor(game);
  if (!isArena) addSnowDrifts(game);
  game.events.push({ type: "floorEntered", floor });
}

export function clearFloor(game: Game, floor: number) {
  Object.assign(game, {
    floor,
    status: "playing",
    robots: [],
    shots: [],
    items: [],
    wrecks: [],
    lockers: [],
    cameras: [],
    vents: [],
    cables: [],
    fans: [],
    terminals: [],
    phones: [],
    nextCallAt: game.time + PHONE.first,
    robotsKnownUntil: 0,
    internFetchesAt: game.time + 5,
    props: [],
    openTerminal: null,
    deal: null,
    chanMovesDoorAt: game.time + CHAN_DOORS.first,
    blade: null,
    fusesFound: 0,
    fusesNeeded: 0,
    liftPowered: false,
    upgradeChoices: [],
    seenTiles: new Set(),
    torchDeadUntil: 0,
    cablesOffUntil: 0,
    fansOffUntil: 0,
    lightsUntil: 0,
    special: null,
    passage: null,
    morning: null,
    heap: null,
    vault: null,
    killsBeforeFloor: game.kills,
    stuckLift: null,
    shaft: null,
    snow: null,
    panelki: null,
    story: createStory([]),
    isRepeatedLevel: false,
    isFalling: false,
    floorStartedAt: game.time,
    draught: 0,
  });
  game.style.boredSince = game.time;

  const { player } = game;
  Object.assign(player, { speedX: 0, speedY: 0, speedZ: 0, dashTime: 0, pitch: 0, hook: null, size: 1 });
  player.dashesLeft = maxDashes(player);
  player.sudoReady = true;
  player.sitCooldown = 0;
  player.torchOn = true;
  player.battery = PLAYER.maxBattery;
}

/* The last things, when the level and the player's place in it are known. */
export function startFloor(game: Game) {
  const { player, level } = game;
  player.z = floorAt(level, player.x, player.y);
  player.isOnGround = true;
  game.lastSafePlace = { x: player.x, y: player.y, z: player.z };
  game.stepsToPlayer = countStepsTo(level, player);
  game.stepsUpdatedAt = game.time;
  bringInternAlong(game);
  bringDogAlong(game);
}

function setUpArena(game: Game) {
  const { player } = game;
  game.level = createArena();
  game.exit = { x: -1, y: -1 };
  game.nightShiftArrivesAt = Infinity;
  game.nextSupplyAt = game.time + 4;
  Object.assign(player, ARENA_PLAYER_START, { angle: -Math.PI / 2 });
  game.entrance = { ...ARENA_PLAYER_START };
  player.ammo.staples = Math.max(player.ammo.staples, 40);
  if (player.weapons.includes("shredder")) {
    player.ammo.toner = Math.max(player.ammo.toner, 8);
  }

  const nexus = createRobot(game, "nexus", ARENA_NEXUS_START, "hunting");
  nexus.actionTime = 2.2;
  game.robots.push(nexus);
}

function setUpFloor(game: Game) {
  chooseLevelSeed(game);
  /* So everything is in the same place when a day repeats, whatever the player did on the floors before. */
  game.random = createRandom(game.levelSeed * 31 + game.floor);
  const { level, start, exit, treasures, fans, sealedRoom } = findGoodLevel(game);
  const { player } = game;
  game.level = level;
  game.exit = exit;
  game.fans = fans;
  game.entrance = start;
  Object.assign(player, start, { z: floorAt(level, start.x, start.y) });

  const spots = new SpotPicker(game);
  if (sealedRoom) fillSealedRoom(game, sealedRoom);
  placeFuses(game, spots);
  placeLockers(game, spots);
  placeItems(game, spots, treasures);
  placeCameras(game, spots);
  placeVents(game, spots);
  placeCables(game, spots);
  placeTerminals(game, spots);
  placePhones(game, spots);
  placeRobots(game, spots);

  player.angle = angleOfLongestView(game, eyesOf(player));
  const isFirstFloor = game.floor === 0;
  const delay = NIGHT_SHIFT.firstArrival + game.random() * NIGHT_SHIFT.firstArrivalSpread;
  game.nightShiftArrivesAt = isFirstFloor ? Infinity : game.time + delay;
}

/* On the floor where the last run ended, everything looks the same as back then. */
function chooseLevelSeed(game: Game) {
  const { yesterday, floor, seed } = game;
  const isSameFloor = yesterday !== null && yesterday.floor === floor && !game.hasMetYesterday;
  game.isRepeatedLevel = isSameFloor;
  game.levelSeed = isSameFloor ? yesterday.levelSeed : seed;
}

/* Furniture can end up in front of a hallway. Then the level is thrown away and built again. */
function findGoodLevel(game: Game): GeneratedLevel {
  for (let attempt = 0; attempt < MAX_LEVEL_ATTEMPTS; attempt++) {
    const seed = game.levelSeed + game.floor * 7919 + attempt * 104729;
    const generated = generateLevel(seed, FLOORS[game.floor].voidWidth);
    if (isGoodLevel(generated)) return generated;
  }
  throw new Error("no level with a route to everywhere");
}

/* With every metal door open, everything can be reached. With the doors as they are, everything
   except the sealed room. */
function isGoodLevel(generated: GeneratedLevel): boolean {
  const { level, sealedRoom } = generated;
  const { tiles } = level;
  level.tiles = tiles.map((row) => row.replace(/M/g, "."));
  const isGoodWhenOpen = isFullyConnected(generated, null);
  level.tiles = tiles;
  return isGoodWhenOpen && isFullyConnected(generated, sealedRoom);
}

/* Every piece of ground must have a route to the start and back, without jumping. */
function isFullyConnected({ level, start }: GeneratedLevel, except: TileArea | null): boolean {
  const stepsBack = countStepsTo(level, start);
  const stepsThere = countStepsFrom(level, start);
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const isGround = isWalkingSurface(surfaceAt(level, x, y));
      const isOpen = !isSolid(level, x, y);
      const index = y * level.width + x;
      const hasRoute = stepsBack[index] >= 0 && stepsThere[index] >= 0;
      const isException = except !== null && isInArea(except, { x, y });
      if (isOpen && isGround && !hasRoute && !isException) return false;
    }
  }
  return true;
}

/* The hallways up to the doors of a sealed room belong to it too. */
const SEALED_MARGIN = 6;

function isInArea({ left, top, right, bottom }: TileArea, { x, y }: Point): boolean {
  const isBesideX = x >= left - SEALED_MARGIN && x < right + SEALED_MARGIN;
  const isBesideY = y >= top - SEALED_MARGIN && y < bottom + SEALED_MARGIN;
  return isBesideX && isBesideY;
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
        const surface = surfaceAt(level, x, y);
        if (isExit || tileSteps < 0 || surface === "lift" || surface === "fan") continue;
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
  return isWalkingSurface(surfaceAt(game.level, spot.x, spot.y));
}

/* Far from the start, and in different rooms where possible. */
function placeFuses(game: Game, spots: SpotPicker) {
  const usedRooms = new Set<string>();
  game.fusesNeeded = FLOORS[game.floor].fuses;
  const alreadyPlaced = game.items.filter((item) => item.kind === "fuse").length;
  for (let count = alreadyPlaced; count < game.fusesNeeded; count++) {
    const isInNewRoom = (spot: Spot) => spot.steps > 24 && !usedRooms.has(roomOf(spot));
    const spot =
      spots.take((candidate) => isInNewRoom(candidate) && canReturnFrom(game, candidate)) ??
      spots.take((candidate) => candidate.steps > 8 && canReturnFrom(game, candidate));
    if (!spot) continue;
    usedRooms.add(roomOf(spot));
    dropItem(game, "fuse", spot);
  }
}

/* One of the fuses, some good loot, and somebody who has been waiting in there. */
const SEALED_ITEMS: ItemKind[] = ["fuse", "plate", "heal", "pings"];
const SEALED_ROBOTS: RobotKind[] = ["walker", "walker", "crawler"];

function fillSealedRoom(game: Game, { left, top, right, bottom }: TileArea) {
  const { level, random } = game;
  const spots: Point[] = [];
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const isFree = !isSolid(level, x, y) && surfaceAt(level, x, y) === "ground";
      if (isFree) spots.push({ x: x + 0.5, y: y + 0.5 });
    }
  }
  const takeSpot = () => spots.splice(Math.floor(random() * spots.length), 1)[0];
  for (const kind of SEALED_ITEMS) dropItem(game, kind, takeSpot());
  for (const kind of SEALED_ROBOTS) {
    game.robots.push(createRobot(game, kind, takeSpot(), "asleep"));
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
      content: pickLockerContent(game, index),
    });
  }
}

function pickLockerContent(game: Game, index: number): LockerContent {
  const isFirstLocker = index === 0;
  if (index === 1 && !game.hasMetIntern) return "intern";
  if (index === 2 && game.floor === 0 && game.isNewHere) return "jacket";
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

/* In hallways, on bridges and in the middle of rooms: everywhere people walk. */
function placeCables(game: Game, spots: SpotPicker) {
  const { level } = game;
  for (let count = 0; count < FLOORS[game.floor].cables; count++) {
    const spot = spots.take((candidate) => {
      const isSpreadOut = game.cables.every((cable) => distanceBetween(cable, candidate) > 5);
      const surface = surfaceAt(level, candidate.x, candidate.y);
      return candidate.steps > 7 && isSpreadOut && isWalkingSurface(surface);
    });
    if (!spot) return;
    const phase = game.random() * CABLE.cycle;
    game.cables.push({ x: spot.x, y: spot.y, phase, state: "off", alreadyHit: [] });
  }
}

function placeTerminals(game: Game, spots: SpotPicker) {
  for (let count = 0; count < FLOORS[game.floor].terminals; count++) {
    const spot = spots.take((candidate) => {
      const isSpreadOut = game.terminals.every((other) => distanceBetween(other, candidate) > 12);
      return candidate.steps > 6 && isSpreadOut && isAgainstWall(game, candidate);
    });
    if (!spot) return;
    const wall = wallBeside(game.level, spot)!;
    const position = { x: spot.x + wall.x * 0.26, y: spot.y + wall.y * 0.26 };
    game.terminals.push({ ...position, usesLeft: TERMINAL.uses, hasOffered: false });
  }
}

function placePhones(game: Game, spots: SpotPicker) {
  for (let count = 0; count < PHONE.perFloor; count++) {
    const spot = spots.take((candidate) => {
      const isSpreadOut = game.phones.every((phone) => distanceBetween(phone, candidate) > 12);
      return candidate.steps > 8 && isSpreadOut && isAgainstWall(game, candidate);
    });
    if (!spot) return;
    const wall = wallBeside(game.level, spot)!;
    const position = { x: spot.x + wall.x * 0.3, y: spot.y + wall.y * 0.3 };
    game.phones.push({ ...position, ringsFor: 0, isDead: false });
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
