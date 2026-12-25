/* The apartment blocks from the inside: walls that are painted halfway up, doors with padding, and kitchens
   with wallpaper. */

import { DOORS_PER_STAIRWELL, DOORS_PER_STOREY, flatAt, houseOf } from "./flats";
import { HOUSE_COLORS } from "./houseFront";
import { isSolid, tileIndex, type Level } from "./level";
import { isOnDigit } from "./pixelDigits";
import type { Color } from "./screen";
import {
  BLOCK_LIFT_COLUMN,
  blockLiftRow,
  DOOR_COLUMN,
  DOOR_HEIGHT,
  isWindowBroken,
  landingRow,
  storeyOfRow,
  WINDOW_COLUMN,
  windowRow,
} from "./stairwell";
import type { Flat, Game } from "./types";
import { hashTile, plain, SNOW, type Paint } from "./walls";
import { PANELKI } from "./specialConfig";

const WHITEWASH: Color = [198, 194, 182];
const CONCRETE: Color = [138, 134, 128];
const METAL: Color = [126, 134, 142];
const WHITE: Color = [232, 230, 222];
const BLACK: Color = [20, 20, 24];
const WARM_LIGHT: Color = [255, 212, 140];
const NIGHT: Color = [44, 60, 92];
const GLASS: Color = [138, 168, 196];
const RED_LIGHT: Color = [230, 60, 46];
const PADDING: Color[] = [
  [112, 54, 46],
  [58, 74, 64],
  [92, 68, 46],
  [66, 64, 84],
];
const WALLPAPER: Color[] = [
  [206, 188, 146],
  [168, 186, 156],
  [204, 164, 152],
  [168, 176, 196],
];
const TILES: Color = [214, 220, 216];
const LINOLEUM: Color[] = [
  [158, 118, 78],
  [196, 162, 116],
];

/* A spot on a wall inside of a house. */
export interface HouseWallSpot {
  /* The tile of the wall, and the open tile in front of it. */
  tileX: number;
  tileY: number;
  openTile: number;
  /* From 0 to 1, from left to right. */
  across: number;
  /* In the level. */
  height: number;
  /* The wall is north or south of the player. */
  isNorthOrSouth: boolean;
}

export function paintHouseWall(game: Game, spot: HouseWallSpot): Paint {
  const { level } = game;
  const house = houseOf(game.panelki!.stairwell!);
  const aboveFloor = spot.height - level.floors[spot.openTile];
  const openX = spot.openTile % level.width;
  if (openX < DOOR_COLUMN) return paintKitchenWall(game, spot, aboveFloor);

  const storey = storeyOfRow(spot.tileY);
  const isWindow =
    spot.tileX === WINDOW_COLUMN && spot.tileY === windowRow(storey) && !spot.isNorthOrSouth;
  if (isWindow) return paintStairWindow(level, storey, spot.across, aboveFloor);
  const isLift =
    spot.tileX === BLOCK_LIFT_COLUMN && spot.tileY === blockLiftRow(storey) && !spot.isNorthOrSouth;
  if (isLift && openX < BLOCK_LIFT_COLUMN) return paintBlockLift(spot.across, aboveFloor);
  if (spot.tileX === DOOR_COLUMN && !spot.isNorthOrSouth) {
    const isMailboxes = storey === 0 && spot.tileY === landingRow(0) + 2;
    if (isMailboxes) return paintMailboxes(spot.across, aboveFloor);
    const isNumber = isOnDigit(storey + 1, (spot.across - 0.34) / 0.32, (1.16 - aboveFloor) / 0.46);
    if (isNumber) return plain("█", HOUSE_COLORS[house], 1);
  }
  return paintStairWall(house, spot, aboveFloor);
}

/* Oil paint up to the shoulder, whitewash above it. */
const PAINT_HEIGHT = 0.6;

type StairWallSpot = Pick<HouseWallSpot, "tileX" | "tileY" | "across">;

function paintStairWall(house: number, spot: StairWallSpot, aboveFloor: number): Paint {
  const { tileX, tileY, across } = spot;
  const hash = hashTile(tileX * 7 + Math.floor(across * 9), tileY * 5 + Math.floor(aboveFloor * 9));
  if (aboveFloor < 0.05) return plain("█", BLACK, 0.8);
  if (aboveFloor < PAINT_HEIGHT) {
    /* Here and there the paint has come off. */
    const isChipped = hash % 61 === 0;
    if (isChipped) return plain("█", WHITEWASH, 0.5);
    return plain("█", HOUSE_COLORS[house], 0.62 + (hash % 5) * 0.012);
  }
  if (aboveFloor < PAINT_HEIGHT + 0.02) return plain("█", BLACK, 1);
  const stain = Math.sin(tileX * 2.1 + across * 4) * Math.sin(tileY * 1.7 + aboveFloor * 3) * 0.06;
  return plain("█", WHITEWASH, 0.62 + stain);
}

/* What's behind the window is always the same: night, and snow. */
function paintStairWindow(level: Level, storey: number, across: number, aboveFloor: number): Paint {
  const isGlass = across > 0.12 && across < 0.88 && aboveFloor > 0.36 && aboveFloor < 1.12;
  if (!isGlass) return plain("█", WHITEWASH, aboveFloor < 0.36 ? 0.5 : 0.6);
  const isFrame = across < 0.17 || across > 0.83 || aboveFloor < 0.4 || aboveFloor > 1.08;
  if (isFrame) return plain("█", WHITE, 0.8);
  if (isWindowBroken(level, storey)) {
    if (aboveFloor < 0.48) return plain("█", SNOW, 0.95);
    return isInHole(storey, across, aboveFloor) ? plain("█", BLACK, 0.35) : plain("█", GLASS, 0.6);
  }
  if (Math.abs(across - 0.5) < 0.025) return plain("█", WHITE, 0.8);
  const isFrost = aboveFloor < 0.52 + Math.sin(across * 17) * 0.05;
  return { glyph: "█", color: isFrost ? SNOW : NIGHT, brightness: isFrost ? 0.55 : 0.75, glows: true };
}

const HOLE_CORNERS = 11;

/* A hole with corners at uneven distances from the middle. The rest of the glass is still in the frame. */
function isInHole(storey: number, across: number, aboveFloor: number): boolean {
  const x = (across - 0.47) * 2.7;
  const y = (aboveFloor - 0.76) * 2.7;
  const turn = (Math.atan2(y, x) / (Math.PI * 2) + 0.5) * HOLE_CORNERS;
  const corner = Math.floor(turn);
  const sizeAt = (index: number) => 0.38 + (hashTile(index % HOLE_CORNERS, storey) % 100) / 105;
  const size = sizeAt(corner) + (sizeAt(corner + 1) - sizeAt(corner)) * (turn - corner);
  return Math.hypot(x, y) < size;
}

/* A lift like the last one. */
function paintBlockLift(across: number, aboveFloor: number): Paint {
  if (aboveFloor > 0.98) return plain("█", WHITEWASH, 0.6);
  const isButton = across > 0.9 && across < 0.95 && aboveFloor > 0.42 && aboveFloor < 0.47;
  if (isButton) return { glyph: "█", color: RED_LIGHT, brightness: 0.9, glows: true };
  const isDoor = across > 0.16 && across < 0.82 && aboveFloor < DOOR_HEIGHT;
  if (!isDoor) return plain("█", METAL, 0.35);
  const isGap = Math.abs(across - 0.49) < 0.012;
  return isGap ? plain("█", BLACK, 1) : plain("█", METAL, 0.62 + across * 0.12);
}

/* Four rows of six, some of them open. */
function paintMailboxes(across: number, aboveFloor: number): Paint {
  const isBoxes = across > 0.06 && across < 0.94 && aboveFloor > 0.34 && aboveFloor < 0.86;
  if (!isBoxes) return plain("█", WHITEWASH, 0.55);
  const column = ((across - 0.06) / 0.88) * 6;
  const row = ((aboveFloor - 0.34) / 0.52) * 4;
  const isGap = column % 1 < 0.1 || row % 1 < 0.1;
  if (isGap) return plain("█", BLACK, 1);
  const hash = hashTile(Math.floor(column), Math.floor(row) + 40);
  if (hash % 7 === 0) return plain("█", BLACK, 0.6);
  const isLetter = hash % 5 === 0 && row % 1 > 0.55 && row % 1 < 0.8;
  return isLetter ? plain("█", WHITE, 0.95) : plain("█", HOUSE_COLORS[0], 0.55);
}

/* ---------- the doors ---------- */

const LEAF = { left: 0.24, right: 0.76, height: DOOR_HEIGHT };
const FRAME_WIDTH = 0.05;

/* A door with padding, a peephole and a number. Light under it means that somebody is home. */
export function paintFlatDoor(game: Game, tileY: number, across: number, height: number): Paint {
  const { panelki, level, time, isNewHere } = game;
  const storey = storeyOfRow(tileY);
  const side = 2 - (tileY - landingRow(storey)) / 2;
  const flat = flatAt(panelki!, panelki!.stairwell!, storey, side)!;
  const aboveFloor = height - level.floors[tileIndex(level, DOOR_COLUMN, tileY)];
  const isBesideDoor = across < LEAF.left - FRAME_WIDTH || across > LEAF.right + FRAME_WIDTH;
  if (isBesideDoor || aboveFloor > LEAF.height + FRAME_WIDTH) {
    return paintStairWall(houseOf(panelki!.stairwell!), { tileX: DOOR_COLUMN, tileY, across }, aboveFloor);
  }
  const isFrame = across < LEAF.left || across > LEAF.right || aboveFloor > LEAF.height;
  if (isFrame) return plain("█", CONCRETE, 0.55);

  const share = flat.door === "opening" ? (time - flat.openedAt) / PANELKI.doorOpensIn : 0;
  const opened = Math.min(1, Math.max(0, share));
  const leafRight = LEAF.right - (LEAF.right - LEAF.left) * opened;
  if (across >= leafRight) return paintBehindDoor(flat);
  const inLeaf = (across - LEAF.left) / Math.max(0.01, leafRight - LEAF.left);
  return paintLeaf(flat, inLeaf, aboveFloor, isNewHere);
}

function paintBehindDoor({ isLit }: Flat): Paint {
  if (isLit) return { glyph: "█", color: WARM_LIGHT, brightness: 0.9, glows: true };
  return plain("█", BLACK, 0.4);
}

function paintLeaf(flat: Flat, across: number, aboveFloor: number, isNewHere: boolean): Paint {
  const isGapUnderDoor = aboveFloor < 0.025;
  if (isGapUnderDoor) return paintBehindDoor(flat);
  if (flat.kind === "home") {
    const sign = isNewHere ? paintLetters(across, aboveFloor) : paintNames(across, aboveFloor);
    if (sign) return sign;
  }
  const isPeephole = Math.hypot((across - 0.5) * 0.52, aboveFloor - 0.63) < 0.017;
  if (isPeephole) return paintBehindDoor(flat);
  const number = paintDoorNumber(flat, across, aboveFloor);
  if (number) return number;
  const isHandle = across > 0.84 && across < 0.94 && aboveFloor > 0.38 && aboveFloor < 0.41;
  if (isHandle) return plain("█", METAL, 1.1);

  const color = PADDING[hashTile(flat.house * 9 + flat.storey, flat.side) % PADDING.length];
  const isEdge = across < 0.05 || across > 0.95 || aboveFloor > LEAF.height - 0.03;
  if (isEdge) return plain("█", color, 0.45);
  return paintPadding(color, across, aboveFloor);
}

/* Diamonds, with a button where the lines cross. */
function paintPadding(color: Color, across: number, aboveFloor: number): Paint {
  const rising = across * 2.4 + aboveFloor * 4.6;
  const falling = across * 2.4 - aboveFloor * 4.6 + 9;
  const fromRising = Math.abs((rising % 1) - 0.5);
  const fromFalling = Math.abs((falling % 1) - 0.5);
  const isButton = fromRising > 0.42 && fromFalling > 0.42;
  if (isButton) return plain("█", WARM_LIGHT, 0.55);
  const isSeam = fromRising > 0.46 || fromFalling > 0.46;
  return plain("█", color, isSeam ? 0.42 : 0.95 - (fromRising + fromFalling) * 0.4);
}

/* The apartments are counted through all the entrances of a house. */
function paintDoorNumber(flat: Flat, across: number, aboveFloor: number): Paint | null {
  const { entrance, storey, side } = flat;
  const number = entrance * DOORS_PER_STAIRWELL + storey * DOORS_PER_STOREY + side + 1;
  const isPlate = across > 0.3 && across < 0.7 && aboveFloor > 0.7 && aboveFloor < 0.82;
  if (!isPlate) return null;
  const down = (0.805 - aboveFloor) / 0.09;
  const isTens = number >= 10 && isOnDigit(Math.floor(number / 10), (across - 0.35) / 0.13, down);
  const isOnes = isOnDigit(number, (across - (number >= 10 ? 0.52 : 0.435)) / 0.13, down);
  return plain("█", isTens || isOnes ? WHITE : BLACK, isTens || isOnes ? 1 : 0.9);
}

/* The player's name, and under it one that has been worn off. */
function paintNames(across: number, aboveFloor: number): Paint | null {
  const isPlate = across > 0.2 && across < 0.8 && aboveFloor > 0.45 && aboveFloor < 0.57;
  if (!isPlate) return null;
  const isUpperName = aboveFloor > 0.52 && aboveFloor < 0.545;
  const isLowerName = aboveFloor > 0.47 && aboveFloor < 0.495;
  const isInk = across > 0.26 && across < 0.72 && (across * 31) % 1 < 0.72;
  if (isUpperName && isInk) return plain("█", BLACK, 1);
  if (isLowerName && isInk) return plain("█", WHITE, 0.72);
  return plain("█", WHITE, 1);
}

/* Weeks of post that nobody took in. */
function paintLetters(across: number, aboveFloor: number): Paint | null {
  const isSlot = across > 0.26 && across < 0.74 && aboveFloor > 0.44 && aboveFloor < 0.55;
  if (isSlot) return plain("█", WHITE, (aboveFloor * 60) % 1 < 0.3 ? 0.5 : 0.95);
  const isOnFloor = aboveFloor < 0.07 + Math.sin(across * 14) * 0.02;
  return isOnFloor ? plain("█", WHITE, (across * 9) % 1 < 0.15 ? 0.5 : 0.85) : null;
}

/* ---------- kitchens ---------- */

/* The door to the rest of the apartment is in the north wall. */
const NEXT_ROOM_COLUMN = 5;

function paintKitchenWall(game: Game, spot: HouseWallSpot, aboveFloor: number): Paint {
  const { tileX, tileY, across, openTile, isNorthOrSouth } = spot;
  const { level, panelki } = game;
  const isLit = level.light[openTile] > 0.3;
  const openX = openTile % level.width;
  const openY = Math.floor(openTile / level.width);
  const isInFirstRow = isSolid(level, openX, openY - 1);
  const isInLastRow = isSolid(level, openX, openY + 1);
  const isBackWall = tileX < openX && !isNorthOrSouth;
  if (isBackWall && !isInFirstRow && !isInLastRow) return paintKitchenWindow(across, aboveFloor);
  const isNextRoom = isNorthOrSouth && tileX === NEXT_ROOM_COLUMN && tileY < openY;
  if (isNextRoom) return paintNextRoom(isLit, across, aboveFloor);
  if (aboveFloor < 0.04) return plain("█", LINOLEUM[0], 0.5);
  /* White tiles behind the stove. */
  const isTiled = tileX < NEXT_ROOM_COLUMN && isInFirstRow && aboveFloor < 0.72;
  if (isTiled) {
    const isJoint = (across * 9) % 1 < 0.1 || (aboveFloor * 9) % 1 < 0.1;
    return plain("█", TILES, isJoint ? 0.5 : 0.8);
  }
  const paper = WALLPAPER[hashTile(panelki!.stairwell! * 5, storeyOfRow(openY)) % WALLPAPER.length];
  const flowerX = (across * 7) % 1;
  const flowerY = (aboveFloor * 7 + (Math.floor(across * 7) % 2) * 0.5) % 1;
  const isFlower = Math.abs(flowerX - 0.5) + Math.abs(flowerY - 0.5) < 0.2;
  return plain("█", paper, isFlower ? 0.5 : 0.76);
}

function paintKitchenWindow(across: number, aboveFloor: number): Paint {
  const isWindow = aboveFloor > 0.38 && aboveFloor < 1.02;
  if (!isWindow) return plain("█", WHITE, aboveFloor < 0.38 ? 0.62 : 0.7);
  const isCurtain = across < 0.2 || across > 0.8;
  if (isCurtain) return plain("█", RED_LIGHT, (across * 22) % 1 < 0.4 ? 0.42 : 0.6);
  const isFrame = aboveFloor < 0.42 || aboveFloor > 0.98 || Math.abs(across - 0.6) < 0.02;
  if (isFrame) return plain("█", WHITE, 0.85);
  return { glyph: "█", color: NIGHT, brightness: 0.75, glows: true };
}

/* Behind this door is whoever is talking. */
function paintNextRoom(isLit: boolean, across: number, aboveFloor: number): Paint {
  const isWall = across < 0.2 || across > 0.8 || aboveFloor > DOOR_HEIGHT;
  if (isWall) return plain("█", WHITE, 0.6);
  if (aboveFloor < 0.025 && isLit) return { glyph: "█", color: WARM_LIGHT, brightness: 1, glows: true };
  if (across < 0.25 || across > 0.75) return plain("█", WHITE, 0.5);
  const isGlass = across > 0.32 && across < 0.68 && aboveFloor > 0.4 && aboveFloor < 0.8;
  if (isGlass && isLit) return { glyph: "█", color: WARM_LIGHT, brightness: 0.55, glows: true };
  if (isGlass) return plain("█", BLACK, 1);
  return plain("█", WHITE, 0.82);
}

/* ---------- floors and ceilings ---------- */

export function paintHouseFloor(level: Level, x: number, y: number): Paint {
  const surface = level.surfaces[tileIndex(level, x, y)];
  if (surface === "snow") return plain("█", SNOW, 0.92);
  const insideX = x - Math.floor(x);
  const insideY = y - Math.floor(y);
  if (surface === "linoleum") {
    const isDark = (Math.floor(x * 2) + Math.floor(y * 2)) % 2 === 0;
    return plain("█", LINOLEUM[isDark ? 0 : 1], 0.62);
  }
  const isSeam = insideX < 0.025 || insideY < 0.025;
  if (isSeam) return plain("█", CONCRETE, 0.36);
  /* Little stones. */
  const hash = hashTile(Math.floor(x * 14), Math.floor(y * 14));
  if (hash % 11 === 0) return plain("█", CONCRETE, 0.72);
  return plain("█", CONCRETE, hash % 7 === 0 ? 0.4 : 0.52);
}

/* The front of a stair, with a worn edge. */
export function paintHouseStep(across: number, belowTop: number): Paint {
  if (belowTop < 0.035) return plain("█", CONCRETE, 1.05);
  return plain("█", CONCRETE, 0.4 + Math.sin(across * 11) * 0.03);
}

/* It is three rows deep. */
function middleOfKitchen(level: Level, x: number, y: number): number {
  let top = Math.floor(y);
  while (!isSolid(level, x, top - 1)) top--;
  return top + 1.5;
}

export function paintHouseCeiling(level: Level, x: number, y: number): Paint {
  const index = tileIndex(level, x, y);
  const isLit = level.light[index] >= PANELKI.stairLight;
  const isKitchen = level.surfaces[index] === "linoleum";
  const lamp = isKitchen
    ? { x: 5, y: middleOfKitchen(level, x, y) }
    : { x: 9.5, y: landingRow(storeyOfRow(Math.floor(y))) + 2.5 };
  const fromLamp = Math.hypot(x - lamp.x, y - lamp.y);
  if (fromLamp < 0.12) {
    return isLit
      ? { glyph: "█", color: WARM_LIGHT, brightness: 1, glows: true }
      : plain("█", METAL, 0.6);
  }
  const halo = isLit ? Math.max(0, 1 - fromLamp / 2.4) * 0.25 : 0;
  return plain("█", WHITEWASH, 0.46 + halo);
}
