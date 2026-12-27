/* The head of the Lunch Break. The upper half is still somebody from the canteen, with a cloth tied around the
   head that has slipped down over the eyes. The lower half is the shredder from the copy room. */

import { darker, type ColorAt } from "./bodyParts";
import type { Dye } from "./bodyPictures";
import { blendShapes, carve, egg, intoPosture, limb, slab, together, type Distance, type Posture } from "./bodyShapes";
import type { Vector } from "./model";
import type { Color } from "./screen";

const CLOTH: Color = [176, 166, 146];
const SOAKED: Color = [104, 58, 46];
const CASE: Color = [70, 72, 78];
const SCRATCHED: Color = [118, 120, 126];
const STEEL: Color = [176, 180, 184];
const BONE: Color = [196, 180, 144];
const PAPER: Color = [214, 208, 190];

/* The lower jaw turns around this line. */
const HINGE: Vector = [0, -0.05, -0.02];
const WIDEST = 0.98;
/* On the corner of the machine. Green is for ready. */
export const READY_LAMP = { at: [0.098, 0.12, 0.004] as Vector, radius: 0.0075, color: [70, 255, 120] as Color };
/* The blades: the middle of both rollers, and how thick they are. */
export const ROLLERS = { ahead: 0.062, upper: -0.032, lower: -0.062, long: 0.178, thick: 0.021 };

/* From a place on the shut jaw to where it is when it's open. */
export function onJaw([x, y, z]: Vector, open: number): Vector {
  const [sin, cos] = [Math.sin(-open * WIDEST), Math.cos(-open * WIDEST)];
  const [ahead, up] = [y - HINGE[1], z - HINGE[2]];
  return [x, HINGE[1] + ahead * cos - up * sin, HINGE[2] + up * cos + ahead * sin];
}

/* And the other way round. */
function offJaw(y: number, z: number, open: number): [number, number] {
  const [sin, cos] = [Math.sin(open * WIDEST), Math.cos(open * WIDEST)];
  const [ahead, up] = [y - HINGE[1], z - HINGE[2]];
  return [HINGE[1] + ahead * cos - up * sin, HINGE[2] + up * cos + ahead * sin];
}

/* ---------- the upper half ---------- */

const skull = together(
  [egg([0, -0.022, 0.048], [0.106, 0.122, 0.092]), slab([0, 0.03, 0.012], [0.112, 0.08, 0.042], 0.034)],
  0.036,
);

/* Wet cloth lies in every hollow. Under it are two eyes that nobody has used for years. */
export const clothShape: Distance = (x, y, z) => {
  const sockets = egg([0, 0, 0], [0.031, 0.034, 0.024]);
  const hollow = sockets(Math.abs(x) - 0.046, y - 0.108, z - 0.036);
  const fold = Math.sin(z * 170 + Math.sin(x * 38) * 2.6 + y * 40) * 0.0024 + Math.sin(z * 61 - x * 24) * 0.0026;
  const wrapped = carve(skull(x, y, z) - 0.006 - fold, hollow, 0.02);
  const hem = 0.008 + Math.sin(x * 52) * 0.005;
  const knot = egg([0.012, -0.138, 0.03], [0.026, 0.02, 0.022])(x, y, z);
  const ends = Math.min(
    limb([0.012, -0.142, 0.02], [0.05, -0.172, -0.08], 0.014, 0.008)(x, y, z),
    limb([0.004, -0.142, 0.02], [-0.034, -0.164, -0.1], 0.013, 0.007)(x, y, z),
  );
  return Math.min(Math.max(wrapped, (hem - z) * 0.8), blendShapes(knot, ends, 0.012));
};

export const clothColor = (into: ReturnType<typeof intoPosture>): ColorAt => (worldX, worldY, worldZ) => {
  const { x, y, z } = into(worldX, worldY, worldZ);
  /* Something has come through where the eyes are, and run down. */
  const eye = Math.hypot((Math.abs(x) - 0.046) * 1.3, z - 0.03 + Math.max(0, 0.03 - z) * 0.4);
  const isWet = y > 0.02 && eye < 0.032 + Math.sin(x * 210) * 0.005;
  const isDirty = Math.sin(x * 47 + Math.sin(z * 58) * 2) * Math.sin(z * 71 + y * 39) > 0.5 || z < 0.018;
  if (isWet) return SOAKED;
  return isDirty ? darker(CLOTH, 0.66) : CLOTH;
};

/* The cheeks that are left. They are nailed to the metal by growing over it. */
export function cheeksShape(open: number): Distance {
  const parts = [-1, 1].flatMap((side) => {
    const upper: Vector = [side * 0.106, 0.012, 0.004];
    const lower = onJaw([side * 0.098, 0.02, -0.08], open);
    const corner = onJaw([side * 0.108, 0.07, -0.074], open);
    return [
      limb(upper, lower, 0.024, 0.02),
      limb([side * 0.108, 0.06, 0.0], corner, 0.0085, 0.0075),
      limb([side * 0.09, -0.05, 0.01], onJaw([side * 0.082, -0.04, -0.07], open), 0.034, 0.032),
    ];
  });
  return together(parts, 0.016);
}

/* ---------- the shredder ---------- */

const chance = (seed: number): number => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;

/* Its own, and those of whoever wore the coat. */
function teethOf(open: number, isUpper: boolean): Distance {
  const teeth: Distance[] = [];
  const count = isUpper ? 11 : 10;
  for (let tooth = 0; tooth < count; tooth++) {
    const x = ((tooth + 0.5) / count - 0.5) * 0.196;
    const seed = tooth * 3 + (isUpper ? 1 : 40);
    const long = 0.024 + chance(seed) * 0.024;
    const lean = (chance(seed + 1) - 0.5) * 0.014;
    const ahead = 0.112 - Math.abs(x) * 0.22;
    const root: Vector = isUpper ? [x, ahead, -0.012] : onJaw([x, ahead, -0.076], open);
    const tip: Vector = isUpper
      ? [x + lean, ahead + 0.006, -0.012 - long]
      : onJaw([x + lean, ahead + 0.006, -0.076 + long], open);
    teeth.push(limb(root, tip, 0.0086, 0.0016));
  }
  return (x, y, z) => {
    let closest = Infinity;
    for (const tooth of teeth) closest = Math.min(closest, tooth(x, y, z));
    return closest;
  };
}

/* What it hasn't finished, hanging over the lower lip. */
function stripsOf(open: number): Distance {
  const strips: Distance[] = [];
  for (let strip = 0; strip < 5; strip++) {
    const x = (strip - 2) * 0.041 + (chance(strip + 80) - 0.5) * 0.026;
    const edge = onJaw([x, 0.118, -0.078], open);
    const long = 0.06 + chance(strip + 90) * 0.13;
    const swing = (chance(strip + 95) - 0.5) * 0.03;
    strips.push(limb(edge, [x + swing, edge[1] + 0.014, edge[2] - long], 0.0042, 0.0034));
  }
  return (x, y, z) => {
    let closest = Infinity;
    for (const strip of strips) closest = Math.min(closest, strip(x, y, z));
    return closest;
  };
}

const upperCase = slab([0, 0.026, 0.0], [0.116, 0.092, 0.021], 0.012);
const lowerCase = slab([0, 0.026, -0.092], [0.106, 0.088, 0.019], 0.012);
const rollerHole = slab([0, ROLLERS.ahead, 0], [ROLLERS.long / 2 + 0.006, 0.027, 0.03], 0.004);

interface Shredder {
  shape: Distance;
  colorAt: (x: number, y: number, z: number) => Color;
  dyeAt: (x: number, y: number, z: number) => Dye;
}

export function shredderOf(open: number, undyed: Color): Shredder {
  const upperTeeth = teethOf(open, true);
  const lowerTeeth = teethOf(open, false);
  const strips = stripsOf(open);
  const upperMetal: Distance = (x, y, z) => carve(upperCase(x, y, z), rollerHole(x, y, z - ROLLERS.upper), 0.003);
  const lowerMetal: Distance = (x, y, z) => {
    const [ahead, up] = offJaw(y, z, open);
    return carve(lowerCase(x, ahead, up), rollerHole(x, ahead, up - ROLLERS.lower), 0.003);
  };
  /* Red and wet, all the way down. */
  const throatEnd = onJaw([0, -0.012, -0.07], open);
  const throat = together(
    [
      egg([0, -0.034, -0.028], [0.092, 0.04, 0.03]),
      egg([0, throatEnd[1] - 0.012, throatEnd[2]], [0.086, 0.042, 0.03]),
      limb([-0.05, -0.05, -0.03], [-0.046, throatEnd[1] - 0.03, throatEnd[2]], 0.04),
      limb([0.05, -0.05, -0.03], [0.046, throatEnd[1] - 0.03, throatEnd[2]], 0.04),
    ],
    0.02,
  );
  const teeth: Distance = (x, y, z) => Math.min(upperTeeth(x, y, z), lowerTeeth(x, y, z));
  const metal: Distance = (x, y, z) => Math.min(upperMetal(x, y, z), lowerMetal(x, y, z));
  const isThroat = (x: number, y: number, z: number) => {
    return throat(x, y, z) < Math.min(teeth(x, y, z), metal(x, y, z), strips(x, y, z));
  };
  return {
    shape: (x, y, z) => Math.min(metal(x, y, z), teeth(x, y, z), strips(x, y, z), throat(x, y, z)),
    colorAt: (x, y, z) => {
      if (isThroat(x, y, z)) return darker(undyed, 0.7 + Math.sin(y * 240 + Math.sin(x * 60) * 2) * 0.24);
      if (strips(x, y, z) < 0.002) return PAPER;
      if (teeth(x, y, z) < 0.002) return Math.sin(x * 310) > -0.2 ? BONE : STEEL;
      return Math.sin(x * 170 + z * 90) * Math.sin(y * 130 + x * 40) > 0.62 ? SCRATCHED : CASE;
    },
    dyeAt: (x, y, z) => (isThroat(x, y, z) ? "lining" : null),
  };
}

export const intoHead = (head: Posture) => intoPosture(head);
