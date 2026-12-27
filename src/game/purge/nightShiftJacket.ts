/* The quilted jacket of the Night Shift, the kind that every watchman in a cold place has, and the shape of
   whoever is in it. */

import { across, ballAround, between, crumpled, darker, minus, plus } from "./bodyParts";
import type { BodyShape } from "./bodyPictures";
import { blendShapes, egg, limb, together, type Distance } from "./bodyShapes";
import type { Limb, NightBones } from "./nightShiftPoses";
import type { Color } from "./screen";

const JACKET: Color = [84, 88, 84];
const STITCH: Color = [48, 50, 50];
const TORN: Color = [168, 162, 146];

/* extra: for whatever is worn on top of it. */
export const torsoOf = ({ waist, belly, chest, top }: NightBones, extra: number): Distance => {
  const widen = (radius: number) => radius + extra;
  const shoulders = plus(top.at, top.up, -0.035);
  return together(
    [
      limb(across(waist.at, -0.036), across(waist.at, 0.036), widen(0.076)),
      limb(across(belly.at, -0.034), across(belly.at, 0.034), widen(0.076)),
      limb(across(chest.at, -0.056), across(chest.at, 0.056), widen(0.08)),
      limb(across(shoulders, -0.078), across(shoulders, 0.078), widen(0.064)),
      /* That back. */
      egg(plus(plus(chest.at, chest.out, -0.03), chest.up, 0.045), [widen(0.108), widen(0.076), widen(0.094)]),
    ],
    0.05,
  );
};

/* ---------- its parts ---------- */

/* It goes this far down the thighs, also when they are bent. */
const SKIRT = 0.56;
/* It was made for somebody with shorter arms. */
const SLEEVE = 0.66;

function skirtOf([left, right]: NightBones["legs"]): Distance {
  const halfOf = ({ start, joint }: Limb, side: number): Distance => {
    return limb(across(start, side * 0.006), across(between(start, joint, SKIRT), side * 0.016), 0.077, 0.078);
  };
  return together([halfOf(left, -1), halfOf(right, 1)], 0.04);
}

function collarOf({ top }: NightBones): Distance {
  const piece = (side: number, low: number, high: number): Distance => {
    const from = plus(across(top.at, side * 0.046), top.out, low);
    const to = plus(plus(across(top.at, side * 0.05), top.up, 0.034), top.out, high);
    return limb(from, to, 0.03, 0.022);
  };
  return together([piece(-1, -0.012, 0), piece(0, -0.046, -0.05), piece(1, -0.012, 0)], 0.03);
}

const sleeveOf = ({ start, joint, end }: Limb): Distance => {
  return together(
    [
      egg(start, [0.064, 0.064, 0.062]),
      limb(start, joint, 0.055, 0.043),
      limb(joint, between(joint, end, SLEEVE), 0.0435, 0.0425),
    ],
    0.02,
  );
};

/* ---------- the quilting ---------- */

/* 0 between two seams, and 1 right on one. */
const seamAt = (phase: number): number => (1 - Math.abs(Math.sin(phase))) ** 5;

/* Around an arm. */
function angleAround({ start, end }: Limb, x: number, y: number, z: number): number {
  const way = minus(end, start);
  const length = Math.hypot(...way) || 1;
  const offset = minus([x, y, z], start);
  const along = (offset[0] * way[0] + offset[1] * way[1] + offset[2] * way[2]) / length;
  const beside = minus(offset, plus([0, 0, 0], way, along / length));
  return Math.atan2(beside[0], beside[1] - beside[2] * 0.6);
}

/* ---------- all of it ---------- */

export function jacketOf(bones: NightBones): BodyShape {
  const { waist, belly, chest, top, arms, legs } = bones;
  const [torso, skirt, collar] = [torsoOf(bones, 0), skirtOf(legs), collarOf(bones)];
  const [left, right] = arms.map(sleeveOf);
  const body: Distance = (x, y, z) => {
    const trunk = blendShapes(torso(x, y, z), skirt(x, y, z), 0.05);
    return blendShapes(trunk, collar(x, y, z), 0.02);
  };
  /* The seams run along the arms, and from the neck down. */
  const phaseOf = (x: number, y: number, z: number): number => {
    const [toLeft, toRight] = [left(x, y, z), right(x, y, z)];
    const isBody = body(x, y, z) <= Math.min(toLeft, toRight);
    if (isBody) return Math.atan2(x, y - waist.at[1]) * 7;
    return angleAround(toLeft < toRight ? arms[0] : arms[1], x, y, z) * 3.5;
  };
  const cloth = crumpled(
    (x, y, z) => blendShapes(body(x, y, z), Math.min(left(x, y, z), right(x, y, z)), 0.026),
    0.0056,
    23,
  );
  const hem = legs.map(({ start, joint }) => between(start, joint, SKIRT));
  const elbowsAndHands = arms.flatMap(({ joint, end }) => [joint, end]);
  return {
    distance: (x, y, z) => {
      const distance = cloth(x, y, z);
      return distance > 0.02 ? distance : distance + seamAt(phaseOf(x, y, z)) * 0.0075;
    },
    color: JACKET,
    colorAt: (x, y, z) => {
      /* Here and there the wool comes out. */
      const tear = Math.sin(x * 33 + Math.sin(z * 29) * 2.2) * Math.sin(z * 37 + y * 31);
      if (tear > 0.93) return TORN;
      if (seamAt(phaseOf(x, y, z)) > 0.42) return STITCH;
      const oily = Math.max(0, Math.sin(x * 19 + z * 13) * Math.sin(z * 23 - y * 17));
      return darker(JACKET, 0.98 - oily * 0.3 + Math.sin(x * 510 + z * 430) * 0.04);
    },
    dye: null,
    shine: 0.05,
    isDusty: true,
    thick: 0.12,
    around: ballAround([waist.at, belly.at, chest.at, top.at, ...elbowsAndHands, ...hem], 0.12),
  };
}
