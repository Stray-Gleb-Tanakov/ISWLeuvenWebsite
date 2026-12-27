/* The fourth floor has three storeys. A tile of a level has only one floor, so on the map the storeys lie next
   to each other: the lowest one in the north, and every other one a fixed number of rows further south. All
   heights stay as they are. Whoever falls through a hole comes out at the same spot of the storey below, and
   nobody notices that this is somewhere else on the map. The picture goes through holes the same way, see
   world.ts. */

import { surfaceAt, tileIndex, type Level, type Link } from "./level";
import type { Point, Point3 } from "./types";

/* This far below the edge of a hole somebody is on the storey below. Less than that, and they still get a foot on the
   edge. */
const IS_THROUGH = 0.5;

type HasStoreys = Pick<Level, "storeys">;

export const storeyOf = ({ storeys }: HasStoreys, { y }: Point): number => {
  return storeys ? Math.floor(y / storeys.pitch) : 0;
};

/* The height of its floor. */
export const floorOfStorey = ({ storeys }: HasStoreys, storey: number): number => (storeys ? storey * storeys.rise : 0);

export const isHole = (level: Level, x: number, y: number): boolean => surfaceAt(level, x, y) === "hole";

/* On the storey below a hole, right under it. */
export function isUnderHole(level: Level, x: number, y: number): boolean {
  const { storeys } = level;
  return storeys !== null && isHole(level, x, y + storeys.pitch);
}

/* How far something at this height has to move on the map, because it's in a hole. */
export function rowsThroughHole(level: Level, x: number, y: number, z: number): number {
  const { storeys } = level;
  if (!storeys) return 0;
  const storey = storeyOf(level, { x, y });
  if (isHole(level, x, y) && z < floorOfStorey(level, storey) - IS_THROUGH) return -storeys.pitch;
  if (isUnderHole(level, x, y) && z >= floorOfStorey(level, storey + 1) - IS_THROUGH) return storeys.pitch;
  return 0;
}

/* Call this for everything that moves. */
export function changeStorey(level: Level, mover: Point3) {
  mover.y += rowsThroughHole(level, mover.x, mover.y, mover.z);
}

/* Where something is for somebody on another storey: right above or below them, instead of far away on the map. */
export function seenFromStorey(level: HasStoreys, viewer: Point, thing: Point): Point {
  const { storeys } = level;
  if (!storeys) return thing;
  const between = storeyOf(level, thing) - storeyOf(level, viewer);
  return between === 0 ? thing : { x: thing.x, y: thing.y - between * storeys.pitch };
}

/* ---------- ways from one storey to another ---------- */

/* Down through every hole that no air comes out of. */
export function linksThroughHoles(level: Level): Link[] {
  const links: Link[] = [];
  const { storeys, width, height } = level;
  if (!storeys) return links;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const below = y - storeys.pitch;
      if (!isHole(level, x, y) || surfaceAt(level, x, below) === "fan") continue;
      links.push({ from: tileIndex(level, x, y), to: tileIndex(level, x, below), forRobots: true });
    }
  }
  return links;
}
