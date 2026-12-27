/* How a look goes through the picture of a body: step by step until it meets somebody. See bodyPictureView.ts. */

import { BLOCK, EMPTY, SPOT, type BodyPicture, type Extent, type Layer, type PictureSize } from "./bodyPictures";

/* How far a look moves in one step, in tiles. */
export const STEP = 0.016;
export const NEAREST = 0.12;
/* A look that is nearly parallel to the picture never gets into it. */
export const TOO_FLAT = -0.012;

/* Between the front of it and its back. Nothing is so thin that a look could step over it. */
function isInside({ front, thick }: Layer, number: number, reached: number): boolean {
  if (number === 0) return false;
  const depth = front[number - 1];
  return reached <= depth && reached >= depth - Math.max(thick[number - 1], STEP * 1.2);
}

/* How far it is to where something that starts here, and changes this much per tile, gets to one of two limits. */
function untilLimit(value: number, change: number, low: number, high: number): number {
  if (change === 0) return Infinity;
  return ((change > 0 ? high : low) - value) / change;
}

/* The same, but to where it gets in between them. */
function untilInside(value: number, change: number, low: number, high: number): number {
  if (value >= low && value <= high) return 0;
  const distance = ((value < low ? low : high) - value) / change;
  return distance >= 0 ? distance : Infinity;
}

export const BLOCK_SIZE = BLOCK * SPOT;

/* A look on its way through the picture, in tiles from its left edge, from the floor, and towards whoever took it.
   There is only one of these, because making a new one for every cell would keep the computer busy. */
export const ray = { across: 0, up: 0, towards: 0, perAcross: 0, perUp: 0, perTowards: 0, pace: 0 };

/* What a look has met: in front or behind that, which one of all the spots in there, and how far away it was. */
export const found = { layer: 0, at: 0, distance: 0 };

/* Goes along the ray until it meets somebody. */
export function meets({ layers, size }: Album, begins: number, furthest: number): boolean {
  const { across, up, towards, perAcross, perUp, perTowards, pace } = ray;
  const { columns, rows, blocks } = size;
  const [first, second] = layers;
  const { tops, left, bottom, wide } = first;
  let distance = begins;
  while (distance < furthest) {
    const acrossNow = across + perAcross * distance;
    const upNow = up + perUp * distance;
    const towardsNow = towards + perTowards * distance;
    const column = Math.max(0, Math.min(columns - 1, (acrossNow / SPOT) | 0));
    const row = Math.max(0, Math.min(rows - 1, (upNow / SPOT) | 0));
    const top = tops[((row / BLOCK) | 0) * blocks + ((column / BLOCK) | 0)];
    if (towardsNow > top) {
      /* Nothing here comes out that far. On to where it does, or to the next block. */
      const leap = Math.min(
        top === EMPTY ? Infinity : (top - towardsNow) / perTowards,
        untilLimit(acrossNow % BLOCK_SIZE, perAcross, 0, BLOCK_SIZE),
        untilLimit(upNow % BLOCK_SIZE, perUp, 0, BLOCK_SIZE),
      );
      distance += Math.max(pace, leap);
      continue;
    }
    const spot = (row - bottom) * wide + column - left;
    const isInFirst = isInside(first, first.numbers[spot], towardsNow);
    if (isInFirst || isInside(second, second.numbers[spot], towardsNow)) {
      found.layer = isInFirst ? 0 : 1;
      found.at = (isInFirst ? first : second).numbers[spot] - 1;
      found.distance = distance;
      return true;
    }
    distance += pace;
  }
  return false;
}

export interface Album {
  layers: BodyPicture["layers"];
  size: PictureSize;
}

/* ---------- many looks at once ---------- */

/* Most looks at somebody close by go past an arm, or between two legs. So first one of them goes ahead for a whole
   group of cells, and looks for a body that is one block fatter on every side. Where that one doesn't meet anybody,
   none of the others will. And where it does, the others don't have to start any earlier. */
export const GROUP_SIZES = [8, 4];

const fatterBodies = new WeakMap<Layer, Float32Array>();

/* The same list as tops, but every block also knows about the ones around it. */
export function fatterTopsOf(layer: Layer, blocks: number): Float32Array {
  const known = fatterBodies.get(layer);
  if (known) return known;
  const { tops } = layer;
  const rows = tops.length / blocks;
  const fatter = tops.map((_, index) => {
    const [column, row] = [index % blocks, Math.floor(index / blocks)];
    let top = EMPTY;
    for (let y = Math.max(0, row - 1); y <= Math.min(rows - 1, row + 1); y++) {
      for (let x = Math.max(0, column - 1); x <= Math.min(blocks - 1, column + 1); x++) {
        top = Math.max(top, tops[y * blocks + x]);
      }
    }
    return top;
  });
  fatterBodies.set(layer, fatter);
  return fatter;
}

/* How far the ray gets before anybody in its group could meet something, or Infinity. slack: how much further the
   others can already have come. */
export function goAhead({ blocks }: PictureSize, fatter: Float32Array, begins: number, furthest: number, slack: number) {
  const { across, up, towards, perAcross, perUp, perTowards, pace } = ray;
  const rows = fatter.length / blocks;
  let distance = begins;
  while (distance < furthest) {
    const acrossNow = across + perAcross * distance;
    const upNow = up + perUp * distance;
    const towardsNow = towards + perTowards * distance - slack;
    const column = Math.max(0, Math.min(blocks - 1, Math.floor(acrossNow / BLOCK_SIZE)));
    const row = Math.max(0, Math.min(rows - 1, Math.floor(upNow / BLOCK_SIZE)));
    const top = fatter[row * blocks + column];
    if (towardsNow <= top) return distance - pace;
    const untilTop = top === EMPTY ? Infinity : (top - towardsNow) / perTowards;
    distance += Math.max(pace, Math.min(untilTop, untilNext(acrossNow, perAcross), untilNext(upNow, perUp)));
  }
  return Infinity;
}

/* To the edge of a block. Also for places that are left of the picture, or under it. */
function untilNext(value: number, change: number): number {
  return untilLimit(value - Math.floor(value / BLOCK_SIZE) * BLOCK_SIZE, change, 0, BLOCK_SIZE);
}

/* Where a look comes into the part of the picture with somebody in it, and where it leaves that again. */
export const span = { begins: 0, leaves: 0 };

export function findSpan(across: number, up: number, extent: Extent, margin: number) {
  const { towards, perAcross, perUp, perTowards } = ray;
  const { left, right, bottom, top, near, far } = extent;
  span.leaves = Math.min(
    (far - margin - towards) / perTowards,
    untilLimit(across, perAcross, left - margin, right + margin),
    untilLimit(up, perUp, bottom - margin, top + margin),
  );
  span.begins = Math.max(
    NEAREST,
    (near + margin - towards) / perTowards,
    untilInside(across, perAcross, left - margin, right + margin),
    untilInside(up, perUp, bottom - margin, top + margin),
  );
}
