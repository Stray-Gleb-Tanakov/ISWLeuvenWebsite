/* Soft shapes for things that must not look like they were put together from blocks: people, mostly. Every
   shape is a function that says how far away a spot is from it, less than 0 for the inside. Because it's only a
   number, two shapes can run into each other smoothly, like an arm into a shoulder. iceMaps.ts makes pictures
   of them. */

import type { Vector } from "./model";

export type Distance = (x: number, y: number, z: number) => number;

export const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

/* From 0 to 1 between two values, slow at both ends. */
export function shareBetween(value: number, from: number, to: number): number {
  const share = clamp((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
}

/* The smaller of two distances, with a soft corner this wide in between. */
export function blendShapes(first: number, second: number, softness: number): number {
  const share = clamp(0.5 + (0.5 * (second - first)) / softness, 0, 1);
  return second + (first - second) * share - softness * share * (1 - share);
}

/* The first without the second, for eye sockets and mouths. */
export function carve(from: number, hole: number, softness: number): number {
  return -blendShapes(-from, hole, softness);
}

/* A bone with something around it: thicker at one end than at the other. */
export function limb(from: Vector, to: Vector, startRadius: number, endRadius = startRadius): Distance {
  const [fromX, fromY, fromZ] = from;
  const alongX = to[0] - fromX;
  const alongY = to[1] - fromY;
  const alongZ = to[2] - fromZ;
  const squared = alongX * alongX + alongY * alongY + alongZ * alongZ;
  return (x, y, z) => {
    const offsetX = x - fromX;
    const offsetY = y - fromY;
    const offsetZ = z - fromZ;
    const share = clamp((offsetX * alongX + offsetY * alongY + offsetZ * alongZ) / squared, 0, 1);
    const toX = offsetX - alongX * share;
    const toY = offsetY - alongY * share;
    const toZ = offsetZ - alongZ * share;
    return Math.sqrt(toX * toX + toY * toY + toZ * toZ) - (startRadius + (endRadius - startRadius) * share);
  };
}

/* An egg. */
export function egg([middleX, middleY, middleZ]: Vector, [wide, deep, high]: Vector): Distance {
  return (x, y, z) => {
    const offsetX = (x - middleX) / wide;
    const offsetY = (y - middleY) / deep;
    const offsetZ = (z - middleZ) / high;
    const length = Math.sqrt(offsetX * offsetX + offsetY * offsetY + offsetZ * offsetZ);
    const steepness = Math.sqrt((offsetX / wide) ** 2 + (offsetY / deep) ** 2 + (offsetZ / high) ** 2);
    return steepness < 1e-9 ? -Math.min(wide, deep, high) : (length * (length - 1)) / steepness;
  };
}

/* A box with round edges. */
export function slab([middleX, middleY, middleZ]: Vector, [wide, deep, high]: Vector, roundness: number): Distance {
  return (x, y, z) => {
    const offsetX = Math.abs(x - middleX) - wide + roundness;
    const offsetY = Math.abs(y - middleY) - deep + roundness;
    const offsetZ = Math.abs(z - middleZ) - high + roundness;
    const outside = Math.hypot(Math.max(0, offsetX), Math.max(0, offsetY), Math.max(0, offsetZ));
    return outside + Math.min(0, Math.max(offsetX, offsetY, offsetZ)) - roundness;
  };
}

export function together(shapes: Distance[], softness: number): Distance {
  return (x, y, z) => {
    let distance = shapes[0](x, y, z);
    for (let index = 1; index < shapes.length; index++) {
      distance = blendShapes(distance, shapes[index](x, y, z), softness);
    }
    return distance;
  };
}

/* ---------- somewhere else, and turned ---------- */

export interface Posture {
  at: Vector;
  /* In radians: turned to its left, looking up, and leaning over to its right. */
  yaw?: number;
  pitch?: number;
  roll?: number;
  size?: number;
}

/* From the world into the space of something with this posture. Used for heads and hands. */
export function intoPosture({ at, yaw = 0, pitch = 0, roll = 0, size = 1 }: Posture) {
  const [sinYaw, cosYaw] = [Math.sin(yaw), Math.cos(yaw)];
  const [sinPitch, cosPitch] = [Math.sin(pitch), Math.cos(pitch)];
  const [sinRoll, cosRoll] = [Math.sin(roll), Math.cos(roll)];
  const place = { x: 0, y: 0, z: 0 };
  return (x: number, y: number, z: number) => {
    const offsetX = (x - at[0]) / size;
    const offsetY = (y - at[1]) / size;
    const offsetZ = (z - at[2]) / size;
    /* Undo the lean first, then the turn, and then the nod. */
    const leanX = offsetX * cosRoll - offsetZ * sinRoll;
    const leanZ = offsetX * sinRoll + offsetZ * cosRoll;
    const turnX = leanX * cosYaw - offsetY * sinYaw;
    const turnY = leanX * sinYaw + offsetY * cosYaw;
    place.x = turnX;
    place.y = turnY * cosPitch + leanZ * sinPitch;
    place.z = -turnY * sinPitch + leanZ * cosPitch;
    return place;
  };
}

/* And back again. */
export function outOfPosture({ at, yaw = 0, pitch = 0, roll = 0, size = 1 }: Posture, [x, y, z]: Vector): Vector {
  const turnY = y * Math.cos(pitch) - z * Math.sin(pitch);
  const leanZ = y * Math.sin(pitch) + z * Math.cos(pitch);
  const leanX = x * Math.cos(yaw) + turnY * Math.sin(yaw);
  return [
    at[0] + (leanX * Math.cos(roll) + leanZ * Math.sin(roll)) * size,
    at[1] + (turnY * Math.cos(yaw) - x * Math.sin(yaw)) * size,
    at[2] + (leanZ * Math.cos(roll) - leanX * Math.sin(roll)) * size,
  ];
}

export function inPosture(posture: Posture, shape: Distance): Distance {
  const into = intoPosture(posture);
  const { size = 1 } = posture;
  return (x, y, z) => {
    const place = into(x, y, z);
    return shape(place.x, place.y, place.z) * size;
  };
}

/* Saves time: far away from it nobody has to know the exact distance. */
export function withinBall([middleX, middleY, middleZ]: Vector, radius: number, shape: Distance): Distance {
  return (x, y, z) => {
    const toBall = Math.hypot(x - middleX, y - middleY, z - middleZ) - radius;
    return toBall > radius * 0.35 ? toBall : shape(x, y, z);
  };
}
