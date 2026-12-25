/* The apartment blocks from the inside: walls that are painted halfway up, doors with padding, and kitchens
   with wallpaper. All heights here are drawn for somebody whose eyes are at 0.62, like everywhere else in the
   game. houseRays.ts makes them HOUSE_SCALE times as big. */

import { DOORS_PER_STAIRWELL, DOORS_PER_STOREY, flatAt, houseOf } from "./flats";
import { HOUSE_COLORS } from "./houseFront";
import { tileIndex, type Level } from "./level";
import { isOnDigit } from "./pixelDigits";
import type { Color } from "./screen";
import { paintSteelDoor } from "./basementView";
import { DOOR_LEAF, JAMB_WIDTH } from "./doorLeaf";
import { FRONT_DOOR, paintDoorway, type DoorwayRay } from "./frontDoor";
import { frontDoorAngle } from "./passage";
import {
  isBasementDoorTile,
  DOOR_HEIGHT,
  doorAtTile,
  doorTile,
  intoFlat,
  isLiftTile,
  isWindowBroken,
  isWindowTile,
  kitchenMiddle,
  kitchenSideAt,
  landingMiddle,
  rightOfDoor,
  storeyOfRow,
} from "./stairwell";
import type { Flat, Game, Point } from "./types";
import { hashTile, plain, SNOW, type Paint } from "./walls";
import { HOUSE_SCALE, PANELKI } from "./specialConfig";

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
  openX: number;
  openY: number;
  /* From 0 to 1, from left to right. */
  across: number;
  /* The wall is north or south of the player. */
  isNorthOrSouth: boolean;
}

/* On both sides of the door in the middle. */
const NUMBER_COLUMN = 6;

export function paintHouseWall(game: Game, spot: HouseWallSpot, aboveFloor: number): Paint {
  const { tileX, tileY, openX, openY, across, isNorthOrSouth } = spot;
  const isInFlat = kitchenSideAt(openX, openY) !== null || doorAtTile(openX, openY) !== null;
  if (isInFlat) return paintKitchenWall(game, spot, aboveFloor);

  const house = houseOf(game.panelki!.stairwell!);
  const storey = storeyOfRow(tileY);
  if (isNorthOrSouth && isBasementDoorTile(tileX, tileY)) {
    return paintSteelDoor(across, aboveFloor, null, HOUSE_COLORS[house]);
  }
  if (isNorthOrSouth) return paintStairWall(house, spot, aboveFloor);
  if (isWindowTile(tileX, tileY)) return paintStairWindow(game.level, storey, across, aboveFloor);
  const isFromLanding = openX < tileX;
  if (isLiftTile(tileX, tileY) && isFromLanding) return paintBlockLift(across, aboveFloor);
  if (tileX === NUMBER_COLUMN) {
    const isMiddle = doorAtTile(tileX, tileY) !== null;
    if (isMiddle) return paintMailboxes(across, aboveFloor);
    const isNumber = isOnDigit(storey + 1, (across - 0.24) / 0.52, (1.14 - aboveFloor) / 0.44);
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

/* outsideView.ts draws the courtyard over this. */
const NIGHT_GLASS: Paint = { glyph: "█", color: NIGHT, brightness: 0.75, glows: true, seesThrough: true };

function paintStairWindow(level: Level, storey: number, across: number, aboveFloor: number): Paint {
  const isGlass = across > 0.12 && across < 0.88 && aboveFloor > 0.36 && aboveFloor < 1.12;
  if (!isGlass) return plain("█", WHITEWASH, aboveFloor < 0.36 ? 0.5 : 0.6);
  const isFrame = across < 0.17 || across > 0.83 || aboveFloor < 0.4 || aboveFloor > 1.08;
  if (isFrame) return plain("█", WHITE, 0.8);
  if (isWindowBroken(level, storey)) {
    if (aboveFloor < 0.48) return plain("█", SNOW, 0.95);
    return isInHole(storey, across, aboveFloor) ? NIGHT_GLASS : plain("█", GLASS, 0.6);
  }
  if (Math.abs(across - 0.5) < 0.025) return plain("█", WHITE, 0.8);
  const isFrost = aboveFloor < 0.52 + Math.sin(across * 17) * 0.05;
  return isFrost ? { glyph: "█", color: SNOW, brightness: 0.55, glows: true } : NIGHT_GLASS;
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

/* ---------- the front door, from the inside ---------- */

const WOOD: Color = [104, 74, 54];

/* Two leaves with a window in each, a draught under them, and a button that hasn't worked for years. */
export function paintHallDoor(game: Game, ray: DoorwayRay, spot: HouseWallSpot, aboveFloor: number): Paint {
  const { left, right } = FRONT_DOOR;
  const { across } = spot;
  const doorway = paintDoorway(ray, {
    angle: frontDoorAngle(game),
    floor: 0,
    doorHeight: DOOR_HEIGHT * HOUSE_SCALE,
    paintLeaf: (onDoor, height) => paintHallLeaf(onDoor, height / HOUSE_SCALE),
    paintBeyond: () => NIGHT_GLASS,
  });
  if (doorway) return doorway;
  const isFrame = across > left - 0.04 && across < right + 0.04 && aboveFloor < DOOR_HEIGHT + 0.04;
  if (isFrame) return paintDoorFrame();
  return paintStairWall(houseOf(game.panelki!.stairwell!), spot, aboveFloor);
}

function paintHallLeaf(across: number, aboveFloor: number): Paint {
  const isGap = Math.abs(across - 0.5) < 0.008;
  if (isGap || aboveFloor < 0.012) return { glyph: "█", color: SNOW, brightness: 0.45, glows: true };
  const fromMiddle = Math.abs(across - 0.5);
  const isGlass = fromMiddle > 0.06 && fromMiddle < 0.24 && aboveFloor > 0.5 && aboveFloor < 0.78;
  if (isGlass) {
    const isFrost = aboveFloor < 0.55 + Math.sin(across * 40) * 0.02;
    return isFrost ? { glyph: "█", color: SNOW, brightness: 0.55, glows: true } : NIGHT_GLASS;
  }
  const isHandle = fromMiddle > 0.025 && fromMiddle < 0.05 && aboveFloor > 0.38 && aboveFloor < 0.47;
  if (isHandle) return plain("█", METAL, 1.1);
  const isBoard = fromMiddle > 0.06 && fromMiddle < 0.24 && aboveFloor > 0.1 && aboveFloor < 0.34;
  return plain("█", WOOD, isBoard ? 0.7 : 0.9);
}

/* ---------- the doors ---------- */

const FRAME_WIDTH = 0.035;

/* A door with padding, a peephole and a number. Light under it means that somebody is home. */
export function paintClosedDoor(game: Game, spot: HouseWallSpot, aboveFloor: number): Paint {
  const { panelki, isNewHere } = game;
  const { across, tileX, tileY } = spot;
  const isBesideDoor = across < JAMB_WIDTH || across > 1 - JAMB_WIDTH;
  const isOverDoor = aboveFloor > DOOR_HEIGHT;
  if (isBesideDoor || isOverDoor) {
    const isFrame =
      aboveFloor < DOOR_HEIGHT + FRAME_WIDTH &&
      across > JAMB_WIDTH - FRAME_WIDTH &&
      across < 1 - JAMB_WIDTH + FRAME_WIDTH;
    return isFrame ? paintDoorFrame() : paintStairWall(houseOf(panelki!.stairwell!), spot, aboveFloor);
  }
  const { storey, side } = doorAtTile(tileX, tileY)!;
  const flat = flatAt(panelki!, panelki!.stairwell!, storey, side)!;
  return paintLeaf(flat, (across - JAMB_WIDTH) / DOOR_LEAF, aboveFloor, isNewHere);
}

export const paintDoorFrame = (): Paint => plain("█", CONCRETE, 0.55);

/* The side with the padding, of a door that isn't shut. across goes from the hinges to the handle. */
export function paintDoorFront({ isNewHere }: Game, flat: Flat, across: number, aboveFloor: number): Paint {
  return paintLeaf(flat, across, aboveFloor, isNewHere);
}

export const paintDoorEdge = (): Paint => plain("█", WHITE, 0.58);

/* From the inside it's just a white door. */
export function paintDoorBack(across: number, aboveFloor: number): Paint {
  const isHandle = across > 0.84 && across < 0.94 && aboveFloor > 0.38 && aboveFloor < 0.41;
  if (isHandle) return plain("█", METAL, 1.1);
  const isEdge = across < 0.04 || across > 0.96 || aboveFloor > DOOR_HEIGHT - 0.025;
  const isPanel = across > 0.16 && across < 0.78 && aboveFloor % 0.43 > 0.07 && aboveFloor % 0.43 < 0.37;
  if (isEdge) return plain("█", WHITE, 0.5);
  return plain("█", WHITE, isPanel ? 0.68 : 0.82);
}

function paintBehindDoor({ isLit }: Flat): Paint {
  if (isLit) return { glyph: "█", color: WARM_LIGHT, brightness: 0.9, glows: true };
  return plain("█", BLACK, 0.4);
}

function paintLeaf(flat: Flat, across: number, aboveFloor: number, isNewHere: boolean): Paint {
  const isShut = flat.door === "shut";
  const isGapUnderDoor = aboveFloor < 0.025;
  if (isGapUnderDoor && isShut) return paintBehindDoor(flat);
  if (flat.kind === "home") {
    const sign = isNewHere ? paintLetters(across, aboveFloor) : paintNames(across, aboveFloor);
    if (sign) return sign;
  }
  const isPeephole = Math.hypot((across - 0.5) * 0.52, aboveFloor - 0.63) < 0.017;
  if (isPeephole) return isShut ? paintBehindDoor(flat) : plain("█", BLACK, 1);
  const number = paintDoorNumber(flat, across, aboveFloor);
  if (number) return number;
  const isHandle = across > 0.84 && across < 0.94 && aboveFloor > 0.38 && aboveFloor < 0.41;
  if (isHandle) return plain("█", METAL, 1.1);

  const color = PADDING[hashTile(flat.house * 9 + flat.storey, flat.side) % PADDING.length];
  const isEdge = across < 0.05 || across > 0.95 || aboveFloor > DOOR_HEIGHT - 0.03;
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

/* How far in a tile of the kitchen is, counted from the door, and how far to the right. */
function placeOfTile(door: Pick<Flat, "storey" | "side">, x: number, y: number): Point {
  const tile = doorTile(door);
  const into = intoFlat(door);
  const right = rightOfDoor(door);
  const offset = { x: x - tile.x, y: y - tile.y };
  return {
    x: offset.x * into.x + offset.y * into.y,
    y: offset.x * right.x + offset.y * right.y,
  };
}

/* The window is across from the door, the stove is behind on the right, and on the left there is a door to
   the rest of the apartment. */
function paintKitchenWall(game: Game, spot: HouseWallSpot, aboveFloor: number): Paint {
  const { tileX, tileY, openX, openY, across } = spot;
  const { level, panelki } = game;
  const isLit = level.light[tileIndex(level, openX, openY)] > 0.3;
  const storey = storeyOfRow(openY);
  const side = kitchenSideAt(openX, openY) ?? doorAtTile(openX, openY)!.side;
  const { x: depth, y: beside } = placeOfTile({ storey, side }, openX, openY);
  const wall = placeOfTile({ storey, side }, tileX, tileY);
  const isBack = wall.x > depth && depth > 0;
  const isRight = wall.y > beside && depth > 0;
  const isLeft = wall.y < beside && depth > 0;
  if (isBack && beside === 0) return paintKitchenWindow(across, aboveFloor);
  if (isLeft && depth === 2) return paintNextRoom(isLit, across, aboveFloor);
  if (aboveFloor < 0.04) return plain("█", LINOLEUM[0], 0.5);
  /* White tiles behind the stove. */
  const isTiled = ((isBack && beside === 1) || (isRight && depth === 3)) && aboveFloor < 0.72;
  if (isTiled) {
    const isJoint = (across * 6) % 1 < 0.08 || (aboveFloor * 10) % 1 < 0.1;
    return plain("█", TILES, isJoint ? 0.5 : 0.8);
  }
  const paper = WALLPAPER[hashTile(panelki!.stairwell! * 5, storey) % WALLPAPER.length];
  const flowerX = (across * 5) % 1;
  const flowerY = (aboveFloor * 8 + (Math.floor(across * 5) % 2) * 0.5) % 1;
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
  return NIGHT_GLASS;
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

/* The front of a small step, with a worn edge. In tiles, not scaled. */
export function paintHouseStep(across: number, belowTop: number): Paint {
  if (belowTop < 0.022) return plain("█", CONCRETE, 1.05);
  return plain("█", CONCRETE, 0.4 + Math.sin(across * 11) * 0.03);
}

const LAMP_SIZE = 0.16;

export function paintHouseCeiling(level: Level, x: number, y: number): Paint {
  const index = tileIndex(level, x, y);
  const isLit = level.light[index] >= PANELKI.stairLight;
  const storey = storeyOfRow(Math.floor(y));
  const side = kitchenSideAt(Math.floor(x), Math.floor(y));
  const lamp = side === null ? landingMiddle(storey) : kitchenMiddle({ storey, side });
  const fromLamp = Math.hypot(x - lamp.x, y - lamp.y);
  if (fromLamp < LAMP_SIZE) {
    return isLit
      ? { glyph: "█", color: WARM_LIGHT, brightness: 1, glows: true }
      : plain("█", METAL, 0.6);
  }
  const halo = isLit ? Math.max(0, 1 - fromLamp / 2.4) * 0.25 : 0;
  return plain("█", WHITEWASH, 0.46 + halo);
}

/* ---------- what is fixed to the wall ---------- */

const ENAMEL: Color = [214, 214, 206];
const CAST_IRON: Color = [206, 202, 188];
const RIBS = 9;

export const RADIATOR_HEIGHT = 0.32;
export const STOVE_HEIGHT = 0.33;

/* Batteries, as they say in a panelka. Ribs of cast iron with paint on them, and a dark gap under it. */
export function paintRadiator(across: number, aboveFloor: number): Paint {
  if (aboveFloor < 0.045) return plain("█", BLACK, 0.7);
  const inRib = (across * RIBS) % 1;
  const isGap = inRib < 0.16;
  const isPipe = Math.abs(aboveFloor - 0.09) < 0.018 || Math.abs(aboveFloor - 0.265) < 0.018;
  if (isGap) return plain("█", CAST_IRON, isPipe ? 0.6 : 0.22);
  const isTop = aboveFloor > RADIATOR_HEIGHT - 0.02;
  return plain("█", CAST_IRON, isTop ? 1 : 0.92 - Math.abs(inRib - 0.58) * 0.75);
}

export const paintRadiatorTop = (): Paint => plain("█", CAST_IRON, 0.95);

const BURNERS = [-0.15, 0.15];

/* Four burners. x and y are measured from the middle of the stove. */
export function paintStoveTop(x: number, y: number): Paint {
  const isBurner = BURNERS.some((burnerX) => {
    return BURNERS.some((burnerY) => {
      const fromMiddle = Math.hypot(x - burnerX, y - burnerY);
      return fromMiddle < 0.1 && fromMiddle > 0.045;
    });
  });
  return isBurner ? plain("█", BLACK, 1) : plain("█", ENAMEL, 0.9);
}

/* Four knobs, and an oven with a window. */
export function paintStove(across: number, aboveFloor: number, isFront: boolean): Paint {
  if (aboveFloor < 0.03) return plain("█", BLACK, 0.8);
  if (aboveFloor > STOVE_HEIGHT - 0.02) return plain("█", BLACK, 1);
  if (!isFront) return plain("█", ENAMEL, 0.62);
  const isKnobRow = aboveFloor > 0.255 && aboveFloor < 0.285;
  const isKnob = isKnobRow && across > 0.12 && across < 0.92 && (across * 5 + 0.25) % 1 < 0.35;
  if (isKnob) return plain("█", BLACK, 1);
  const isOven = across > 0.14 && across < 0.86 && aboveFloor > 0.07 && aboveFloor < 0.22;
  if (!isOven) return plain("█", ENAMEL, 0.82);
  const isWindow = across > 0.24 && across < 0.76 && aboveFloor > 0.1 && aboveFloor < 0.17;
  return isWindow ? plain("█", BLACK, 1) : plain("█", ENAMEL, 0.6);
}
