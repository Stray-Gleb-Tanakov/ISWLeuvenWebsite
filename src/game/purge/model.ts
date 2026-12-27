/* 3D models, put together from three shapes: boxes, tubes and balls. modelView.ts draws them.

   Every model has its own space: x goes to the right for somebody who looks at its front, y comes out of its
   front, and z goes up. The middle of its foot is at 0. Everything is in tiles, and a tile is about two and a
   half metres. */

import type { Camera } from "./camera";
import type { ModelLight, ModelPlace } from "./modelView";
import type { Color, Screen } from "./screen";

export type SpecialDrawing = (screen: Screen, camera: Camera, place: ModelPlace, light: ModelLight) => void;

export type Vector = readonly [x: number, y: number, z: number];
export type Face = "front" | "back" | "left" | "right" | "top" | "bottom" | "side";

export interface Skin {
  color: Color;
  brightness: number;
  /* It's a lamp: it stays this bright in the dark. */
  glows?: boolean;
}
/* What a spot on a part looks like. across and down run from 0 to 1. Null leaves it the colour of the part. */
export type Painter = (face: Face, across: number, down: number) => Skin | null;

export interface Part {
  shape: "box" | "tube" | "ball";
  /* The middle of a box or a ball, and the middle of the lower end of a tube. */
  at: Vector;
  /* Half the size of a box along its three axes, the three radii of a ball, or for a tube the radius at the start,
     the radius at the end, and the length. */
  size: Vector;
  /* Its own three axes, each one tile long. */
  axes: readonly [Vector, Vector, Vector];
  color: Color;
  /* How bright it is by itself. 0 for everything that isn't a lamp. */
  glow: number;
  paint?: Painter;
  /* A tube without a lid, so people can look inside. */
  isOpen?: boolean;
}

export interface Model {
  parts: Part[];
  /* For what isn't made of parts: how far everything is from a spot this high above its foot, and who draws it. */
  special?: { height: number; radius: number; draw: SpecialDrawing };
  /* The radius of the dark spot on the floor under it. */
  shadow?: number;
}

export interface PartOptions {
  glow?: number;
  paint?: Painter;
}

const STRAIGHT: Part["axes"] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/* ---------- the three shapes ---------- */

/* at is the middle of its lower side. */
export function box(
  [x, y, bottom]: Vector,
  [width, depth, height]: Vector,
  color: Color,
  options: PartOptions = {},
): Part {
  return {
    shape: "box",
    at: [x, y, bottom + height / 2],
    size: [width / 2, depth / 2, height / 2],
    axes: STRAIGHT,
    color,
    glow: 0,
    ...options,
  };
}

interface TubeOptions extends PartOptions {
  /* The same as at the start if it isn't given. 0 makes a point. */
  endRadius?: number;
  isOpen?: boolean;
}

export function tube(from: Vector, to: Vector, radius: number, color: Color, options: TubeOptions = {}): Part {
  const { endRadius = radius, ...others } = options;
  const along = minus(to, from);
  const length = Math.hypot(...along);
  const up = scale(along, 1 / length);
  /* Anything that isn't in line with the tube will do. */
  const helper: Vector = Math.abs(up[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1];
  const right = normalize(cross(helper, up));
  return {
    shape: "tube",
    at: from,
    size: [radius, endRadius, length],
    axes: [right, cross(up, right), up],
    color,
    glow: 0,
    ...others,
  };
}

/* at is its middle. */
export function ball(at: Vector, radius: number | Vector, color: Color, options: PartOptions = {}): Part {
  const size: Vector = typeof radius === "number" ? [radius, radius, radius] : radius;
  return { shape: "ball", at, size, axes: STRAIGHT, color, glow: 0, ...options };
}

/* ---------- putting them together ---------- */

export function moved(parts: Part[], by: Vector): Part[] {
  return parts.map((part) => ({ ...part, at: plus(part.at, by) }));
}

/* Smaller or bigger, around the middle of its foot. */
export function resized(parts: Part[], by: number): Part[] {
  return parts.map((part) => ({ ...part, at: scale(part.at, by), size: scale(part.size, by) }));
}

export interface Turn {
  /* Around the z, the x and the y axis, in radians, in this order. */
  yaw?: number;
  pitch?: number;
  roll?: number;
  around?: Vector;
}

export function turned(parts: Part[], { yaw = 0, pitch = 0, roll = 0, around = [0, 0, 0] }: Turn): Part[] {
  const turn = (vector: Vector) => turnY(turnX(turnZ(vector, yaw), pitch), roll);
  return parts.map((part) => ({
    ...part,
    at: plus(turn(minus(part.at, around)), around),
    axes: [turn(part.axes[0]), turn(part.axes[1]), turn(part.axes[2])],
  }));
}

/* ---------- vectors ---------- */

export const plus = (a: Vector, b: Vector): Vector => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vector, by: number): Vector => [a[0] * by, a[1] * by, a[2] * by];
const normalize = (a: Vector): Vector => scale(a, 1 / Math.hypot(...a));
const cross = (a: Vector, b: Vector): Vector => {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
};

function turnZ([x, y, z]: Vector, angle: number): Vector {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [x * cos - y * sin, x * sin + y * cos, z];
}

function turnX([x, y, z]: Vector, angle: number): Vector {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [x, y * cos - z * sin, y * sin + z * cos];
}

function turnY([x, y, z]: Vector, angle: number): Vector {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [x * cos + z * sin, y, z * cos - x * sin];
}
