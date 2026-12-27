/* What the fourth floor is made of: white tiles in the laboratories, worn linoleum, and moss over everything that
   nobody has cleaned since. */

import { grainAt, iceGrain, repeatedGrainAt } from "./iceGrain";
import type { Color } from "./screen";
import { hashTile, plain, type Paint } from "./walls";

/* Per tile of the level. */
export interface LabLook {
  /* How much grows there, from 0 to 1. */
  moss: Float32Array;
  /* 1 where the walls are tiled. */
  tiled: Float32Array;
  /* How much of the violet light over the seedlings gets there, from 0 to 1. */
  violet: Float32Array;
}

const TILE_WHITE: Color = [168, 176, 164];
const GROUT: Color = [70, 74, 62];
const MORTAR: Color = [92, 84, 70];
const BORDER: Color = [44, 78, 62];
const PLASTER: Color = [136, 146, 122];
const LINOLEUM: Color[] = [
  [96, 104, 88],
  [74, 84, 72],
];
const WET: Color = [40, 48, 44];

/* The pictures are two tiles wide, and then they start again, the other way around so that there is no edge. */
function mirrored(value: number): number {
  const place = value - 4 * Math.floor(value / 4);
  return place > 2 ? 4 - place : place;
}

const cloudsAt = (along: number, up: number): number => grainAt(iceGrain().clouds, mirrored(along) - 1, mirrored(up));
const bumpsAt = (along: number, up: number): number => grainAt(iceGrain().bumps, mirrored(along) - 1, mirrored(up));

/* ---------- walls ---------- */

const PER_TILE = 9;
const TILED_UP_TO = 1.12;

/* along runs through the whole level, so that neighbours fit together. up is above the floor of the room. */
export function paintLabWall(along: number, up: number): Paint {
  const worn = bumpsAt(along * 0.7, up * 0.7 + 0.3);
  if (up > TILED_UP_TO + 0.07) {
    const isPeeled = worn > 0.63;
    return plain("█", isPeeled ? MORTAR : PLASTER, isPeeled ? 0.42 : 0.34 + worn * 0.24);
  }
  if (up > TILED_UP_TO) return plain("█", BORDER, 0.62);
  const column = Math.floor(along * PER_TILE);
  const row = Math.floor(up * PER_TILE);
  const inTile = { x: along * PER_TILE - column, y: up * PER_TILE - row };
  const hash = hashTile(column + 400, row + 90);
  if (inTile.x < 0.1 || inTile.y < 0.1) return plain("█", GROUT, 0.5);
  /* Some have come off, most of them low down. */
  if (hash % 100 < 3 + (1 - up) * 5) return plain("█", MORTAR, 0.36 + (hash % 7) * 0.02);
  const isCracked = hash % 13 === 0 && Math.abs(inTile.x - inTile.y * 0.7 - 0.2) < 0.06;
  if (isCracked) return plain("█", GROUT, 0.6);
  const shine = inTile.x < 0.28 && inTile.y > 0.75 ? 0.12 : 0;
  const dirt = Math.max(0, 0.5 - up) * 0.3 + (1 - worn) * 0.14;
  return plain("█", TILE_WHITE, 0.66 + (hash % 9) * 0.012 + shine - dirt);
}

/* ---------- the floor ---------- */

export function paintLabFloor(x: number, y: number, distance: number): Paint {
  const column = Math.floor(x * 2);
  const row = Math.floor(y * 2);
  const inTile = { x: x * 2 - column, y: y * 2 - row };
  const seam = 0.03 + distance * 0.008;
  const worn = bumpsAt(x * 0.6, y * 0.6);
  const puddle = cloudsAt(x * 0.45 + 0.7, y * 0.45);
  if (puddle > 0.86) return plain("█", WET, 0.55 + bumpsAt(x * 1.9, y * 1.9) * 0.4);
  if (inTile.x < seam || inTile.y < seam) return plain("█", LINOLEUM[1], 0.3);
  const color = LINOLEUM[Math.abs(column + row) % 2];
  const isTorn = hashTile(column + 70, row + 31) % 41 === 0;
  return plain("█", isTorn ? MORTAR : color, (isTorn ? 0.3 : 0.4) + worn * 0.26);
}

/* ---------- the ceiling ---------- */

const PLATE: Color = [112, 116, 104];
const HOLLOW: Color = [22, 24, 22];
const RUST: Color = [112, 78, 48];

/* Plates in a frame, with brown rings from the water that comes from above. Some plates have come down. */
export function paintLabCeiling(x: number, y: number, isLit: boolean): Paint {
  const column = Math.floor(x * 1.5);
  const row = Math.floor(y * 1.5);
  const inPlate = { x: x * 1.5 - column, y: y * 1.5 - row };
  const hash = hashTile(column + 210, row + 640);
  const isFrame = inPlate.x < 0.045 || inPlate.y < 0.045;
  if (isFrame) return plain("█", RUST, 0.34);
  if (hash % 9 === 0) return plain("█", HOLLOW, 0.5 + bumpsAt(x * 2, y * 2) * 0.5);
  const isLamp = hash % 23 === 1 && Math.abs(inPlate.x - 0.5) < 0.34 && Math.abs(inPlate.y - 0.5) < 0.12;
  if (isLamp) return { glyph: "█", color: TILE_WHITE, brightness: isLit ? 0.75 : 0.3, glows: isLit };
  const wet = cloudsAt(x * 0.5 + 1.1, y * 0.5 + 0.4);
  const isRing = Math.abs(wet - 0.62) < 0.05;
  if (isRing) return plain("█", RUST, 0.42);
  return plain("█", PLATE, 0.3 + bumpsAt(x, y) * 0.16 - Math.max(0, wet - 0.62) * 0.2);
}

/* In a laboratory, two walls in five are still server racks. Nobody told the plants. */
export function hasTiles({ tiled }: LabLook, tile: number, hash: number): boolean {
  return tiled[tile] === 1 && hash % 5 > 1;
}

/* The racks up here were green once. */
export function faded(paint: Paint): Paint {
  if (paint.glows) return paint;
  const [red, green, blue] = paint.color;
  const grey = red * 0.3 + green * 0.5 + blue * 0.2;
  const mix = (part: number) => part + (grey - part) * 0.45;
  return { ...paint, color: [mix(red), mix(green), mix(blue)], brightness: paint.brightness * 0.86 };
}

/* ---------- violet light ---------- */

const VIOLET: Color = [226, 92, 218];

/* In between the middles of four tiles, so that nobody sees the tiles. */
export function violetAt({ violet }: LabLook, width: number, x: number, y: number): number {
  const column = Math.floor(x - 0.5);
  const row = Math.floor(y - 0.5);
  if (column < 0 || row < 0) return 0;
  const at = row * width + column;
  const below = Math.min(at + width, violet.length - 2);
  if (violet[at] + violet[at + 1] + violet[below] + violet[below + 1] === 0) return 0;
  const shareX = x - 0.5 - column;
  const shareY = y - 0.5 - row;
  const upper = violet[at] * (1 - shareX) + violet[at + 1] * shareX;
  const lower = violet[below] * (1 - shareX) + violet[below + 1] * shareX;
  return upper * (1 - shareY) + lower * shareY;
}

export function inViolet(color: Color, amount: number): Color {
  const light = (color[0] * 0.3 + color[1] * 0.5 + color[2] * 0.2) / 170;
  const share = Math.min(0.8, amount * 1.1);
  return [
    color[0] + (VIOLET[0] * light - color[0]) * share,
    color[1] + (VIOLET[1] * light - color[1]) * share,
    color[2] + (VIOLET[2] * light - color[2]) * share,
  ];
}

/* ---------- moss ---------- */

const MOSS: Color[] = [
  [54, 78, 38],
  [70, 92, 42],
  [42, 64, 36],
  [92, 98, 52],
];

/* How far the moss has come at this spot. Less than 0 is bare. It starts low on the walls and in the corners of the
   ceiling. height is above the floor, or null for the floor and the ceiling themselves. */
function mossAt(amount: number, along: number, up: number, height: number | null): number {
  const higherUp = height === null ? 1 : Math.max(1.3 - height * 0.62, (height - 1.9) * 1.1);
  const { clouds, bumps } = iceGrain();
  const most = amount * higherUp - 1 + repeatedGrainAt(clouds, along * 0.8, up * 0.8) * 0.45;
  return most < -MOST_BUMPS ? -1 : most + repeatedGrainAt(bumps, along * 1.7 + 0.4, up * 1.7) * MOST_BUMPS;
}
const MOST_BUMPS = 0.75;
const BARE = -0.02;

function paintMoss(grown: number, along: number, up: number): Paint | null {
  const tuft = hashTile(Math.floor(along * 46) + 900, Math.floor(up * 46) + 300);
  if (grown < 0.03 && tuft % 3 !== 0) return null;
  const color = MOSS[tuft % 11 === 0 ? 3 : tuft % 3];
  return plain("█", color, 0.4 + (tuft % 17) * 0.022 + Math.min(0.2, grown) * 0.6);
}

/* On the floor and on the ceiling. Null where there is none. */
export function mossOn(amount: number, x: number, y: number): Paint | null {
  const grown = mossAt(amount, x, y, null);
  return grown < BARE ? null : paintMoss(grown, x, y);
}

/* Thicker than this, and not even a lamp shines through. */
const THICK_MOSS = 0.16;

/* On a wall, on top of whatever is there. The wall itself is only painted where it can be seen. */
export function overgrow(paintBehind: () => Paint, amount: number, along: number, height: number): Paint {
  const grown = mossAt(amount, along, height, height);
  const moss = grown < BARE ? null : paintMoss(grown, along, height);
  if (moss && grown >= THICK_MOSS) return moss;
  const paint = paintBehind();
  return moss && !paint.glows ? moss : paint;
}
