/* How floors can be above each other, although every tile of a level only has one height.

   Every storey is a layer with the same plan, and on the map the layers lie next to each other: the higher
   the storey, the further south. Halfway up the stairs there is a line, the seam. Whoever crosses it comes
   out at the same spot in the next layer, and so does everything they see. All heights stay as they are, so
   from the inside it is one staircase that goes round and round. */

import type { Level } from "./level";
import { seenFromStorey, storeyOf } from "./storeys";
import type { Point } from "./types";

/* Everything in this file also works on the fourth floor, where the storeys have holes instead of stairs. */
type Layers = Pick<Level, "seam" | "storeys">;

export interface Seam {
  /* The seam runs along the north side of this tile, in every layer. */
  column: number;
  row: number;
  /* From one layer to the next, in rows. */
  pitch: number;
}

/* How many rows something moves along when it goes from one row to the next in this column. 0 if there is no
   seam in between. North is up the stairs, south is down. */
export function shiftAtSeam(seam: Seam | null, column: number, fromRow: number, toRow: number): number {
  if (!seam || column !== seam.column || fromRow === toRow) return 0;
  const isSeamRow = (row: number) => (row - seam.row) % seam.pitch === 0;
  if (toRow === fromRow - 1 && isSeamRow(fromRow)) return seam.pitch;
  if (toRow === fromRow + 1 && isSeamRow(toRow)) return -seam.pitch;
  return 0;
}

/* The same for something that isn't exactly on a tile. */
export function shiftOnTheWay(seam: Seam | null, x: number, fromY: number, toY: number): number {
  if (!seam) return 0;
  return shiftAtSeam(seam, Math.floor(x), Math.floor(fromY), Math.floor(toY));
}

/* ---------- on both sides of a seam ---------- */

export const layerOf = ({ pitch }: Seam, y: number) => Math.floor(y / pitch);

/* On the stairs. Anything higher or lower than this is really on another storey. */
const SAME_FLIGHT = 1.8;

/* Two of them on the half landing can stand next to each other, with the seam in between, and then they are
   far apart on the map. This is where the target is for the viewer. The rest of the time it's just the
   target itself. Without a height it counts as just as high. */
export function placeSeenFrom(
  { seam, storeys }: Layers,
  viewer: Point & { z?: number },
  target: Point & { z?: number },
): Point {
  if (storeys) return seenFromStorey({ storeys }, viewer, target);
  if (!seam) return target;
  const layers = layerOf(seam, target.y) - layerOf(seam, viewer.y);
  const heightDifference = Math.abs((target.z ?? 0) - (viewer.z ?? target.z ?? 0));
  if (Math.abs(layers) !== 1 || heightDifference > SAME_FLIGHT) return target;
  return { x: target.x, y: target.y - layers * seam.pitch };
}

/* ---------- sound in a stairwell ---------- */

/* Concrete carries sound very well. One storey is as loud as this many tiles further away. */
const TILES_PER_STOREY = 3.5;

function layersFrom({ seam, storeys }: Layers, listener: Point, source: Point): number {
  if (storeys) return storeyOf({ storeys }, source) - storeyOf({ storeys }, listener);
  return seam ? layerOf(seam, source.y) - layerOf(seam, listener.y) : 0;
}

/* Where a sound comes from, on the storey of whoever hears it, and how far away it seems to be. */
export function heardFrom({ seam, storeys }: Layers, listener: Point, source: Point) {
  const layers = layersFrom({ seam, storeys }, listener, source);
  const pitch = seam?.pitch ?? storeys?.pitch ?? 0;
  const place = { x: source.x, y: source.y - layers * pitch };
  const distance = Math.hypot(place.x - listener.x, place.y - listener.y);
  return { place, distance: distance + Math.abs(layers) * TILES_PER_STOREY };
}
