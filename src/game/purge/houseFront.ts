/* The apartment blocks from the outside. Every entrance has four columns of apartments around it, in the same order
   as the doors on the stairs. Where the light is on, somebody answers. */

import { isLengthways, SECTION_WIDTH, sizeOfHouse } from "./blocks";
import { flatAt, stairwellOf } from "./flats";
import { paintDoorway, paintHallBeyond, type DoorwayRay } from "./frontDoor";
import { frontDoorAngle } from "./passage";
import { isOnDigit } from "./pixelDigits";
import type { Color } from "./screen";
import type { Estate, Flat, Game, House, Point } from "./types";
import { hashTile, plain, type Paint } from "./walls";
import { FLATS } from "./specialConfig";

const PANEL: Color = [150, 150, 152];
const FRAME: Color = [204, 204, 200];
const DARK_GLASS: Color = [40, 52, 74];
const KITCHEN_LIGHT: Color = [255, 206, 120];
const TELEVISION_LIGHT: Color = [116, 168, 255];
const LAMP_LIGHT: Color = [255, 226, 168];
const DOOR: Color = [94, 66, 48];
const SHADOW: Color = [26, 20, 22];
const ROBOT_EYE: Color = [255, 52, 40];
/* One for every house, so they can be told apart. */
export const HOUSE_COLORS: Color[] = [
  [84, 132, 178],
  [196, 146, 66],
  [94, 150, 108],
  [184, 96, 88],
  [132, 112, 172],
  [84, 156, 164],
];
const CURTAINS: Color[] = [
  [214, 128, 72],
  [196, 92, 84],
  [150, 156, 84],
];

/* Which apartment every column of windows belongs to, around one entrance. Null is a panel without windows, and in
   the middle are the stairs. */
const COLUMNS = [
  { side: 0, isKitchen: false },
  { side: 0, isKitchen: true },
  { side: 1, isKitchen: true },
  null,
  null,
  null,
  { side: 2, isKitchen: true },
  { side: 3, isKitchen: true },
  { side: 3, isKitchen: false },
];
/* The front door, and the windows of the stairs above it. */
const STAIRS_COLUMN = 4;
/* The number of the house is painted on the panels. */
const NUMBER_STOREYS = [1, 7];

export interface HouseFace {
  house: number;
  isFront: boolean;
  /* The other long side. */
  isBack: boolean;
  /* Counted from the left, for somebody who looks at it. */
  column: number;
}

/* The houses that are standing in this level. */
export function estateOf({ panelki, morning }: Pick<Game, "panelki" | "morning">): Estate {
  return panelki ?? morning!.estate;
}

function houseAt({ houses }: Estate, tileX: number, tileY: number): House {
  return houses.find((house) => {
    const { left, top } = house;
    const { width, depth } = sizeOfHouse(house);
    const isInWidth = tileX >= left && tileX < left + width;
    return isInWidth && tileY >= top && tileY < top + depth;
  })!;
}

/* direction is the way somebody looks at it. */
export function faceOf(estate: Estate, tile: Point, direction: Point, isNorthOrSouth: boolean): HouseFace {
  const house = houseAt(estate, tile.x, tile.y);
  const { width, depth } = sizeOfHouse(house);
  const fromWest = tile.x - house.left;
  const fromNorth = tile.y - house.top;
  const faces: Record<House["front"], number> = {
    south: fromWest,
    north: width - 1 - fromWest,
    west: fromNorth,
    east: depth - 1 - fromNorth,
  };
  const lengthwaysFace = direction.y < 0 ? "south" : "north";
  const crosswaysFace = direction.x > 0 ? "west" : "east";
  const face = isNorthOrSouth ? lengthwaysFace : crosswaysFace;
  const isLong = isLengthways(face) === isLengthways(house.front);
  const isFront = face === house.front;
  return { house: house.number, isFront, isBack: isLong && !isFront, column: faces[face] };
}

/* across runs from 0 to 1 over a tile, belowTop is measured from the roof. */
export function paintHouseFront(
  estate: Estate,
  face: HouseFace,
  across: number,
  belowTop: number,
  time: number,
): Paint {
  const fromTop = Math.floor(belowTop / FLATS.floorHeight);
  const storey = FLATS.floors - 1 - fromTop;
  const down = (belowTop % FLATS.floorHeight) / FLATS.floorHeight;
  if (face.isBack) return paintBack(face, across, down, storey);
  if (!face.isFront) return paintSide(face, across, down, storey);
  if (storey < 0) return plain("█", PANEL, 0.4);

  const entrance = Math.floor(face.column / SECTION_WIDTH);
  const column = face.column % SECTION_WIDTH;
  const isGroundFloor = storey === 0;
  if (isGroundFloor && column === STAIRS_COLUMN) return paintFrontDoor(across, down);
  /* Where two parts of the house meet, there is a gap. */
  const isGap = column === 0 && entrance > 0 && across < 0.09;
  if (isGap) return plain("█", PANEL, 0.25);
  const isJoint = across < 0.03 || down < 0.03;
  if (isJoint) return plain("█", PANEL, 0.42);

  if (column === STAIRS_COLUMN) return paintStairWindow(across, down);
  const window = COLUMNS[column];
  if (!window && isGroundFloor) {
    const isRightOfDoor = column === STAIRS_COLUMN + 1;
    const intercom = isRightOfDoor ? paintIntercom(across, down, time) : null;
    return intercom ?? paintEntranceNumber(face.house, entrance, across, down);
  }
  if (!window) return paintStripes(face.house, across, down, storey);
  const flat = flatAt(estate, stairwellOf({ house: face.house, entrance }), storey, window.side);
  return paintWindow(flat, window.isKitchen, across, down, time);
}

/* Between two floors, because that's where the stairs turn. There is never a light in it: only people have lights. */
function paintStairWindow(across: number, down: number): Paint {
  const isWindow = across > 0.16 && across < 0.84 && down > 0.58 && down < 0.98;
  if (!isWindow) return plain("█", PANEL, 0.56);
  const isEdge = across < 0.21 || across > 0.79 || down < 0.62 || down > 0.94;
  if (isEdge || Math.abs(across - 0.5) < 0.02) return plain("█", FRAME, 0.7);
  const isReflection = (across + down) % 0.5 < 0.08;
  return plain("█", DARK_GLASS, isReflection ? 0.75 : 0.5);
}

/* The colour of the house, with its number. */
function paintStripes(house: number, across: number, down: number, storey: number): Paint {
  const color = HOUSE_COLORS[house];
  if (NUMBER_STOREYS.includes(storey)) {
    const isNumber = isOnDigit(house + 1, (across - 0.16) / 0.68, (down - 0.12) / 0.76);
    return isNumber ? plain("█", FRAME, 1.05) : plain("█", color, 0.42);
  }
  const isGroove = (across * 5) % 1 < 0.22;
  return plain("█", color, isGroove ? 0.45 : 0.75);
}

/* A steel box with twelve buttons and a small light. BESIDE_THE_DOOR in intercom.ts is where it hangs. */
function paintIntercom(across: number, down: number, time: number): Paint | null {
  const x = (across - 0.05) / 0.17;
  const y = (down - 0.46) / 0.19;
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  const isEdge = x < 0.1 || x > 0.9 || y < 0.07 || y > 0.93;
  if (isEdge) return plain("█", SHADOW, 1);
  if (y < 0.3) {
    /* The display. It blinks, or nobody would notice it. */
    const isOn = time % 1.6 < 1;
    return { glyph: "█", color: LAMP_LIGHT, brightness: isOn ? 0.9 : 0.35, glows: true };
  }
  const isButton = (x * 3.6) % 1 > 0.3 && ((y - 0.3) * 6) % 1 > 0.3;
  return plain("█", FRAME, isButton ? 1 : 0.45);
}

/* A white plate next to the door. */
function paintEntranceNumber(house: number, entrance: number, across: number, down: number): Paint {
  const isPlate = across > 0.26 && across < 0.74 && down > 0.36 && down < 0.72;
  if (!isPlate) return paintStripes(house, across, down, 0);
  const isNumber = isOnDigit(entrance + 1, (across - 0.36) / 0.28, (down - 0.4) / 0.28);
  return plain("█", isNumber ? SHADOW : FRAME, 1);
}

/* The windows to the street. The bedrooms are there, and everybody who is awake is in the kitchen. */
function paintBack({ house, column }: HouseFace, across: number, down: number, storey: number): Paint {
  if (across < 0.03 || down < 0.03 || storey < 0) return plain("█", PANEL, 0.38);
  const position = column % SECTION_WIDTH;
  if (position === STAIRS_COLUMN) return paintStripes(house, across, down, storey);
  const { left, right, top, bottom } = WINDOW;
  const isWindow = across > left && across < right && down > top && down < bottom;
  if (!isWindow) return plain("█", PANEL, 0.6);
  const isEdge = across < left + 0.05 || across > right - 0.05 || down < top + 0.05 || down > bottom - 0.05;
  return isEdge ? plain("█", FRAME, 0.7) : plain("█", DARK_GLASS, 0.7);
}

function paintSide({ house, column }: HouseFace, across: number, down: number, storey: number): Paint {
  if (across < 0.03 || down < 0.03) return plain("█", PANEL, 0.38);
  const isMiddle = column === 1 || column === 2;
  if (!isMiddle || storey < 0) return plain("█", PANEL, 0.58);
  /* Two panels wide and two floors high. */
  const isNumberHigh = storey === 7 || storey === 6;
  if (isNumberHigh) {
    const x = (column - 1 + across) / 2;
    const y = (7 - storey + down) / 2;
    const isNumber = isOnDigit(house + 1, (x - 0.2) / 0.6, (y - 0.05) / 0.9);
    if (isNumber) return plain("█", HOUSE_COLORS[house], 0.85);
  }
  return plain("█", PANEL, 0.58);
}

/* ---------- somebody goes in ---------- */

/* As a share of a floor, seen from above. */
const DOOR_TOP = 0.32;

interface OpenEntrance {
  house: number;
  angle: number;
}

/* Null unless the player is going in right here. */
export function openEntrance(game: Game, { house, column }: HouseFace): OpenEntrance | null {
  const angle = frontDoorAngle(game);
  const goal = game.passage?.goal;
  const isDoor = column % SECTION_WIDTH === STAIRS_COLUMN;
  if (angle === 0 || goal?.type !== "stairwell" || !isDoor) return null;
  const entrance = Math.floor(column / SECTION_WIDTH);
  return stairwellOf({ house, entrance }) === goal.stairwell ? { house, angle } : null;
}

/* Null where there is only wall. */
export function paintOpenEntrance(ray: DoorwayRay, { house, angle }: OpenEntrance, roof: number): Paint | null {
  return paintDoorway(ray, {
    angle,
    floor: roof - FLATS.floors * FLATS.floorHeight,
    doorHeight: (1 - DOOR_TOP) * FLATS.floorHeight,
    paintLeaf: (across, aboveFloor) => paintFrontDoor(across, 1 - aboveFloor / FLATS.floorHeight),
    paintBeyond: (aboveFloor) => paintHallBeyond(HOUSE_COLORS[house], aboveFloor),
  });
}

/* A wooden door with a small window, and a lamp over it. */
function paintFrontDoor(across: number, down: number): Paint {
  const isLamp = down > 0.06 && down < 0.13 && across > 0.36 && across < 0.64;
  if (isLamp) return { glyph: "█", color: LAMP_LIGHT, brightness: 1, glows: true };
  const isRoof = down > 0.17 && down < 0.24;
  if (isRoof) return plain("█", PANEL, 0.95);
  const isDoor = across > 0.17 && across < 0.83 && down > DOOR_TOP;
  if (!isDoor) return plain("█", PANEL, 0.6);
  const isGlass = across > 0.3 && across < 0.7 && down > 0.42 && down < 0.6;
  if (isGlass) return { glyph: "█", color: KITCHEN_LIGHT, brightness: 0.6, glows: true };
  const isGap = Math.abs(across - 0.5) < 0.02 || across < 0.2 || across > 0.8;
  if (isGap) return plain("█", SHADOW, 0.9);
  const isHandle = across > 0.54 && across < 0.6 && down > 0.66 && down < 0.76;
  return plain("█", isHandle ? FRAME : DOOR, 0.95);
}

const WINDOW = { left: 0.2, right: 0.8, top: 0.2, bottom: 0.68 };

function paintWindow(flat: Flat, isKitchen: boolean, across: number, down: number, time: number): Paint {
  const isBalcony = !isKitchen && down > 0.7;
  if (isBalcony) return paintBalcony(flat.house, across, down);
  const { left, right, top, bottom } = WINDOW;
  const isWindow = across > left && across < right && down > top && down < bottom;
  if (!isWindow) return plain("█", PANEL, 0.7);
  const isEdge = across < left + 0.05 || across > right - 0.05 || down < top + 0.05 || down > bottom - 0.05;
  const isBar = Math.abs(across - 0.62) < 0.02;
  if (isEdge || isBar) return plain("█", FRAME, 0.85);
  if (!flat.isLit) return paintDarkGlass(flat, isKitchen, across, down, time);
  return isKitchen ? paintKitchenWindow(flat, across, down, time) : paintRoomWindow(flat, down, time);
}

function paintBalcony(house: number, across: number, down: number): Paint {
  if (down < 0.74) return plain("█", FRAME, 0.7);
  const isGap = (across * 8) % 1 < 0.2;
  return plain("█", HOUSE_COLORS[house], isGap ? 0.25 : 0.55);
}

/* Nobody is home. But robots have a lamp that never goes out completely. */
function paintDarkGlass(flat: Flat, isKitchen: boolean, across: number, down: number, time: number): Paint {
  const isEye = Math.abs(across - 0.4) < 0.045 && Math.abs(down - 0.5) < 0.03;
  if (flat.kind === "robots" && isKitchen && isEye && flat.door === "shut") {
    const glow = 0.45 + Math.sin(time * 0.9 + flat.storey) * 0.4;
    return { glyph: "█", color: ROBOT_EYE, brightness: glow, glows: true };
  }
  const isReflection = (across + down) % 0.5 < 0.08;
  return plain("█", DARK_GLASS, isReflection ? 0.95 : 0.7);
}

function paintKitchenWindow(flat: Flat, across: number, down: number, time: number): Paint {
  if (flat.kind === "home" && isSilhouette(across, down, time)) return plain("█", SHADOW, 1);
  const curtain = CURTAINS[hashTile(flat.house * 31 + flat.storey, flat.side) % CURTAINS.length];
  const isCurtain = across < 0.33 || down < 0.31;
  const color = isCurtain ? curtain : KITCHEN_LIGHT;
  return { glyph: "█", color, brightness: 1, glows: true };
}

/* The rooms next to the kitchen. The television is blue, and changes slowly. */
function paintRoomWindow(flat: Flat, down: number, time: number): Paint {
  if (flat.neighbour === "television") {
    const glow = 0.62 + Math.sin(time * 1.7) * 0.16 + Math.sin(time * 2.9) * 0.1;
    return { glyph: "█", color: TELEVISION_LIGHT, brightness: glow, glows: true };
  }
  const curtain = CURTAINS[hashTile(flat.storey, flat.house * 7 + flat.side) % CURTAINS.length];
  return { glyph: "█", color: curtain, brightness: 0.6 - down * 0.2, glows: true };
}

/* Now and then somebody stands at the window of the player's own kitchen, and looks out. */
const WATCHES_EVERY = 34;
const WATCHES_FOR = 13;

function isSilhouette(across: number, down: number, time: number): boolean {
  if (time % WATCHES_EVERY > WATCHES_FOR) return false;
  const fromMiddle = Math.abs(across - 0.46);
  const isHead = Math.hypot(fromMiddle / 0.055, (down - 0.41) / 0.055) < 1;
  const isBody = down > 0.47 && fromMiddle < 0.05 + (down - 0.47) * 0.35;
  return isHead || isBody;
}
