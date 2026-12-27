/* Heads, hands and wet cloth, out of the soft shapes in bodyShapes.ts. Used for the people in the ICE, and for the
   player's own hands on it. */

import { blendShapes, carve, egg, intoPosture, limb, slab, together, type Distance, type Posture } from "./bodyShapes";
import type { Vector } from "./model";
import type { Color } from "./screen";
import { hashTile } from "./walls";

export type ColorAt = (x: number, y: number, z: number) => Color;
export type Stuff = "skin" | "hair" | "cloth" | "trousers" | "shoe" | "thing";

export interface FrozenShape {
  stuff: Stuff;
  color: Color;
  distance: Distance;
  /* For what isn't the same colour everywhere, like a face. */
  colorAt?: ColorAt;
  /* How far it goes on behind its front. */
  thick: number;
  /* It is somewhere in this ball. */
  around: { middle: Vector; radius: number };
}

/* Of somebody who is still warm, and of somebody who isn't. */
export const WARM_SKIN: Color = [172, 154, 146];
export const SKIN: Color = [138, 134, 138];

export const plus = (a: Vector, b: Vector, share = 1): Vector => {
  return [a[0] + b[0] * share, a[1] + b[1] * share, a[2] + b[2] * share];
};
/* The same place, but further to one side. */
export const across = (a: Vector, side: number): Vector => [a[0] + side, a[1], a[2]];
export const between = (a: Vector, b: Vector, share: number): Vector => {
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];
};
export const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const normalize = (a: Vector): Vector => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
export const cross = (a: Vector, b: Vector): Vector => {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
};

/* Around all of these spots. */
export function ballAround(points: Vector[], margin: number) {
  const middle = points.reduce((sum, point) => plus(sum, point, 1 / points.length), [0, 0, 0] as Vector);
  const radius = Math.max(...points.map((point) => Math.hypot(...minus(point, middle)))) + margin;
  return { middle, radius };
}

/* ---------- a head ---------- */

/* In its own space, for somebody who is one tile tall: x to the right of whoever looks at it, y out of the face. */
export const EYE = { x: 0.0185, y: 0.0415, z: 0.006, radius: 0.0116 };

/* Two eggs: this one, and the same one on the other side. */
const onBothSides = ([x, y, z]: Vector, size: Vector): Distance => {
  return together([egg([x, y, z], size), egg([-x, y, z], size)], 0.003);
};

const HEAD_PARTS = {
  skull: egg([0, -0.01, 0.022], [0.043, 0.054, 0.05]),
  face: egg([0, 0.012, -0.018], [0.034, 0.038, 0.05]),
  cheeks: onBothSides([0.023, 0.034, -0.012], [0.013, 0.012, 0.012]),
  brow: limb([-0.022, 0.041, 0.019], [0.022, 0.041, 0.019], 0.0075),
  nose: limb([0, 0.047, 0.01], [0, 0.0605, -0.0125], 0.0048, 0.0078),
  nostrils: limb([-0.007, 0.0535, -0.014], [0.007, 0.0535, -0.014], 0.0052),
  chin: egg([0, 0.034, -0.058], [0.016, 0.013, 0.011]),
  upperLip: limb([-0.012, 0.046, -0.0295], [0.012, 0.046, -0.0295], 0.0045),
  lowerLip: limb([-0.01, 0.045, -0.041], [0.01, 0.045, -0.041], 0.005),
  mouth: egg([0, 0.05, -0.0352], [0.0135, 0.016, 0.0042]),
  leftSocket: egg([-EYE.x, 0.0525, 0.006], [0.0125, 0.0095, 0.0085]),
  rightSocket: egg([EYE.x, 0.0525, 0.006], [0.0125, 0.0095, 0.0085]),
  leftEye: egg([-EYE.x, EYE.y - 0.0035, EYE.z], [EYE.radius, EYE.radius, EYE.radius * 0.94]),
  rightEye: egg([EYE.x, EYE.y - 0.0035, EYE.z], [EYE.radius, EYE.radius, EYE.radius * 0.94]),
  ears: onBothSides([0.0435, -0.004, 0.001], [0.0055, 0.011, 0.016]),
};

export const faceShape: Distance = (x, y, z) => {
  const parts = HEAD_PARTS;
  let distance = blendShapes(parts.skull(x, y, z), parts.face(x, y, z), 0.02);
  distance = blendShapes(distance, parts.cheeks(x, y, z), 0.014);
  distance = blendShapes(distance, parts.brow(x, y, z), 0.01);
  distance = blendShapes(distance, parts.chin(x, y, z), 0.012);
  distance = carve(distance, Math.min(parts.leftSocket(x, y, z), parts.rightSocket(x, y, z)), 0.007);
  distance = Math.min(distance, parts.leftEye(x, y, z), parts.rightEye(x, y, z));
  distance = blendShapes(distance, Math.min(parts.nose(x, y, z), parts.nostrils(x, y, z)), 0.0065);
  distance = blendShapes(distance, Math.min(parts.upperLip(x, y, z), parts.lowerLip(x, y, z)), 0.004);
  distance = carve(distance, parts.mouth(x, y, z), 0.003);
  return Math.min(distance, parts.ears(x, y, z));
};

const TOP_OF_HAIR = egg([0, -0.014, 0.027], [0.0475, 0.0565, 0.0525]);
const NECK_HAIR = egg([0, -0.028, -0.008], [0.039, 0.031, 0.036]);

/* Wet when it froze, so it sticks to the head, and some of it hangs loose. */
export const hairShape: Distance = (x, y, z) => {
  const cap = Math.min(TOP_OF_HAIR(x, y, z), NECK_HAIR(x, y, z));
  const strands = Math.sin(x * 620 + Math.sin(z * 90) * 2.4) * 0.0016 + Math.sin(x * 210 + y * 160) * 0.0018;
  const hairline = y * 0.86 - z * 0.62 - 0.012 + Math.sin(x * 330) * 0.004;
  return Math.max(cap - strands, hairline);
};

const LIPS: Color = [66, 54, 76];
const BRUISED: Color = [72, 60, 80];
const BITTEN: Color = [120, 84, 92];
const RIME: Color = [196, 206, 212];

/* Blue lips, dark rings around the eyes, a red nose, and white eyebrows. */
export function faceColor(posture: Posture): ColorAt {
  const into = intoPosture(posture);
  return (worldX, worldY, worldZ) => {
    const { x, y, z } = into(worldX, worldY, worldZ);
    if (y < 0.02) return Math.abs(x) > 0.038 ? BITTEN : SKIN;
    const speckle = Math.sin(x * 900 + Math.sin(z * 700) * 3) * Math.sin(z * 1100 + x * 300);
    const isBrow = Math.abs(z - 0.0205) < 0.0042 && Math.abs(Math.abs(x) - 0.019) < 0.0125;
    if (isBrow) return speckle > 0.45 ? RIME : [78, 64, 60];
    if (Math.abs(x) < 0.0135 && Math.abs(z + 0.0352) < 0.0095) return LIPS;
    if (Math.hypot((Math.abs(x) - EYE.x) / 0.0165, (z - 0.004) / 0.0125) < 1) return BRUISED;
    if (Math.hypot(x / 0.011, (z + 0.011) / 0.009) < 1) return BITTEN;
    /* Frost in every wrinkle, and hollow cheeks. */
    if (speckle > 0.8) return [158, 166, 174];
    const isHollow = z < -0.008 && Math.abs(Math.abs(x) - 0.028) < 0.008;
    return isHollow || (z < -0.022 && speckle > 0.3) ? [100, 94, 104] : SKIN;
  };
}

/* ---------- a hand ---------- */

/* Its palm looks along y, and its fingers go up. x is to the right of whoever looks at the palm. */
export function handShape(thumbSide: 1 | -1, curl: number): Distance {
  const bend = (length: number, share: number): Vector => {
    return [0, -Math.sin(curl * share) * length, Math.cos(curl * share) * length];
  };
  const palm = slab([0, 0, 0.022], [0.0225, 0.0085, 0.026], 0.0085);
  const shapes: Distance[] = [];
  const lengths = [0.034, 0.041, 0.038, 0.029];
  lengths.forEach((length, finger) => {
    const spread = (finger - 1.5) * -thumbSide;
    const root: Vector = [spread * 0.0115, 0, 0.044 - Math.abs(spread) * 0.002];
    const lean = spread * 0.0035;
    const knuckle = plus(plus(root, bend(length * 0.55, 0.6)), [lean, 0, 0]);
    const tip = plus(plus(knuckle, bend(length * 0.5, 1.5)), [lean, 0, 0]);
    shapes.push(limb(root, knuckle, 0.0062, 0.0056), limb(knuckle, tip, 0.0056, 0.0046));
  });
  const base: Vector = [thumbSide * 0.017, 0.002, 0.008];
  const joint: Vector = [thumbSide * 0.034, 0.004, 0.027];
  shapes.push(limb(base, joint, 0.0095, 0.0068), limb(joint, [thumbSide * 0.043, 0.004, 0.045], 0.0068, 0.0052));
  const fingers = together(shapes, 0.0025);
  return (x, y, z) => blendShapes(palm(x, y, z), fingers(x, y, z), 0.006);
}

/* ---------- cloth ---------- */

export const darker = (color: Color, share: number): Color => {
  return [color[0] * share, color[1] * share, color[2] * share];
};

/* From 0 to 1 on the ridge of a fold. Real cloth has thin ridges with wide valleys in between, never the same
   twice. */
function ridge(phase: number): number {
  const height = 1 - Math.abs(Math.sin(phase));
  return height * height * height;
}

/* Cloth that was soaking wet: a few long folds that run around and across, and small ones between them. */
export function crumpled(shape: Distance, strength: number, seed: number): Distance {
  return (x, y, z) => {
    const distance = shape(x, y, z);
    if (distance > 0.02) return distance - strength;
    const warp = Math.sin(x * 21 + z * 9 + seed) * 1.5 + Math.sin(y * 33 - z * 27 + seed * 2.3) * 1.2;
    const long = ridge((z * 0.86 + x * 0.42 + y * 0.3) * 34 + warp);
    const crossing = ridge((z * 0.5 - x * 0.8 + y * 0.4) * 41 + warp * 1.7 + seed);
    const small = ridge((z * 0.7 + x * 0.6) * 97 + warp * 3.1);
    /* Not every fold is there everywhere. */
    const isThere = 0.5 + 0.5 * Math.sin(x * 13 - z * 17 + y * 11 + seed * 3);
    const height = long * 0.75 + crossing * isThere * 0.55 + small * (1 - isThere) * 0.22;
    return distance - (height - 0.25) * strength;
  };
}

/* Frost has settled on it: single crystals, and more of them in some places than in others. */
export function frosted(color: Color, x: number, y: number, z: number): Color {
  const patch = Math.sin(x * 57 + Math.sin(z * 43 + y * 21) * 2.3) * Math.sin(z * 71 - x * 24 + y * 39);
  const crystal = (hashTile(Math.floor((x + y) * 270) + 4000, Math.floor((z - y * 0.6) * 270) + 900) % 100) / 100;
  const share = crystal > 0.93 - Math.max(0, patch) * 0.42 ? 0.3 : 0;
  const worn = 0.9 + crystal * 0.14;
  return [
    color[0] * worn + (RIME[0] - color[0]) * share,
    color[1] * worn + (RIME[1] - color[1]) * share,
    color[2] * worn + (RIME[2] - color[2]) * share,
  ];
}
