/* Setting up a floor: where the fuses, lockers, items, cameras and robots go. */

import {
  ARENA_NEXUS_START,
  ARENA_PLAYER_START,
  CABLE,
  CAMERA,
  CHAN_DOORS,
  DAY_SHIFT,
  FLOORS,
  KNOCKING,
  LOCKED_ROOM_ITEMS,
  LOOSE_ITEMS,
  MICE_PER_PACK,
  NEXUS_FLOOR,
  PHONE,
  PLAYER,
  TERMINAL,
  VENTS,
} from "./config";
import {
  countStepsFrom,
  countStepsOfRobots,
  countStepsTo,
  createRandom,
  distanceBetween,
  hasLineOfSight,
  shuffle,
  wallBeside,
} from "./geometry";
import {
  ceilingAt,
  floorAt,
  isSolid,
  isWalkingSurface,
  surfaceAt,
  tileAt,
  type Surface,
} from "./level";
import { furnishCanteen, isCanteen, putUpStack } from "./canteen";
import { CANTEEN_FLOOR, LUNCH } from "./canteenConfig";
import { ruinCanteen } from "./canteenLook";
import { generateCanteen } from "./canteenPlan";
import { bringDogAlong } from "./dog";
import { isTaken, OWN_REACH } from "./elbowRoom";
import { ICE } from "./iceConfig";
import { bringInternAlong } from "./intern";
import { createArena, generateLevel, type GeneratedLevel } from "./levelGenerator";
import { holdMeeting, placeWhiteboard } from "./notes";
import { eyesOf } from "./player";
import { createStory } from "./quietFloor";
import { startRecording } from "./recording";
import { COLLEAGUES } from "./colleagues";
import { sendToWork } from "./dayShift";
import { hangUpRadiators } from "./radiators";
import { hangUpPunchClock } from "./timeCards";
import { putInWindow } from "./windowBelow";
import { wireUp } from "./wings";
import { ruinFloor } from "./ruins";
import { STOREY_FLOOR } from "./storeyConfig";
import { storeyOf } from "./storeys";
import { generateStoreys } from "./storeyPlan";
import { hangUpSuit, wearSuit } from "./suit";
import { addSnowDrifts } from "./snowDrifts";
import { angleOfLongestView } from "./securityCameras";
import { clearTheWay } from "./solidThings";
import { createRobot, dropItem } from "./spawn";
import { hangUpValves } from "./valves";
import { createVent } from "./vents";
import type { TileArea } from "./voidRooms";
import { placeClubThings } from "./clubThings";
import { createRope } from "./rope";
import { furnishHelpdesk, isReserved } from "./helpdesk";
import { HELPDESK_FLOOR } from "./helpdeskConfig";
import { generateHelpdesk } from "./helpdeskPlan";
import { plantRoots } from "./root";
import { placeBreakers } from "./nexus";
import type { Game, ItemKind, LockerContent, Point, RobotKind } from "./types";

const MAX_LEVEL_ATTEMPTS = 60;
/* The first one is much older than the others, see ruins.ts. So is the second, see canteen.ts. */
const OLD_FLOOR = 0;
const ROOM_SIZE = 15;
/* Better loot, for places that take some climbing. */
const TREASURES: ItemKind[] = ["plate", "heal", "staples"];

interface Spot extends Point {
  /* Steps to the player's start. */
  steps: number;
}

/* On the others there's nobody who can read. */
const HAS_MEETINGS = [ICE.floor, STOREY_FLOOR];

export function enterFloor(game: Game, floor: number) {
  clearFloor(game, floor);
  const isArena = floor === NEXUS_FLOOR;
  game.nextAmbushAt = game.time + VENTS.firstAmbush;
  if (isArena) {
    setUpArena(game);
  } else {
    if (HAS_MEETINGS.includes(floor)) holdMeeting(game);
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
    wiring: null,
    knocking: null,
    hiding: null,
    grab: null,
    wrapped: null,
    stuckToIce: null,
    iceArrivesAt: Infinity,
    iceVisits: 0,
    ride: null,
    riderHintAt: null,
    riderHints: 0,
    pulledFor: 0,
    dressing: null,
    liftRefusedAt: null,
    morning: null,
    herRoom: null,
    busRide: null,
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
    rope: createRope(),
    helpdesk: null,
    floorStartedAt: game.time,
    draught: 0,
  });

  const { player } = game;
  Object.assign(player, { speedX: 0, speedY: 0, speedZ: 0, pitch: 0, size: 1 });
  /* It hangs at the lift of the second floor, and nobody gets any further without it. */
  if (floor > CANTEEN_FLOOR || game.wayUp) wearSuit(player);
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
  game.stepsToPlayer = countStepsOfRobots(level, player);
  game.stepsUpdatedAt = game.time;
  bringInternAlong(game);
  bringDogAlong(game);
}

function setUpArena(game: Game) {
  const { player } = game;
  game.level = createArena();
  game.exit = { x: -1, y: -1 };
  game.nightShiftArrivesAt = Infinity;
  Object.assign(player, ARENA_PLAYER_START, { angle: -Math.PI / 2 });
  game.entrance = { ...ARENA_PLAYER_START };

  const nexus = createRobot(game, "nexus", ARENA_NEXUS_START, "hunting");
  nexus.awareness = "patrol";
  game.robots.push(nexus);
  placeBreakers(game);
  for (const x of [5, 22]) dropItem(game, "heal", { x, y: 10 });
}

function setUpFloor(game: Game) {
  chooseLevelSeed(game);
  /* So everything is in the same place when a day repeats, whatever the player did on the floors before. */
  game.random = createRandom(game.levelSeed * 31 + game.floor);
  const generated = findGoodLevel(game);
  const { level, start, exit, treasures, fans, sealedRoom, props } = generated;
  if (game.floor === OLD_FLOOR) ruinFloor(generated, props, game.levelSeed);
  if (isCanteen(game.floor)) ruinCanteen(generated, game.levelSeed);
  game.props = props;
  const { player } = game;
  game.level = level;
  game.exit = exit;
  game.fans = fans;
  game.entrance = start;
  Object.assign(player, start, { z: floorAt(level, start.x, start.y) });

  /* Before anything else, so that nothing stands on a bench. */
  if (game.floor === HELPDESK_FLOOR) furnishHelpdesk(game);
  if (isCanteen(game.floor)) putUpStack(game, generated);
  const spots = new SpotPicker(game);
  if (sealedRoom) fillSealedRoom(game, sealedRoom);
  /* On the first floor they are in the fuse boxes. On the second somebody has eaten them. */
  const hasOwnFuses = game.floor === OLD_FLOOR || isCanteen(game.floor) || game.floor === HELPDESK_FLOOR;
  if (!hasOwnFuses) placeFuses(game, spots);
  placeLockers(game, spots);
  placeItems(game, spots, treasures);
  placeCameras(game, spots);
  placeVents(game, spots);
  placeCables(game, spots);
  placeTerminals(game, spots);
  placePhones(game, spots);
  placeRobots(game, spots);
  if (game.floor === OLD_FLOOR) finishOldFloor(game, generated);
  if (game.floor === ICE.floor) {
    /* The same here. It's hard enough without wind. */
    game.fansOffUntil = Infinity;
    hangUpValves(game);
    game.iceArrivesAt = game.time + ICE.arrivesAfter;
  }
  if (game.floor === STOREY_FLOOR) plantRoots(game);
  if (isCanteen(game.floor)) {
    hangUpSuit(game);
    furnishCanteen(game, generated);
  }
  placeClubThings(game);
  clearTheWay(game);

  player.angle = angleOfLongestView(game, eyesOf(player));
  /* He only comes when he's sent for. See takeFuse in player.ts. */
  game.nightShiftArrivesAt = Infinity;
}

/* Everything that hangs on a wall down there, and everybody who works there. */
function finishOldFloor(game: Game, { sealedRoom, rooms }: GeneratedLevel) {
  hangUpPunchClock(game);
  const [{ x, y, width, height }] = rooms;
  wireUp(game, sealedRoom, { left: x, top: y, right: x + width, bottom: y + height });
  hangUpRadiators(game);
  /* Nothing has turned there for years, and without the suit nobody survives being blown off a bridge. */
  game.fansOffUntil = Infinity;
  putInWindow(game, sealedRoom);
  game.shift = giveNames(game);
  game.knocking = { left: 0, nextAt: game.time + KNOCKING.first, isAnswer: false };
}

/* Nobody is there twice. Returns the numbers of everybody. */
function giveNames({ robots, random }: Game): number[] {
  const numbers = shuffle(COLLEAGUES.map((_, index) => index), random);
  const shift = robots.filter(({ kind }) => kind === "dayshift");
  for (const robot of shift) if (!robot.isAtWindow) robot.look = numbers.pop() ?? 0;
  return shift.map(({ look }) => look);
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
    const generated = generateFor(game.floor, seed);
    if (isGoodLevel(generated)) return generated;
  }
  throw new Error("no level with a route to everywhere");
}

/* Two of the floors have a plan of their own. */
function generateFor(floor: number, seed: number): GeneratedLevel {
  if (isCanteen(floor)) return generateCanteen(seed);
  if (floor === STOREY_FLOOR) return generateStoreys(seed);
  if (floor === HELPDESK_FLOOR) return generateHelpdesk();
  return generateLevel(seed, FLOORS[floor].voidWidth, floor === OLD_FLOOR);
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

const NOT_A_PLACE: Surface[] = ["lift", "fan", "hole", "cabin", "furniture"];

/* Hands out random free tiles that can be walked to, never the same one twice. */
class SpotPicker {
  private spots: Spot[] = [];

  constructor(game: Game) {
    const { level, exit, player, random } = game;
    const steps = countStepsTo(level, player);
    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        const tileSteps = steps[y * level.width + x];
        const isExit = x === exit.x && y === exit.y;
        const surface = surfaceAt(level, x, y);
        const isNoPlace = NOT_A_PLACE.includes(surface);
        if (isExit || tileSteps < 0 || isNoPlace || isReserved(game, { x, y })) continue;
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
  const inHands = game.props.filter(({ kind }) => kind === "rider").length;
  const alreadyPlaced = game.items.filter((item) => item.kind === "fuse").length + inHands;
  for (let count = alreadyPlaced; count < game.fusesNeeded; count++) {
    const isInNewRoom = (spot: Spot) => spot.steps > 24 && !usedRooms.has(roomOf(spot));
    const isGood = (spot: Spot) => canReturnFrom(game, spot) && isFreeForItem(game, spot);
    const spot =
      spots.take((candidate) => isInNewRoom(candidate) && isGood(candidate)) ??
      spots.take((candidate) => candidate.steps > 8 && isGood(candidate));
    if (!spot) continue;
    usedRooms.add(roomOf(spot));
    dropItem(game, "fuse", spot);
  }
}

/* One of the fuses, some good loot, and somebody who has been waiting in there. */
const SEALED_ITEMS: ItemKind[] = ["plate", "heal", "staples", "battery"];
const SEALED_ROBOTS: RobotKind[] = ["dayshift"];

function fillSealedRoom(game: Game, { left, top, right, bottom }: TileArea) {
  const { level, random } = game;
  const spots: Point[] = [];
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const isFree = !isSolid(level, x, y) && surfaceAt(level, x, y) === "ground";
      if (isFree) spots.push({ x: x + 0.5, y: y + 0.5 });
    }
  }
  const free = spots.filter((spot) => !isTaken(game.props, spot, OWN_REACH.item));
  const takeSpot = () => free.splice(Math.floor(random() * free.length), 1)[0];
  for (const kind of SEALED_ITEMS) dropItem(game, kind, takeSpot());
  /* On the first floor they are in the fuse boxes. */
  if (game.floor !== OLD_FLOOR) dropItem(game, "fuse", takeSpot());
  for (const kind of SEALED_ROBOTS) {
    game.robots.push(createRobot(game, kind, takeSpot(), "asleep"));
  }
}

/* A normal piece of floor against a wall. */
function isAgainstWall({ level }: Game, spot: Point): boolean {
  return surfaceAt(level, spot.x, spot.y) === "ground" && wallBeside(level, spot) !== null;
}

/* The same, and nothing is standing there yet. The middle of whatever comes there is this far from that of the
   tile. */
const TO_WALL = 0.28;

function isFreeWall(game: Game, spot: Point): boolean {
  if (!isAgainstWall(game, spot)) return false;
  const wall = wallBeside(game.level, spot)!;
  const place = { x: spot.x + wall.x * TO_WALL, y: spot.y + wall.y * TO_WALL };
  const isOnItem = game.items.some((item) => distanceBetween(item, place) < OWN_REACH.onWall + OWN_REACH.item);
  return !isOnItem && !isTaken(game.props, place, OWN_REACH.onWall);
}

/* Spread out. The first one is close to where the player starts. */
function placeLockers(game: Game, spots: SpotPicker) {
  for (let index = 0; index < FLOORS[game.floor].lockers; index++) {
    const maxSteps = index === 0 ? 14 : Infinity;
    const spot = spots.take((candidate) => {
      if (candidate.steps < 2 || candidate.steps >= maxSteps) return false;
      if (!isFreeWall(game, candidate)) return false;
      return game.lockers.every((locker) => distanceBetween(locker, candidate) >= 3);
    });
    if (!spot) continue;

    const wall = wallBeside(game.level, spot)!;
    game.lockers.push({
      x: spot.x + wall.x * TO_WALL,
      y: spot.y + wall.y * TO_WALL,
      open: false,
      content: pickLockerContent(game, index),
    });
  }
}

function pickLockerContent(game: Game, index: number): LockerContent {
  const isFirstLocker = index === 0;
  if (index === 1 && !game.hasMetIntern) return "intern";
  if (index === 2 && game.floor === 0 && game.isNewHere) return "jacket";
  /* On the first two floors there is hardly anything to fight with. The big guns are always in the same lockers
     of the third. The shredder can also be found in somebody's belly. */
  /* Without a staple nobody stops a shredder, so the first one is close to where the player starts. */
  if (isFirstLocker && isCanteen(game.floor)) return "staples";
  if (isFirstLocker && game.floor === CANTEEN_FLOOR + 1) return "toner";
  if (index === 2 && game.floor === CANTEEN_FLOOR + 1) return "pings";
  if (game.floor <= CANTEEN_FLOOR) return pickPoorContent(game);

  const roll = game.random();
  if (roll < 0.3) return "heal";
  if (roll < 0.52) return "staples";
  if (roll < 0.62) return "toner";
  if (roll < 0.66) return "pings";
  if (roll < 0.78) return "plate";
  if (roll < 0.88) return "sweeper";
  return "nothing";
}

function pickPoorContent(game: Game): LockerContent {
  const roll = game.random();
  if (roll < 0.3) return "heal";
  if (roll < 0.5) return "staples";
  if (roll < 0.68) return "battery";
  return roll < 0.76 ? "plate" : "nothing";
}

const ITEMS_APART = 0.5;
/* The middle of a tile, and if that's taken, somewhere else on it. */
const CORNERS = [
  [0.5, 0.5],
  [0.12, 0.12],
  [0.88, 0.88],
  [0.12, 0.88],
  [0.88, 0.12],
];

function isFreeForItem(game: Game, spot: Point): boolean {
  const { props, items, lockers, terminals, phones, robots, fans } = game;
  const machines = fans.flatMap((fan) => (fan.kind === "side" ? [fan.machine] : []));
  const others = [...items, ...lockers, ...terminals, ...phones, ...robots, ...machines];
  const isApart = others.every((other) => distanceBetween(other, spot) > ITEMS_APART);
  return isApart && !isTaken(props, spot, OWN_REACH.item);
}

function placeItems(game: Game, spots: SpotPicker, treasures: Point[]) {
  const { looseItems } = FLOORS[game.floor];
  /* Somebody left a stapler next to the cake. */
  const cake = game.props.find(({ kind }) => kind === "oldCake");
  if (cake) dropItem(game, "staples", { x: cake.x - 0.34, y: cake.y + 0.5 });
  for (const kind of looseItems ?? [...LOOSE_ITEMS, ...LOCKED_ROOM_ITEMS]) {
    const spot = spots.take((candidate) => candidate.steps > 6 && isFreeForItem(game, candidate));
    if (spot) dropItem(game, kind, spot);
  }
  for (const { x, y } of treasures) {
    const kinds = TREASURES;
    const kind = kinds[Math.floor(game.random() * kinds.length)];
    const places = CORNERS.map(([cornerX, cornerY]) => ({ x: x + cornerX, y: y + cornerY }));
    dropItem(game, kind, places.find((place) => isFreeForItem(game, place)) ?? places[1]);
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
      return candidate.steps > 6 && isSpreadOut && isFreeWall(game, candidate);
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
      return candidate.steps > 8 && isSpreadOut && isFreeWall(game, candidate);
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
  /* Nobody stands in a desk, or on the loot. */
  const isOnItem = game.items.some((item) => distanceBetween(item, spot) < OWN_REACH.robot);
  if (isOnItem || isTaken(game.props, spot, OWN_REACH.robot)) return false;
  if (kind === "walker" || kind === "vending") return isAgainstWall(game, spot);
  /* Not on the tables. */
  if (kind === "lunch") return surface === "ground";
  /* It sits at the very bottom and listens to who falls down. */
  if (kind === "dialup" && game.level.storeys) return storeyOf(game.level, spot) === 0;
  /* High up, where it can see the whole room. */
  if (kind === "projector") return surface === "platform" || surface === "crate";
  return true;
}

/* One of them is enough at a time. */
function isApart({ robots }: Game, kind: RobotKind, spot: Point): boolean {
  const apart = kind === "lunch" ? LUNCH.apart : DAY_SHIFT.apart;
  if (kind !== "dayshift" && kind !== "lunch") return true;
  return robots.every((robot) => robot.kind !== kind || distanceBetween(robot, spot) > apart);
}

/* Out of sight of the start. Walkers stand against a wall, like any other server rack. */
function placeRobots(game: Game, spots: SpotPicker) {
  const eyes = eyesOf(game.player);
  const counts = Object.entries(FLOORS[game.floor].robots) as [RobotKind, number][];
  for (const [kind, count] of counts) {
    for (let index = 0; index < count; index++) {
      const spot = spots.take((candidate) => {
        if (candidate.steps <= 9) return false;
        if (!isSpotFor(game, kind, candidate) || !isApart(game, kind, candidate)) return false;
        const z = floorAt(game.level, candidate.x, candidate.y) + 0.5;
        return !hasLineOfSight(game.level, { ...candidate, z }, eyes);
      });
      if (!spot) continue;
      const amount = kind === "mouse" ? MICE_PER_PACK : 1;
      for (let member = 0; member < amount; member++) {
        const offset = amount > 1 ? (member % 2) * 0.4 - 0.2 : 0;
        const otherOffset = amount > 1 ? Math.floor(member / 2) * 0.4 - 0.2 : 0;
        const position = { x: spot.x + offset, y: spot.y + otherOffset };
        const robot = createRobot(game, kind, position);
        if (kind === "dayshift") sendToWork(game, robot);
        /* These never sleep. */
        if (kind === "lunch") robot.awareness = "patrol";
        game.robots.push(robot);
      }
    }
  }
}
