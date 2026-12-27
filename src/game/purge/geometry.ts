/* Distances, lines of sight and walking routes on a level. Knows nothing about the game's rules. */

import {
  ceilingAt,
  floorAt,
  isInside,
  isSolid,
  isStair,
  isVoid,
  smoothFloorAt,
  STAIR_RISE,
  tileAt,
  tileIndex,
  type Level,
  type Link,
  type Platform,
  type Surface,
} from "./level";
import { layerOf, placeSeenFrom, shiftAtSeam, shiftOnTheWay } from "./seam";
import { changeStorey, isHole, rowsThroughHole, storeyOf } from "./storeys";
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

/* So close that it's more or less under their feet. */
const ON_TOP_OF_IT = 0.35;

/* Close enough to use, and in front of them. Somebody who stands on top of it can't look at it. */
export function canReach(player: Point & { angle: number }, thing: Point, reach: number): boolean {
  const distance = distanceBetween(player, thing);
  if (distance < ON_TOP_OF_IT) return true;
  return distance < reach && angleDifference(angleTo(player, thing), player.angle) < 0.9;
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
  if (level.terrain) return castRayOverHills(level, from, angle, slope, maxDistance);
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
  /* On stairs these are the lowest floor and the lowest ceiling of the tile. */
  const lowestFloor = () => level.floors[tileIndex(level, tileX, tileY)] ?? 0;
  const lowestCeiling = () => level.ceilings[tileIndex(level, tileX, tileY)] ?? 0;

  while (entered < maxDistance) {
    const left = Math.min(nextX, nextY, maxDistance);
    const heightOnLeaving = from.z + slope * left;
    tileY += rowsThroughHole(level, tileX, tileY, heightOnLeaving);
    const floor = lowestFloor();
    const isOnStairs = isStair(level.surfaces[tileIndex(level, tileX, tileY)]);
    const ceiling = lowestCeiling() + (isOnStairs ? STAIR_RISE : 0);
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
      tileY += stepY + shiftAtSeam(level.seam, tileX, tileY, tileY + stepY);
    }
    const isNextOnStairs = isStair(level.surfaces[tileIndex(level, tileX, tileY)]);
    const isBlocked =
      isSolid(level, tileX, tileY) ||
      heightOnLeaving < lowestFloor() ||
      heightOnLeaving > lowestCeiling() + (isNextOnStairs ? STAIR_RISE : 0);
    if (isBlocked && entered < maxDistance) {
      return { distance: entered, tileX, tileY, surface: "wall" };
    }
  }
  return { distance: maxDistance, tileX, tileY, surface: "nothing" };
}

/* Hills can be anywhere on a tile, so here the ray takes small steps. */
const HILL_STEP = 0.14;

function castRayOverHills(
  level: Level,
  from: Point3,
  angle: number,
  slope: number,
  maxDistance: number,
): RayHit {
  const stepX = Math.cos(angle);
  const stepY = Math.sin(angle);
  for (let distance = 0; distance < maxDistance; distance += HILL_STEP) {
    const x = from.x + stepX * distance;
    const y = from.y + stepY * distance;
    const z = from.z + slope * distance;
    const hit = { distance, tileX: Math.floor(x), tileY: Math.floor(y) };
    if (!isInside(level, x, y)) return { ...hit, surface: "wall" };
    if (isSolid(level, x, y)) {
      /* The top of a rack that sticks out of the snow. */
      if (z < level.floors[tileIndex(level, x, y)]) return { ...hit, surface: "wall" };
    } else if (z < floorAt(level, x, y)) {
      return { ...hit, surface: "floor" };
    }
  }
  const tileX = Math.floor(from.x + stepX * maxDistance);
  const tileY = Math.floor(from.y + stepY * maxDistance);
  return { distance: maxDistance, tileX, tileY, surface: "nothing" };
}

export function hasLineOfSight(level: Level, from: Point3, to: Point3): boolean {
  const { seam, storeys } = level;
  const place = placeSeenFrom(level, from, to);
  const distance = distanceBetween(from, place);
  if (distance < 0.05) return true;
  const slope = (to.z - from.z) / distance;
  const hit = castRay(level, from, angleTo(from, place), slope, distance);
  /* Next to each other on the map doesn't have to mean on the same storey. */
  if (seam && layerOf(seam, hit.tileY) !== layerOf(seam, to.y)) return false;
  if (storeys && storeyOf(level, { x: hit.tileX, y: hit.tileY }) !== storeyOf(level, to)) return false;
  return hit.distance >= distance - 0.05;
}

/* True if somebody who walks straight from one point to the other falls into the void, or through a hole. */
export function crossesVoid(level: Level, from: Point, to: Point): boolean {
  const steps = Math.ceil(distanceBetween(from, to) / 0.4);
  for (let step = 1; step < steps; step++) {
    const x = from.x + ((to.x - from.x) * step) / steps;
    const y = from.y + ((to.y - from.y) * step) / steps;
    if (isVoid(level, x, y) || isHole(level, x, y)) return true;
  }
  return false;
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
  const corners = [
    { x: x - radius, y: y - radius },
    { x: x + radius, y: y - radius },
    { x: x - radius, y: y + radius },
    { x: x + radius, y: y + radius },
  ];
  const isWiderThanTile = radius > 0.5;
  if (!isWiderThanTile) return corners;
  /* A single tile fits between the corners of something this big, so the middle counts too. */
  return [
    ...corners,
    { x, y },
    { x: x - radius, y },
    { x: x + radius, y },
    { x, y: y - radius },
    { x, y: y + radius },
  ];
}

/* The same, for a body that stands on a seam: some of its corners are already on the other storey. */
function cornersInLevel({ seam }: Level, x: number, y: number, radius: number): Point[] {
  const corners = cornersOf(x, y, radius);
  if (!seam) return corners;
  return corners.map((corner) => ({ x: corner.x, y: corner.y + shiftOnTheWay(seam, x, y, corner.y) }));
}

function isInFurniture({ obstacles }: Level, x: number, y: number, radius: number): boolean {
  return obstacles.some(({ left, right, top, bottom }) => {
    const isBesideX = x + radius > left && x - radius < right;
    return isBesideX && y + radius > top && y - radius < bottom;
  });
}

/* Posts are thin and round, so whoever runs into one ends up next to it instead of getting stuck on it. */
function slideAroundPosts(level: Level, mover: Point3, body: BodySize) {
  for (const post of level.posts) {
    const distance = distanceBetween(post, mover);
    const closest = post.radius + body.radius;
    if (distance >= closest) continue;
    /* Straight into the middle there is no side to go to, so it's always the same one. */
    const angle = angleTo(post, mover) + HEAD_ON_TURN;
    const x = post.x + Math.cos(angle) * closest;
    const y = post.y + Math.sin(angle) * closest;
    if (bodyFits(level, x, y, mover.z, body)) Object.assign(mover, { x, y });
  }
}
const HEAD_ON_TURN = 0.03;

/* The body stands on the highest floor it touches, so that has to fit under every ceiling. */
function bodyFits(level: Level, x: number, y: number, z: number, body: BodySize): boolean {
  if (isInFurniture(level, x, y, body.radius)) return false;
  const corners = cornersInLevel(level, x, y, body.radius);
  if (corners.some((corner) => isSolid(level, corner.x, corner.y))) return false;

  const highestFloor = Math.max(...corners.map((corner) => floorAt(level, corner.x, corner.y)));
  if (highestFloor > z + STEP_HEIGHT) return false;
  const top = Math.max(z, highestFloor) + body.height;
  return corners.every((corner) => ceilingAt(level, corner.x, corner.y) >= top);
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
    const nextY = mover.y + stepY + shiftOnTheWay(level.seam, mover.x, mover.y, mover.y + stepY);
    if (bodyFits(level, mover.x, nextY, mover.z, body)) mover.y = nextY;
    else isBlocked = true;
    slideAroundPosts(level, mover, body);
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

export function platformAt({ platforms }: Level, { x, y }: Point): Platform | null {
  const platform = platforms.find(({ left, right, top, bottom }) => {
    return x > left && x < right && y > top && y < bottom;
  });
  return platform ?? null;
}

/* The floor under a body: the highest tile it touches that it could be standing on. */
export function groundBelow(level: Level, mover: Point3, radius: number, heightAt = floorAt): number {
  let ground = heightAt(level, mover.x, mover.y);
  for (const corner of cornersInLevel(level, mover.x, mover.y, radius)) {
    const floor = heightAt(level, corner.x, corner.y);
    if (!isSolid(level, corner.x, corner.y) && floor <= mover.z + STEP_HEIGHT) {
      ground = Math.max(ground, floor);
    }
    const platform = platformAt(level, corner);
    if (platform && platform.height <= mover.z + STEP_HEIGHT) ground = Math.max(ground, platform.height);
  }
  return ground;
}

/* Feet go up the stairs step by step, but eyes go up a slope. This is how far apart the two are. */
export function stepsToSlope(level: Level, mover: Point3, radius: number): number {
  if (!level.seam) return 0;
  const slopeAt = (_: Level, x: number, y: number) => smoothFloorAt(level, Math.floor(x), Math.floor(y), x);
  return groundBelow(level, mover, radius, slopeAt) - groundBelow(level, mover, radius);
}

export interface FallResult {
  isOnGround: boolean;
  /* How fast it hit the ground in this step. 0 if it was already standing. */
  impact: number;
}

/* Walking downhill the feet stay on the ground. */
const DOWNHILL_REACH = 0.22;

export function applyGravity(
  level: Level,
  mover: Mover,
  body: BodySize,
  gravity: number,
  seconds: number,
): FallResult {
  const result = fall(level, mover, body, gravity, seconds);
  changeStorey(level, mover);
  return result;
}

function fall(level: Level, mover: Mover, body: BodySize, gravity: number, seconds: number): FallResult {
  const ground = groundBelow(level, mover, body.radius);
  const isOnSlope = level.terrain !== null || level.seam !== null;
  const reach = isOnSlope ? DOWNHILL_REACH : 0.02;
  const isStanding = mover.speedZ <= 0 && mover.z <= ground + reach;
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

/* Between the middles of two tiles. */
const STEEPEST_HILL = 0.7;
/* In a stairwell the small steps on one tile are together higher than one normal step. */
const highestClimb = ({ terrain, seam }: Level) => (terrain || seam ? STEEPEST_HILL : STEP_HEIGHT);

const NOBODY_WALKS_ON: Surface[] = ["void", "cabin"];

function canWalkBetween(level: Level, from: number, to: number): boolean {
  if (level.surfaces[to] === "furniture") return false;
  const { floors, ceilings, surfaces, storeys } = level;
  /* Whoever steps on it goes up, and not to the other side. */
  if (storeys && surfaces[from] === "fan") return false;
  if (NOBODY_WALKS_ON.includes(surfaces[from]) || NOBODY_WALKS_ON.includes(surfaces[to])) return false;
  const headroom = Math.min(ceilings[from], ceilings[to]) - Math.max(floors[from], floors[to]);
  return floors[to] - floors[from] <= highestClimb(level) && headroom > 0.9;
}

/* Counts how many steps every tile is away from a point, for somebody walking towards it. Steps that
   are too high to climb only work downwards. Tiles without a route get -1. avoid has a 1 for every tile that nobody
   should go through. */
export function countStepsTo(level: Level, target: Point, avoid?: Uint8Array): Int16Array {
  return countSteps(level, target, "towards", level.links, avoid);
}

/* The same for robots. They fall down from one storey to another, but they don't come up. */
export function countStepsOfRobots(level: Level, target: Point): Int16Array {
  return countSteps(level, target, "towards", level.links.filter(({ forRobots }) => forRobots));
}

/* The same, but for somebody walking away from the point. */
export function countStepsFrom(level: Level, start: Point): Int16Array {
  return countSteps(level, start, "away", level.links);
}

function countSteps(
  level: Level,
  target: Point,
  direction: "towards" | "away",
  links: Link[],
  avoid?: Uint8Array,
): Int16Array {
  const jumps = new Map<number, number[]>();
  for (const { from, to } of links) {
    const [near, far] = direction === "towards" ? [to, from] : [from, to];
    jumps.set(near, [...(jumps.get(near) ?? []), far]);
  }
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
      const nextY = y + offsetY + shiftAtSeam(level.seam, x, y, y + offsetY);
      const neighbour = nextY * width + x + offsetX;
      if (isSolid(level, x + offsetX, nextY) || steps[neighbour] >= 0 || avoid?.[neighbour]) continue;
      const canWalk =
        direction === "towards"
          ? canWalkBetween(level, neighbour, index)
          : canWalkBetween(level, index, neighbour);
      if (!canWalk) continue;
      steps[neighbour] = steps[index] + 1;
      queue.push(neighbour);
    }
    for (const far of jumps.get(index) ?? []) {
      if (steps[far] >= 0) continue;
      steps[far] = steps[index] + 1;
      queue.push(far);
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
    const isDiagonal = offsetX !== 0 && offsetY !== 0;
    const shift = shiftAtSeam(level.seam, tileX, tileY, tileY + offsetY);
    if (isDiagonal && shift !== 0) continue;
    const x = tileX + offsetX;
    const y = tileY + offsetY + shift;
    const index = y * level.width + x;
    if (isSolid(level, x, y) || !canWalkBetween(level, fromIndex, index)) continue;
    if (isDiagonal && !isDiagonalFree(level, tileX, tileY, x, y)) continue;

    const tileSteps = steps[index];
    if (tileSteps < 0) continue;
    const isBetter = goal === "closer" ? tileSteps < bestSteps : tileSteps > bestSteps;
    if (!isBetter) continue;
    bestSteps = tileSteps;
    bestAngle = angleTo(from, { x: x + 0.5, y: y - shift + 0.5 });
  }
  return bestAngle;
}

/* A diagonal step passes two other tiles. Neither may be a wall or a ledge. */
function isDiagonalFree(level: Level, fromX: number, fromY: number, x: number, y: number) {
  const highest = floorAt(level, fromX, fromY) + highestClimb(level);
  const isFree = (sideX: number, sideY: number) =>
    !isSolid(level, sideX, sideY) &&
    !isVoid(level, sideX, sideY) &&
    floorAt(level, sideX, sideY) <= highest;
  const corner = { x: Math.max(fromX, x), y: Math.max(fromY, y) };
  const hasStand = level.posts.some((post) => post.x === corner.x && post.y === corner.y);
  return !hasStand && isFree(x, fromY) && isFree(fromX, y);
}

/* Which side of a tile has a wall, as an offset, or null if none does. */
export function wallBeside(level: Level, tile: Point): Point | null {
  for (const [offsetX, offsetY] of NEIGHBOURS) {
    const x = Math.floor(tile.x) + offsetX;
    const y = Math.floor(tile.y) + offsetY;
    if (tileAt(level, x, y) === "#") return { x: offsetX, y: offsetY };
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

/* Changes the order of the list itself. */
export function shuffle<Item>(items: Item[], random: () => number): Item[] {
  for (let index = items.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    const item = items[index];
    items[index] = items[other];
    items[other] = item;
  }
  return items;
}
