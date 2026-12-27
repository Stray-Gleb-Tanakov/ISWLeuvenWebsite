/* Furniture must never lock anybody in. This looks whether there's still a way past something. */

import { PLAYER } from "./config";
import { distanceBetween, STEP_HEIGHT } from "./geometry";
import { floorAt, isSolid, isVoid, type Level } from "./level";
import { ELBOWS, gapTo, type SolidThing } from "./solidBoxes";
import type { Point } from "./types";

/* How far somebody would go to get to the other side of it, and how far apart the spots on the way are. */
export const DETOUR = 3.2;
const SPOT = 0.16;
/* A shorter piece of its edge is only a gap that nobody fits into. */
const GAP = 0.3;
const STEP_ALONG = 0.1;
/* Right next to it, but not touching it. */
const BESIDE = ELBOWS + 0.03;

/* All the way around it, at the distance where somebody would walk. */
function edgeOf(thing: SolidThing): Point[] {
  const [left, right] = [thing.left - BESIDE, thing.right + BESIDE];
  const [back, front] = [thing.back - BESIDE, thing.front + BESIDE];
  const corners = [
    [left, back],
    [right, back],
    [right, front],
    [left, front],
  ];
  const [sin, cos] = [Math.sin(thing.angle), Math.cos(thing.angle)];
  return corners.flatMap(([fromSide, fromAhead], corner) => {
    const [toSide, toAhead] = corners[(corner + 1) % corners.length];
    const count = Math.ceil(Math.hypot(toSide - fromSide, toAhead - fromAhead) / STEP_ALONG);
    return Array.from({ length: count }, (_, index) => {
      const side = fromSide + ((toSide - fromSide) * index) / count;
      const ahead = fromAhead + ((toAhead - fromAhead) * index) / count;
      return { x: thing.x + side * sin + ahead * cos, y: thing.y + ahead * sin - side * cos };
    });
  });
}

/* One spot in the middle of every free piece of its edge. */
function waysTo(thing: SolidThing, isFree: (place: Point) => boolean): Point[] {
  const edge = edgeOf(thing);
  const free = edge.map(isFree);
  const start = free.indexOf(false);
  if (start < 0) return [];
  const ways: Point[] = [];
  let piece: Point[] = [];
  for (let index = 1; index <= edge.length; index++) {
    const at = (start + index) % edge.length;
    if (free[at]) {
      piece.push(edge[at]);
      continue;
    }
    if (piece.length * STEP_ALONG >= GAP) ways.push(piece[Math.floor(piece.length / 2)]);
    piece = [];
  }
  return ways;
}

/* Something in a corner has one free piece of its edge, so nobody has to get past it. With two pieces there has to be
   another way from one to the other. */
export function closesTheWay(level: Level, thing: SolidThing, things: SolidThing[]): boolean {
  const near = things.filter((other) => distanceBetween(other, thing) < DETOUR * 2 && isLevel(other, thing));
  const isFree = (place: Point) => {
    return fitsBetweenWalls(level, place) && !near.some((other) => gapTo(other, place) < ELBOWS);
  };
  const [first, ...others] = waysTo(thing, isFree);
  let missing = others;
  const hasFoundAll = (place: Point) => {
    missing = missing.filter((way) => distanceBetween(way, place) > SPOT);
    return missing.length === 0;
  };
  return others.length > 0 && wander(level, first, isFree, hasFoundAll) === null;
}

/* Goes everywhere somebody can walk to from here, the closest spots first. Returns the way to the first spot that is
   what it's looking for. */
export function wander(
  level: Level,
  from: Point,
  isFree: (place: Point) => boolean,
  hasFound: (place: Point) => boolean,
): Point[] | null {
  const count = Math.ceil((DETOUR * 2) / SPOT);
  const placeOf = (index: number): Point => ({
    x: from.x + ((index % count) - count / 2) * SPOT,
    y: from.y + (Math.floor(index / count) - count / 2) * SPOT,
  });
  const heightAt = ({ x, y }: Point) => floorAt(level, x, y);
  const start = (count / 2) * count + count / 2;
  /* From where somebody got to every spot. */
  const cameFrom = new Map([[start, start]]);
  const queue = [start];
  for (let turn = 0; turn < queue.length; turn++) {
    const spot = queue[turn];
    const place = placeOf(spot);
    if (hasFound(place)) return wayBack(spot).map(placeOf);
    for (const step of [-1, 1, -count, count]) {
      const neighbour = spot + step;
      const isAcrossTheEdge = Math.abs((neighbour % count) - (spot % count)) > 1;
      if (neighbour < 0 || neighbour >= count * count || isAcrossTheEdge || cameFrom.has(neighbour)) continue;
      cameFrom.set(neighbour, spot);
      const there = placeOf(neighbour);
      if (isFree(there) && Math.abs(heightAt(there) - heightAt(place)) <= STEP_HEIGHT) queue.push(neighbour);
    }
  }
  return null;

  function wayBack(last: number): number[] {
    const way = [last];
    while (way[0] !== start) way.unshift(cameFrom.get(way[0])!);
    return way;
  }
}

const isLevel = (first: SolidThing, second: SolidThing): boolean => {
  return first.bottom < second.top && second.bottom < first.top;
};

export function fitsBetweenWalls(level: Level, { x, y }: Point): boolean {
  const { radius } = PLAYER.body;
  if (isVoid(level, x, y)) return false;
  return ![-radius, radius].some((toX) => [-radius, radius].some((toY) => isSolid(level, x + toX, y + toY)));
}
