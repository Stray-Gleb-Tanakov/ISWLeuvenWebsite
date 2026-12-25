/* Distances, lines of sight and walking routes on a level. Knows nothing about the game's rules. */

import { ceilingAt, floorAt, isSolid, type Level } from "./level";
import type { Point, Point3 } from "./types";

/* The highest step that can be walked up without jumping. */
export const STEP_HEIGHT = 0.36;
const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const NEIGHBOURS_WITH_DIAGONALS = [...NEIGHBOURS, [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function distanceBetween(from: Point, to: Point): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

export function angleTo(from: Point, to: Point): number {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

/* How steeply to aim at something: 0 is level, 1 is 45 degrees up. */
export function slopeTo(from: Point3, to: Point3): number {
  return (to.z - from.z) / Math.max(0.2, distanceBetween(from, to));
}

/* Brings an angle into the range -PI to PI. */
export function normalizeAngle(angle: number): number {
  let result = angle;
  while (result > Math.PI) result -= Math.PI * 2;
  while (result < -Math.PI) result += Math.PI * 2;
  return result;
}

export function angleDifference(first: number, second: number): number {
  return Math.abs(normalizeAngle(first - second));
}

/* ---------- rays ---------- */

export interface RayHit {
  distance: number;
  tileX: number;
  tileY: number;
  /* What the ray ran into. "nothing" means it reached its maximum distance. */
  surface: "wall" | "floor" | "ceiling" | "nothing";
}

/* Follows a line through the level, tile by tile. slope is how much it rises per tile. */
export function castRay(
  level: Level,
  from: Point3,
  angle: number,
  slope: number,
  maxDistance = 40,
): RayHit {
  const directionX = Math.cos(angle);
  const directionY = Math.sin(angle);
  const stepX = directionX < 0 ? -1 : 1;
  const stepY = directionY < 0 ? -1 : 1;
  const distancePerTileX = Math.abs(1 / (directionX || 1e-9));
  const distancePerTileY = Math.abs(1 / (directionY || 1e-9));

  let tileX = Math.floor(from.x);
  let tileY = Math.floor(from.y);
  let nextX = (directionX < 0 ? from.x - tileX : tileX + 1 - from.x) * distancePerTileX;
  let nextY = (directionY < 0 ? from.y - tileY : tileY + 1 - from.y) * distancePerTileY;
  let entered = 0;

  while (entered < maxDistance) {
    const left = Math.min(nextX, nextY, maxDistance);
    const heightOnLeaving = from.z + slope * left;
    const floor = floorAt(level, tileX, tileY);
    const ceiling = ceilingAt(level, tileX, tileY);
    if (heightOnLeaving < floor) {
      const distance = Math.max(entered, (floor - from.z) / slope);
      return { distance, tileX, tileY, surface: "floor" };
    }
    if (heightOnLeaving > ceiling) {
      const distance = Math.max(entered, (ceiling - from.z) / slope);
      return { distance, tileX, tileY, surface: "ceiling" };
    }

    entered = left;
    if (nextX < nextY) {
      nextX += distancePerTileX;
      tileX += stepX;
    } else {
      nextY += distancePerTileY;
      tileY += stepY;
    }
    const isBlocked =
      isSolid(level, tileX, tileY) ||
      heightOnLeaving < floorAt(level, tileX, tileY) ||
      heightOnLeaving > ceilingAt(level, tileX, tileY);
    if (isBlocked && entered < maxDistance) {
      return { distance: entered, tileX, tileY, surface: "wall" };
    }
  }
  return { distance: maxDistance, tileX, tileY, surface: "nothing" };
}

export function hasLineOfSight(level: Level, from: Point3, to: Point3): boolean {
  const distance = distanceBetween(from, to);
  if (distance < 0.05) return true;
  const slope = (to.z - from.z) / distance;
  const hit = castRay(level, from, angleTo(from, to), slope, distance);
  return hit.distance >= distance - 0.05;
}

/* ---------- moving ---------- */

/* Something with a body that can walk, jump and fall. */
export interface Mover extends Point3 {
  speedZ: number;
}

export interface BodySize {
  radius: number;
  height: number;
}

function cornersOf(x: number, y: number, radius: number): Point[] {
  return [
    { x: x - radius, y: y - radius },
    { x: x + radius, y: y - radius },
    { x: x - radius, y: y + radius },
    { x: x + radius, y: y + radius },
  ];
}

function bodyFits(level: Level, x: number, y: number, z: number, body: BodySize): boolean {
  return cornersOf(x, y, body.radius).every((corner) => {
    if (isSolid(level, corner.x, corner.y)) return false;
    const floor = floorAt(level, corner.x, corner.y);
    if (floor > z + STEP_HEIGHT) return false;
    return ceilingAt(level, corner.x, corner.y) >= Math.max(z, floor) + body.height;
  });
}

/* Moves a body, sliding along whatever is in the way. Returns true if something was. */
export function moveWithCollision(
  level: Level,
  mover: Point3,
  moveX: number,
  moveY: number,
  body: BodySize,
): boolean {
  const longestMove = Math.max(Math.abs(moveX), Math.abs(moveY));
  const steps = Math.max(1, Math.ceil(longestMove / 0.2));
  const stepX = moveX / steps;
  const stepY = moveY / steps;
  let isBlocked = false;

  for (let step = 0; step < steps; step++) {
    if (bodyFits(level, mover.x + stepX, mover.y, mover.z, body)) mover.x += stepX;
    else isBlocked = true;
    if (bodyFits(level, mover.x, mover.y + stepY, mover.z, body)) mover.y += stepY;
    else isBlocked = true;
  }
  return isBlocked;
}

export function moveAtAngle(
  level: Level,
  mover: Point3,
  angle: number,
  distance: number,
  body: BodySize,
): boolean {
  const moveX = Math.cos(angle) * distance;
  const moveY = Math.sin(angle) * distance;
  return moveWithCollision(level, mover, moveX, moveY, body);
}

/* The floor under a body: the highest tile it touches that it could be standing on. */
export function groundBelow(level: Level, mover: Point3, radius: number): number {
  let ground = floorAt(level, mover.x, mover.y);
  for (const corner of cornersOf(mover.x, mover.y, radius)) {
    const floor = floorAt(level, corner.x, corner.y);
    if (!isSolid(level, corner.x, corner.y) && floor <= mover.z + STEP_HEIGHT) {
      ground = Math.max(ground, floor);
    }
  }
  return ground;
}

export interface FallResult {
  isOnGround: boolean;
  /* How fast it hit the ground in this step. 0 if it was already standing. */
  impact: number;
}

export function applyGravity(
  level: Level,
  mover: Mover,
  body: BodySize,
  gravity: number,
  seconds: number,
): FallResult {
  const ground = groundBelow(level, mover, body.radius);
  const isStanding = mover.speedZ <= 0 && mover.z <= ground + 0.02;
  if (isStanding) {
    mover.z = ground;
    mover.speedZ = 0;
    return { isOnGround: true, impact: 0 };
  }

  mover.speedZ -= gravity * seconds;
  mover.z += mover.speedZ * seconds;
  const highest = ceilingAt(level, mover.x, mover.y) - body.height;
  if (mover.z > highest && mover.speedZ > 0) {
    mover.z = Math.max(ground, highest);
    mover.speedZ = 0;
  }
  if (mover.z > ground) return { isOnGround: false, impact: 0 };

  const impact = -mover.speedZ;
  mover.z = ground;
  mover.speedZ = 0;
  return { isOnGround: true, impact };
}

/* ---------- routes ---------- */

function canWalkBetween(level: Level, from: number, to: number): boolean {
  const { floors, ceilings } = level;
  const headroom = Math.min(ceilings[from], ceilings[to]) - Math.max(floors[from], floors[to]);
  return floors[to] - floors[from] <= STEP_HEIGHT && headroom > 0.9;
}

/* Counts how many steps every tile is away from a point, for somebody walking towards it. Steps that
   are too high to climb only work downwards. Tiles without a route get -1. */
export function countStepsTo(level: Level, target: Point): Int16Array {
  return countSteps(level, target, "towards");
}

/* The same, but for somebody walking away from the point. */
export function countStepsFrom(level: Level, start: Point): Int16Array {
  return countSteps(level, start, "away");
}

function countSteps(level: Level, target: Point, direction: "towards" | "away"): Int16Array {
  const { width, height } = level;
  const steps = new Int16Array(width * height).fill(-1);
  const start = Math.floor(target.y) * width + Math.floor(target.x);
  const queue = [start];
  steps[start] = 0;

  for (let next = 0; next < queue.length; next++) {
    const index = queue[next];
    const x = index % width;
    const y = Math.floor(index / width);
    for (const [offsetX, offsetY] of NEIGHBOURS) {
      const neighbour = (y + offsetY) * width + x + offsetX;
      if (isSolid(level, x + offsetX, y + offsetY) || steps[neighbour] >= 0) continue;
      const canWalk =
        direction === "towards"
          ? canWalkBetween(level, neighbour, index)
          : canWalkBetween(level, index, neighbour);
      if (!canWalk) continue;
      steps[neighbour] = steps[index] + 1;
      queue.push(neighbour);
    }
  }
  return steps;
}

/* Reads a countStepsTo() result at a point. -1 means there is no route. */
export function stepsAt(level: Level, steps: Int16Array, point: Point): number {
  return steps[Math.floor(point.y) * level.width + Math.floor(point.x)] ?? -1;
}

/* The angle to walk at to get closer to the target of the steps, or further away from it. */
export function followSteps(
  level: Level,
  steps: Int16Array,
  from: Point,
  goal: "closer" | "further",
): number | null {
  const tileX = Math.floor(from.x);
  const tileY = Math.floor(from.y);
  const fromIndex = tileY * level.width + tileX;
  let bestSteps = stepsAt(level, steps, from);
  if (bestSteps < 0) return null;

  let bestAngle: number | null = null;
  for (const [offsetX, offsetY] of NEIGHBOURS_WITH_DIAGONALS) {
    const x = tileX + offsetX;
    const y = tileY + offsetY;
    const index = y * level.width + x;
    if (isSolid(level, x, y) || !canWalkBetween(level, fromIndex, index)) continue;

    const isDiagonal = offsetX !== 0 && offsetY !== 0;
    if (isDiagonal && !isDiagonalFree(level, tileX, tileY, x, y)) continue;

    const tileSteps = steps[index];
    if (tileSteps < 0) continue;
    const isBetter = goal === "closer" ? tileSteps < bestSteps : tileSteps > bestSteps;
    if (!isBetter) continue;
    bestSteps = tileSteps;
    bestAngle = angleTo(from, { x: x + 0.5, y: y + 0.5 });
  }
  return bestAngle;
}

/* A diagonal step passes two other tiles. Neither may be a wall or a ledge. */
function isDiagonalFree(level: Level, fromX: number, fromY: number, x: number, y: number) {
  const highest = floorAt(level, fromX, fromY) + STEP_HEIGHT;
  const isFree = (sideX: number, sideY: number) =>
    !isSolid(level, sideX, sideY) && floorAt(level, sideX, sideY) <= highest;
  return isFree(x, fromY) && isFree(fromX, y);
}

/* Which side of a tile has a wall, as an offset, or null if none does. */
export function wallBeside(level: Level, tile: Point): Point | null {
  for (const [offsetX, offsetY] of NEIGHBOURS) {
    const x = Math.floor(tile.x) + offsetX;
    const y = Math.floor(tile.y) + offsetY;
    if (isSolid(level, x, y)) return { x: offsetX, y: offsetY };
  }
  return null;
}

/* Random numbers from 0 to 1 that are the same every time for the same seed. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
