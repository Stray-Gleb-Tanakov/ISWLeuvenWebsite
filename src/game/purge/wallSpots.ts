/* Finding a piece of wall for something that hangs there. */

import { isTaken, OWN_REACH } from "./elbowRoom";
import { distanceBetween, hasLineOfSight } from "./geometry";
import { PLAYER } from "./config";
import { floorAt, isSolid, surfaceAt, tileAt, type Level } from "./level";
import type { Game, Point, Prop } from "./types";

/* The middle of the floor in front of it, and the way from there to the wall. */
export interface WallSpot extends Point {
  wall: Point;
}

const WAYS: Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/* Every piece of wall with ordinary floor in front of it. On an island over the void, the only walls are the cabinets
   with the tapes. */
export function wallSpots(level: Level): WallSpot[] {
  const spots: WallSpot[] = [];
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      if (isSolid(level, x, y) || surfaceAt(level, x, y) !== "ground") continue;
      for (const wall of WAYS) {
        const isWall = tileAt(level, x + wall.x, y + wall.y) === "#";
        if (isWall) spots.push({ x: x + 0.5, y: y + 0.5, wall });
      }
    }
  }
  return spots;
}

export const isOnCabinet = (level: Level, { x, y, wall }: WallSpot): boolean => {
  return surfaceAt(level, x + wall.x, y + wall.y) === "cabinet";
};

/* Nothing hangs in the lift, or where the player starts. */
const AWAY_FROM_LIFT = 1.3;

/* Nothing else stands or lies close to it. */
export function isFreeSpot(game: Game, spot: Point, room: number): boolean {
  const { props, lockers, terminals, phones, items, exit, entrance } = game;
  const isInTheWay = [{ x: exit.x + 0.5, y: exit.y + 0.5 }, entrance].some((place) => {
    return distanceBetween(place, spot) < AWAY_FROM_LIFT;
  });
  if (isInTheWay) return false;
  if (isTaken(props, spot, OWN_REACH.onWall)) return false;
  const things: Point[] = [...props, ...lockers, ...terminals, ...phones, ...items];
  return things.every((thing) => distanceBetween(thing, spot) > room);
}

/* On the same floor as the goal, and in sight of it. */
export function isInSightOf({ level }: Game, spot: Point, goal: Point): boolean {
  const height = floorAt(level, goal.x, goal.y);
  if (floorAt(level, spot.x, spot.y) !== height) return false;
  const z = height + PLAYER.eyeHeight;
  return hasLineOfSight(level, { ...goal, z }, { x: spot.x, y: spot.y, z });
}

export function closestTo<Spot extends Point>(goal: Point, spots: Spot[]): Spot | null {
  const sorted = [...spots].sort((first, second) => distanceBetween(first, goal) - distanceBetween(second, goal));
  return sorted[0] ?? null;
}

/* Something with its back to the wall. fromWall is how far its middle is away from the middle of the tile. */
export function hangOnWall(kind: Prop["kind"], { x, y, wall }: WallSpot, toWall: number): Prop {
  return { kind, x: x + wall.x * toWall, y: y + wall.y * toWall, angle: Math.atan2(-wall.y, -wall.x) };
}
