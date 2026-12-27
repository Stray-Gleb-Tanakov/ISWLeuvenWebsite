/* The lift that never stops, as seen from the hall and from the inside: wooden cabins on two chains, one above the
   other, and the room above them where they turn around. The rules are in paternoster.ts. */

import { isOnText, shapeOfText } from "./cyrillic";
import type { Color } from "./screen";
import { ATTIC, SHAFTS, STOREYS } from "./storeyConfig";
import { hashTile, plain, type Paint } from "./walls";

const WOOD: Color = [142, 88, 48];
const RAIL: Color = [204, 164, 84];
const DARK: Color = [26, 25, 28];
const IRON: Color = [112, 116, 124];
const GREASE: Color = [58, 48, 34];
const ENAMEL: Color = [214, 210, 192];
const RED: Color = [184, 40, 34];
const LAMP: Color = [255, 214, 150];
const BRICK: Color = [92, 62, 52];
const CHALK: Color = [214, 214, 204];

/* ---------- a cabin ---------- */

const WARNING_LINES = ["ЧЕРЕЗ ВЕРХ", "НЕ ЕЗДИТЬ"];
const SIGN = { left: 0.2, right: 0.8, top: 0.92, bottom: 0.66 };
const SIGN_LETTERS = 0.052;

/* Says not to ride over the top. */
function paintWarning(across: number, height: number): Paint | null {
  const { left, right, top, bottom } = SIGN;
  if (across < left || across > right || height < bottom || height > top) return null;
  const isRim = across < left + 0.016 || across > right - 0.016 || height > top - 0.016 || height < bottom + 0.016;
  if (isRim) return plain("█", RED, 0.9);
  for (const [line, text] of WARNING_LINES.entries()) {
    const width = shapeOfText(text) * SIGN_LETTERS;
    const start = 0.5 - width / 2;
    const down = (top - 0.05 - line * 0.1 - height) / SIGN_LETTERS;
    const along = (across - start) / width;
    const isInLine = down >= 0 && down < 1 && along >= 0 && along < 1;
    if (isInLine && isOnText(text, along, down)) return plain("█", RED, 1);
  }
  return plain("█", ENAMEL, 0.92);
}

/* Up is measured from the floor of the cabin. The sign hangs on the wall at the back. */
export function paintCabinWall(across: number, up: number, isBack: boolean): Paint {
  if (up < 0.09) return plain("█", IRON, 0.5);
  const sign = isBack ? paintWarning(across, up) : null;
  if (sign) return sign;
  if (up > 0.37 && up < 0.41) return plain("█", RAIL, 1);
  const board = across * 4;
  const isGap = board % 1 < 0.05 || Math.abs(up - 1.3) < 0.01;
  if (isGap) return plain("█", WOOD, 0.3);
  const grain = Math.sin(board * 9 + Math.sin(up * 5 + Math.floor(board) * 2) * 2.4);
  return plain("█", WOOD, 0.62 + grain * 0.07 + (Math.floor(board) % 2) * 0.05);
}

/* From the hall, when the cabin that is going past isn't level with the floor. Then the one above it or below it can
   be seen as well. up is measured from the floor of the cabin, and can be less than 0. */
export function paintCabinsGoingBy(across: number, up: number, isBack: boolean): Paint {
  const inCabin = up - Math.floor(up / STOREYS.rise) * STOREYS.rise;
  if (inCabin > STOREYS.rise - 0.1) return plain("█", RAIL, 0.75);
  if (inCabin < SHAFTS.cabinHeight) {
    const paint = paintCabinWall(across, inCabin, isBack);
    return { ...paint, brightness: paint.brightness * 0.7 };
  }
  if (inCabin < SHAFTS.cabinHeight + 0.08) return plain("█", IRON, 0.8);
  return paintChains(across, inCabin);
}

function paintChains(across: number, up: number): Paint {
  const fromChain = Math.min(Math.abs(across - 0.14), Math.abs(across - 0.86));
  if (fromChain < 0.035) return plain("█", IRON, (up * 9) % 1 < 0.6 ? 0.95 : 0.35);
  return plain("█", fromChain < 0.1 ? GREASE : DARK, 0.55);
}

export function paintCabinFloor(x: number, y: number): Paint {
  const inTile = { x: x - Math.floor(x), y: y - Math.floor(y) };
  if (inTile.y < 0.07) return plain("█", RAIL, 0.95);
  const isGap = (inTile.y * 5) % 1 < 0.06;
  return plain("█", WOOD, isGap ? 0.22 : 0.42);
}

export function paintCabinCeiling(x: number, y: number): Paint {
  const fromMiddle = Math.hypot(x - Math.floor(x) - 0.5, y - Math.floor(y) - 0.5);
  if (fromMiddle < 0.17) return { glyph: "█", color: LAMP, brightness: 1.05, glows: true };
  return plain("█", fromMiddle < 0.21 ? RAIL : WOOD, 0.5);
}

/* ---------- next to the shafts ---------- */

/* What goes past the open front of a cabin between two storeys. Heights are those of the level. */
export function paintBetweenStoreys(across: number, height: number): Paint {
  const next = Math.round(height / STOREYS.rise);
  const down = (next * STOREYS.rise - 0.04 - height) / 0.3;
  const along = (across - 0.41) / 0.18;
  const isNumber = down >= 0 && down < 1 && along >= 0 && along < 1 && next > 0 && next < STOREYS.count;
  if (isNumber && isOnText(`${next + 1}`, along, down)) return plain("█", ENAMEL, 0.95);
  return paintBricks(across, height);
}

/* An arrow on each side of the number: the cabins on the right go up, and the ones on the left go down. */
function paintArrow(across: number, up: number): Paint | null {
  const isRight = across > 0.5;
  const fromMiddle = Math.abs(across - (isRight ? 0.91 : 0.09));
  const height = (up - 0.66) / 0.24;
  if (height < 0 || height > 1) return null;
  const width = (isRight ? 1 - height : height) * 0.075;
  return fromMiddle < width ? plain("█", RAIL, 1.05) : null;
}

/* On the wall between the two shafts, so nobody has to count. Null beside it. up is above the floor. */
export function paintStoreyNumber(storey: number, across: number, up: number): Paint | null {
  const arrow = paintArrow(across, up);
  if (arrow) return arrow;
  const x = (across - 0.5) / 0.3;
  const y = (up - 0.78) / 0.3;
  if (Math.abs(x) > 1 || Math.abs(y) > 1) return null;
  if (Math.abs(x) > 0.93 || Math.abs(y) > 0.93) return plain("█", RED, 0.85);
  const down = (0.6 - y) / 1.2;
  const along = (x + 0.43) / 0.86;
  const isInside = down >= 0 && down < 1 && along >= 0 && along < 1;
  if (isInside && isOnText(`${storey + 1}`, along, down)) return plain("█", RED, 1);
  return plain("█", ENAMEL, 0.92);
}

/* ---------- where they turn around ---------- */

export const isBehindTheScenes = (row: number): boolean => row >= STOREYS.count * STOREYS.pitch;

interface EngineSpot {
  /* Along the wall, on the map. */
  x: number;
  y: number;
  /* Above the floor the player stands on. */
  up: number;
  isVerticalSide: boolean;
}

/* One wall has the wheel on it that turns the chains. Somebody has written on the other one. */
export function paintEngineRoom({ x, y, up, isVerticalSide }: EngineSpot, time: number): Paint {
  if (!isVerticalSide) return paintBricks(y, up);
  const isInAttic = y > ATTIC.y - 3;
  const isNorth = y < (isInAttic ? ATTIC.y : ATTIC.y - 14) + 0.5;
  if (!isNorth) return paintWheel(x - (SHAFTS.up + SHAFTS.down + 1) / 2, up - 0.85, time) ?? paintBricks(x, up);
  const tally = isInAttic ? paintTally(x, up) : null;
  return tally ?? paintBricks(x, up);
}

function paintBricks(along: number, up: number): Paint {
  const course = Math.floor(up / 0.085);
  const brick = (along + (course % 2) * 0.12) / 0.24;
  const isMortar = (up / 0.085) % 1 < 0.13 || brick - Math.floor(brick) < 0.05;
  const shade = (hashTile(Math.floor(brick) + 90, course + 7) % 100) / 100;
  return plain("█", BRICK, isMortar ? 0.2 : 0.42 + shade * 0.22);
}

const WHEEL = { radius: 1.5, spokes: 7, speed: 0.55 };

/* As big as the room. Null beside it. */
function paintWheel(x: number, up: number, time: number): Paint | null {
  const distance = Math.hypot(x, up);
  if (distance > WHEEL.radius + 0.09) return null;
  const angle = Math.atan2(up, x) + time * WHEEL.speed;
  const tooth = Math.floor((angle / (Math.PI * 2)) * 44);
  if (distance > WHEEL.radius) return tooth % 2 === 0 ? plain("█", IRON, 0.8) : null;
  if (distance > WHEEL.radius - 0.2) return plain("█", IRON, distance > WHEEL.radius - 0.03 ? 0.95 : 0.6);
  if (distance < 0.2) return plain("█", IRON, distance < 0.07 ? 0.3 : 0.9);
  const share = ((angle / (Math.PI * 2)) * WHEEL.spokes) % 1;
  const fromSpoke = Math.min(Math.abs(share), Math.abs(Math.abs(share) - 1)) * distance;
  return fromSpoke < 0.06 ? plain("█", IRON, 0.75) : plain("█", DARK, 0.45);
}

/* Four strokes and one across, as high as an arm can reach. One stroke for every time around. */
function paintTally(along: number, up: number): Paint | null {
  if (up < 0.1 || up > 1.02) return null;
  const row = Math.floor(up / 0.115);
  const inRow = up / 0.115 - row;
  const group = along / 0.17 + (hashTile(row, 3) % 10) / 10;
  const place = group - Math.floor(group);
  const hash = hashTile(Math.floor(group) + 50, row);
  if (hash % 9 === 0 || inRow < 0.14 || inRow > 0.88) return null;
  const lean = (inRow - 0.5) * (((hash >> 3) % 5) - 2) * 0.04;
  const isStroke = [0.14, 0.3, 0.46, 0.62].some((stroke) => Math.abs(place + lean - stroke) < 0.028);
  const isAcross = Math.abs(inRow - 0.5 - (place - 0.38) * 0.7) < 0.055 && place > 0.02 && place < 0.76;
  if (!isStroke && !isAcross) return null;
  return plain("█", CHALK, 0.7 + (hash % 5) * 0.06);
}
