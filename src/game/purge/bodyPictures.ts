/* Bodies made of soft shapes (bodyShapes.ts) are far too slow to work out while somebody is looking. So every pose is
   photographed once from sixteen sides, together with how far away every spot was. That happens
   long before the player gets there (bodiesReady.ts). bodyPhotographer.ts takes them, bodyAlbum.ts keeps
   them, and bodyPictureView.ts puts them into the level.

   A body stands at 0 and looks along y. x goes to the right for whoever stands in front of it, and z up. */

import type { ColorAt } from "./bodyParts";
import type { Distance } from "./bodyShapes";
import type { Vector } from "./model";
import type { Color } from "./screen";

/* What isn't the same on everybody gets its colour later. */
export type Dye = "jacket" | "trousers" | "hair" | "shade" | "lining" | "stain" | "rust" | null;

export interface BodyShape {
  distance: Distance;
  color: Color;
  colorAt?: ColorAt;
  dye: Dye;
  /* If only a part of it has that dye. */
  dyeAt?: (x: number, y: number, z: number) => Dye;
  /* How much it shines, and whether dust stays on it. */
  shine: number;
  /* For something that is black: how bright its edges are, from 0 to 255. It gets no other light. */
  edge?: number;
  isDusty?: boolean;
  /* How far it goes on behind its front, in tiles. */
  thick: number;
  /* A thin wall gets holes when somebody looks at it from an angle. So it's never thinner than this. */
  leastThick?: number;
  /* It's all in this ball. */
  around: { middle: Vector; radius: number };
}

export const SIDES = 16;
/* The size of one spot in a picture, in tiles. */
export const SPOT = 0.01;

/* How big the pictures of a body are, in tiles and in spots. */
export interface PictureSize {
  halfWide: number;
  high: number;
  columns: number;
  rows: number;
  /* How many blocks there are next to each other, see tops. */
  blocks: number;
  /* Whether what's behind something thick matters too, like the other two legs of somebody with four. */
  showsBehind: boolean;
}

/* In spots. */
export const BLOCK = 8;

export function pictureSize(halfWide: number, high: number, showsBehind = false): PictureSize {
  const columns = Math.round((halfWide * 2) / SPOT);
  const blocks = Math.ceil(columns / BLOCK);
  return { halfWide, high, columns, rows: Math.round(high / SPOT), blocks, showsBehind };
}

/* Somebody on two legs. */
export const UPRIGHT = pictureSize(0.6, 1.32);
/* Nothing is there. */
export const EMPTY = -9;
export const DYES: Dye[] = [null, "jacket", "trousers", "hair", "shade", "lining", "stain", "rust"];

/* Where in the picture somebody is, in tiles: across, up, and towards whoever took it. */
export interface Extent {
  left: number;
  right: number;
  bottom: number;
  top: number;
  far: number;
  near: number;
}

export interface BodyPicture {
  /* What somebody sees first, and what is behind that. For most bodies only where it's something thin, like a
     cord. */
  layers: readonly [Layer, Layer];
  extent: Extent;
}

export interface Layer {
  /* Most of a picture is empty. So this has a number for every spot, 0 where nothing is, and everything below only
     exists for the others, in the order of these numbers. The first one is 1. */
  numbers: Uint16Array;
  /* How far it is towards whoever took the picture. */
  front: Float32Array;
  /* How far it goes on behind that. */
  thick: Float32Array;
  /* Its colour with the light already in it, and the number of its dye. Dyed spots are grey. */
  colors: Uint8Array;
  dyes: Uint8Array;
  /* The front of whatever comes out furthest in every block of spots. A look that is still in front of that can
     leap. */
  tops: Float32Array;
  /* Only this part of the picture is kept: where it begins, and how many spots there are next to each other. */
  left: number;
  bottom: number;
  wide: number;
}
