/* The heating pipe. In the cold north they can't put it under the ground, so it runs above the snow on stands,
   from the boiler house to the people. It's the way from the snow to the courtyard. As long as it's warm,
   nobody freezes next to it. */

import { floorAt, isSolid, type Level, type Pipe } from "./level";
import type { Game, Point, Point3 } from "./types";

const RADIUS = 0.24;
/* From the middle of the pair to the middle of each pipe. */
const BESIDE = 0.25;
/* How far the middle is above the ground. High enough to walk under it. */
const CLEARANCE = 1.12;
const LEAST_CLEARANCE = 0.94;
const PASSES = 3;
const LONGEST_PIECE = 2;
/* Both pipes, and a bit of room next to them. */
const UNDER_THE_PIPE = [
  [0, 0],
  [0.45, 0],
  [-0.45, 0],
  [0, 0.45],
  [0, -0.45],
];
const STAND = 0.09;
/* This close it's warm. */
const WARM_WITHIN = 1.7;

export interface PipePoint extends Point {
  /* The height of the middle. Without it, the pipe follows the ground. */
  z?: number;
  /* No stand, because there is a road or a heap of snow. */
  isFree?: boolean;
}

/* Lays two pipes next to each other along these points. The points have to be on the corners of tiles: that's
   where the stands are, and nobody who walks from tile to tile bumps into them there. */
export function layPipe(level: Level, points: PipePoint[]) {
  const path = followGround(level, pointsInBetween(points));
  path.forEach((point, index) => {
    if (!point.isFree) addStand(level, point);
    const next = path[index + 1];
    if (!next) return;
    for (const side of [-1, 1]) {
      level.pipes.push({ from: beside(path, index, side), to: beside(path, index + 1, side), radius: RADIUS });
    }
  });
}

function pointsInBetween(points: PipePoint[]): PipePoint[] {
  return points.flatMap((from, index) => {
    const to = points[index + 1];
    if (!to) return [from];
    const pieces = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / LONGEST_PIECE));
    const between = Array.from({ length: pieces - 1 }, (_, piece): PipePoint => {
      const share = (piece + 1) / pieces;
      const x = Math.round(from.x + (to.x - from.x) * share);
      const y = Math.round(from.y + (to.y - from.y) * share);
      const isStraight = from.z !== undefined && to.z !== undefined;
      return isStraight ? { x, y, z: from.z! + (to.z! - from.z!) * share, isFree: from.isFree } : { x, y };
    });
    return [from, ...between];
  });
}

/* The highest snow right under both pipes. */
function groundUnder(level: Level, x: number, y: number): number {
  const heights = UNDER_THE_PIPE.map(([offsetX, offsetY]) => {
    const isOpen = !isSolid(level, x + offsetX, y + offsetY);
    return isOpen ? floorAt(level, x + offsetX, y + offsetY) : -Infinity;
  });
  return Math.max(...heights);
}

/* Follows the snow from stand to stand. Where a hill comes too close in between, both ends go up. */
function followGround(level: Level, corners: PipePoint[]): (PipePoint & { z: number })[] {
  const path = corners.map((point) => {
    return { ...point, z: point.z ?? groundUnder(level, point.x, point.y) + CLEARANCE };
  });
  /* In a wall, and at the edge of the map, there is no snow. There it stays as high as it was. */
  path.forEach((point, index) => {
    const isMeasured = Number.isFinite(point.z);
    const neighbour = path[index - 1] ?? path.find(({ z }) => Number.isFinite(z));
    if (!isMeasured) point.z = neighbour?.z ?? CLEARANCE;
  });
  for (let pass = 0; pass < PASSES; pass++) {
    path.slice(1).forEach((to, index) => {
      const from = path[index];
      for (let share = 0; share <= 1; share += 0.125) {
        const x = from.x + (to.x - from.x) * share;
        const y = from.y + (to.y - from.y) * share;
        const tooLow = groundUnder(level, x, y) + LEAST_CLEARANCE - (from.z + (to.z - from.z) * share);
        if (tooLow <= 0) continue;
        if (corners[index].z === undefined) from.z += tooLow;
        if (corners[index + 1].z === undefined) to.z += tooLow;
      }
    });
  }
  return path;
}

/* The middle of one of the two pipes at this point. In a bend it's on the line that cuts the angle in half. */
function beside(path: Required<Pick<PipePoint, "x" | "y" | "z">>[], index: number, side: number): Point3 {
  const { x, y, z } = path[index];
  const before = path[index - 1] ?? path[index];
  const after = path[index + 1] ?? path[index];
  const directionOf = (from: Point, to: Point) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  };
  const first = directionOf(before, path[index]);
  const second = directionOf(path[index], after);
  const alongX = first.x + second.x;
  const alongY = first.y + second.y;
  const length = Math.hypot(alongX, alongY) || 1;
  /* In a sharp bend the outer pipe has further to go. */
  const isBend = index > 0 && index < path.length - 1;
  const stretch = isBend ? Math.min(1.5, 2 / length) : 1;
  const distance = side * BESIDE * stretch;
  return { x: x - (alongY / length) * distance, y: y + (alongX / length) * distance, z };
}

function addStand(level: Level, { x, y, z }: Point3) {
  level.posts.push({ x, y, top: z - RADIUS, radius: STAND });
  level.obstacles.push({ left: x - STAND, right: x + STAND, top: y - STAND, bottom: y + STAND });
}

/* ---------- how warm it is ---------- */

export function distanceToPipe({ pipes }: Level, point: Point): number {
  return Math.min(Infinity, ...pipes.map((pipe) => distanceToPiece(pipe, point)));
}

function distanceToPiece({ from, to }: Pipe, { x, y }: Point): number {
  const alongX = to.x - from.x;
  const alongY = to.y - from.y;
  const length = alongX * alongX + alongY * alongY || 1;
  const share = Math.max(0, Math.min(1, ((x - from.x) * alongX + (y - from.y) * alongY) / length));
  return Math.hypot(x - from.x - alongX * share, y - from.y - alongY * share);
}

/* In the snow somebody has to light the boiler first. In the courtyard the pipe is always warm. */
export function isPipeWarm({ special, snow }: Pick<Game, "special" | "snow">): boolean {
  return special !== "snow" || (snow !== null && snow.poweredAt !== null);
}

export function isAtWarmPipe(game: Game): boolean {
  return isPipeWarm(game) && distanceToPipe(game.level, game.player) < WARM_WITHIN;
}
