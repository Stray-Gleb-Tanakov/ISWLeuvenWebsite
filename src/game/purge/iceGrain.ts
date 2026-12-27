/* The ice around the people: how bumpy it is, where it's cloudy, and where it has cracked. Three small pictures that
   are made once, out of random numbers that are always the same. */

import { hashTile } from "./walls";

/* Spots per tile, and how big the pictures are. They cover two tiles in both directions. */
const PER_TILE = 160;
const SIZE = PER_TILE * 2;

export interface IceGrain {
  /* All three run from 0 to 1. */
  bumps: Float32Array;
  clouds: Float32Array;
  /* 1 is exactly on a crack. */
  cracks: Float32Array;
}

const random = (x: number, y: number, seed: number): number => (hashTile(x + seed * 131, y + seed * 57) % 1024) / 1023;
const smooth = (share: number): number => share * share * (3 - 2 * share);

/* Hills and valleys, about one per step of x and y. */
export function roll(x: number, y: number, seed: number): number {
  const left = Math.floor(x);
  const low = Math.floor(y);
  const shareX = smooth(x - left);
  const shareY = smooth(y - low);
  const below = random(left, low, seed) * (1 - shareX) + random(left + 1, low, seed) * shareX;
  const above = random(left, low + 1, seed) * (1 - shareX) + random(left + 1, low + 1, seed) * shareX;
  return below * (1 - shareY) + above * shareY;
}

/* Where two halves of the ice have moved against each other: along the line where the hills cross their middle. */
function crackAt(x: number, y: number, size: number, seed: number): number {
  const bend = roll(x * size * 0.6, y * size * 0.6, seed + 5) * 1.4;
  const height = roll(x * size + bend, y * size * 0.7 - bend, seed) - 0.5;
  /* They don't run all the way through. */
  const isThere = smooth(Math.min(1, Math.max(0, roll(x * size * 0.8 + 9, y * size * 0.8, seed + 8) * 2.4 - 0.7)));
  return Math.max(0, 1 - Math.abs(height) * 9) * isThere;
}

function makeGrain(): IceGrain {
  const grain: IceGrain = {
    bumps: new Float32Array(SIZE * SIZE),
    clouds: new Float32Array(SIZE * SIZE),
    cracks: new Float32Array(SIZE * SIZE),
  };
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      const x = column / PER_TILE;
      const y = row / PER_TILE;
      const spot = row * SIZE + column;
      const wide = roll(x * 4.3, y * 3.1, 1) * 0.6 + roll(x * 10, y * 7.5, 2) * 0.28;
      grain.bumps[spot] = wide + roll(x * 25, y * 19, 3) * 0.12;
      /* Water freezes from the outside in, so the clouds hang down in veils. */
      const veil = roll(x * 5.2 + roll(x * 2, y * 2, 6) * 2, y * 1.7, 4) * 0.6 + roll(x * 13, y * 4.4, 5) * 0.4;
      grain.clouds[spot] = smooth(Math.min(1, Math.max(0, veil * 1.9 - 0.5)));
      const deep = crackAt(x, y, 2.1, 20);
      const fine = crackAt(x + 3, y + 1, 4.6, 40) * 0.7;
      grain.cracks[spot] = Math.max(deep, fine);
    }
  }
  return grain;
}

let grain: IceGrain | null = null;

export function iceGrain(): IceGrain {
  grain ??= makeGrain();
  return grain;
}

/* The closest spot, for things that are never seen from close by. The pictures are two tiles wide, and then they start
   again, the other way around so that there is no edge. */
export function repeatedGrainAt(picture: Float32Array, along: number, up: number): number {
  const column = Math.floor(along * PER_TILE) & (2 * SIZE - 1);
  const row = Math.floor(up * PER_TILE) & (2 * SIZE - 1);
  const mirroredColumn = column < SIZE ? column : 2 * SIZE - 1 - column;
  const mirroredRow = row < SIZE ? row : 2 * SIZE - 1 - row;
  return picture[mirroredRow * SIZE + mirroredColumn];
}

/* Between the spots, so that nobody can see them. x from -1 to 1, z from 0 to 2. */
export function grainAt(picture: Float32Array, x: number, z: number): number {
  const column = Math.max(0, Math.min(SIZE - 1.001, (x + 1) * PER_TILE));
  const row = Math.max(0, Math.min(SIZE - 1.001, z * PER_TILE));
  const left = column | 0;
  const low = row | 0;
  const shareX = column - left;
  const shareZ = row - low;
  const spot = low * SIZE + left;
  const below = picture[spot] * (1 - shareX) + picture[spot + 1] * shareX;
  const above = picture[spot + SIZE] * (1 - shareX) + picture[spot + SIZE + 1] * shareX;
  return below * (1 - shareZ) + above * shareZ;
}
