/* What solid things are: boxes on the floor. How much room something takes comes from its own model, so what stops the
   player is exactly what they see. */

import type { Model, Part } from "./model";
import type { PlacedModel } from "./modelOf";
import type { Point } from "./types";

/* A box on the floor, turned by its angle. All sides are distances from its middle. */
export interface SolidThing extends Point {
  angle: number;
  left: number;
  right: number;
  back: number;
  front: number;
  bottom: number;
  top: number;
}

/* Something lower than this is stepped over as a whole, and something that begins above the shoulders hangs. Parts
   below the ankles don't make anything wider, like cables on the floor. */
const ANKLES = 0.14;
const KNEES = 0.36;
const SHOULDERS = 0.7;
/* Flat things on a wall, and thin ones, don't stop anybody. */
const LEAST_DEEP = 0.12;
/* Half as wide as the player. A bit less than for walls, because these have corners. */
export const ELBOWS = 0.2;

/* ---------- how much room something takes ---------- */

/* From the lowest to the highest value along one axis of the model. */
function extentOf({ shape, at, size, axes }: Part, axis: 0 | 1 | 2): [number, number] {
  const isTube = shape === "tube";
  const thickest = Math.max(size[0], size[1]);
  const half = isTube ? [thickest, thickest, size[2] / 2] : size;
  const middle = at[axis] + (isTube ? axes[2][axis] * half[2] : 0);
  const reach = half.reduce((sum, length, own) => sum + Math.abs(axes[own][axis]) * length, 0);
  return [middle - reach, middle + reach];
}

/* Cables, handles and the like. They bend. */
const THIN = 0.03;
const isThin = ({ shape, size }: Part): boolean => shape === "tube" && Math.max(size[0], size[1]) < THIN;

/* Null for whatever isn't in anybody's way. */
export function roomOf({ parts }: Model, scale: number): Omit<SolidThing, "x" | "y" | "angle"> | null {
  const room = { left: 0, right: 0, back: 0, front: 0, bottom: Infinity, top: -Infinity };
  const thick = parts.filter((part) => !isThin(part));
  for (const part of thick.length > 0 ? thick : parts) {
    const [bottom, top] = extentOf(part, 2);
    if (bottom * scale > SHOULDERS || top * scale < ANKLES) continue;
    const [left, right] = extentOf(part, 0);
    const [back, front] = extentOf(part, 1);
    room.left = Math.min(room.left, left * scale);
    room.right = Math.max(room.right, right * scale);
    room.back = Math.min(room.back, back * scale);
    room.front = Math.max(room.front, front * scale);
    room.bottom = Math.min(room.bottom, bottom * scale);
    room.top = Math.max(room.top, top * scale);
  }
  const isFlat = Math.min(room.right - room.left, room.front - room.back) < LEAST_DEEP;
  return isFlat || room.top < KNEES ? null : room;
}

export function solidFrom({ x, y, bottom, angle, model }: PlacedModel, scale: number): SolidThing | null {
  const room = roomOf(model(), scale);
  return room && { ...room, x, y, angle, bottom: bottom + room.bottom, top: bottom + room.top };
}

/* From its middle: to the right for somebody who looks at its front, and out of its front. */
export function placeIn({ x, y, angle }: SolidThing, place: Point) {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const [toX, toY] = [place.x - x, place.y - y];
  return { side: toX * sin - toY * cos, ahead: toX * cos + toY * sin };
}

export const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

/* How far a place is from the edge of it. Less than 0 is inside. */
export function gapTo(thing: SolidThing, place: Point): number {
  const { side, ahead } = placeIn(thing, place);
  const beside = Math.max(thing.left - side, side - thing.right);
  const before = Math.max(thing.back - ahead, ahead - thing.front);
  if (beside <= 0 && before <= 0) return Math.max(beside, before);
  return Math.hypot(Math.max(0, beside), Math.max(0, before));
}

/* Whether somebody of this height would touch it. */
export const isAtHeight = ({ bottom, top }: SolidThing, low: number, height: number): boolean => {
  return low + 0.05 < top && low + height > bottom;
};
