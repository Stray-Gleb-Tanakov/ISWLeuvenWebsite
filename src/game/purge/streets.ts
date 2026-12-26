/* The four streets around the courtyard. They are straight and flat, and they go on past the edge of the
   map. Everybody drives on the right. */

import type { Point } from "./types";

export interface Street {
  /* From west to east. Otherwise it goes from north to south. */
  isHorizontal: boolean;
  /* The first row or column of the road. */
  start: number;
}

export const ROAD_WIDTH = 5;
export const STREETS: Street[] = [
  { isHorizontal: true, start: 10 },
  { isHorizontal: true, start: 69 },
  { isHorizontal: false, start: 10 },
  { isHorizontal: false, start: 109 },
];
export const LANES = [0, 1];

/* The coordinate that changes when somebody walks along the street, and the one across it. */
export const along = ({ isHorizontal }: Street, { x, y }: Point) => (isHorizontal ? x : y);
export const across = ({ isHorizontal }: Street, { x, y }: Point) => (isHorizontal ? y : x);

export function pointOnStreet({ isHorizontal }: Street, alongStreet: number, acrossStreet: number): Point {
  return isHorizontal ? { x: alongStreet, y: acrossStreet } : { x: acrossStreet, y: alongStreet };
}

/* The middle of a lane. */
export function laneCentre({ start }: Street, lane: number): number {
  return start + ROAD_WIDTH * (lane === 0 ? 0.26 : 0.74);
}

/* 1 is east or south. On the right side of the road that depends on how the street runs. */
export function laneDirection({ isHorizontal }: Street, lane: number): 1 | -1 {
  const isSecond = lane === 1;
  return isSecond === isHorizontal ? 1 : -1;
}

export function laneAt({ start }: Street, acrossStreet: number): number {
  return acrossStreet < start + ROAD_WIDTH / 2 ? 0 : 1;
}

/* 0 on the road itself. */
export function distanceToStreet(street: Street, point: Point): number {
  const position = across(street, point);
  return Math.max(0, street.start - position, position - street.start - ROAD_WIDTH);
}

export function distanceToRoad(point: Point): number {
  return Math.min(...STREETS.map((street) => distanceToStreet(street, point)));
}

/* The street this point is on. */
export function streetAt(point: Point): Street | null {
  return STREETS.find((street) => distanceToStreet(street, point) === 0) ?? null;
}
