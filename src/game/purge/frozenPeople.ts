/* The people in the ICE. Not standing in a row, but the way they ended up: one on their knees with their face
   and both hands against the inside, one upside down, one with their back to everybody, and a leg. Whoever
   walks around it finds two more.

   Places are in the space of the ice: x goes to the right for somebody in front of it, y comes out of it, and z
   goes up. The front of the ice is at about 0.23. */

import {
  ballAround,
  between,
  type ColorAt,
  cross,
  crumpled,
  darker,
  EYE,
  faceColor,
  faceShape,
  frosted,
  type FrozenShape,
  hairShape,
  handShape,
  minus,
  normalize,
  plus,
  SKIN,
} from "./bodyParts";
import {
  blendShapes,
  type Distance,
  inPosture,
  intoPosture,
  limb,
  type Posture,
  together,
  withinBall,
} from "./bodyShapes";
import { LEG, THINGS, YOUR_THINGS } from "./frozenThings";
import type { Vector } from "./model";
import type { Color } from "./screen";

/* How tall somebody is. Ice makes everything in it look a bit bigger. */
export const TALL = 0.88;

/* ---------- somebody ---------- */

interface Arm {
  elbow: Vector;
  wrist: Vector;
  hand: Omit<Posture, "at" | "size">;
  curl: number;
}

interface Leg {
  knee: Vector;
  ankle: Vector;
  toes: Vector;
}

interface Somebody {
  head: Omit<Posture, "size">;
  neck: Vector;
  /* Between the lowest ribs. */
  belly: Vector;
  hips: Vector;
  /* From the middle to the right shoulder, as seen from in front of the ice. About one long. */
  across: Vector;
  left: Arm;
  right: Arm;
  leftLeg: Leg;
  rightLeg: Leg;
  /* They look away from the front of the ice. */
  isTurnedAway?: boolean;
  jacket: Color;
  trousers: Color;
  hair: Color;
  /* Under the jacket. */
  tie?: Color;
}

const SHOE: Color = [30, 28, 30];
const SHIRT: Color = [176, 176, 170];

/* How far a spot is from the wrist, back along the arm. */
function fromWrist({ elbow, wrist }: Arm, spot: Vector): number {
  const offset = minus(spot, wrist);
  if (Math.hypot(...offset) > 0.09) return Infinity;
  const back = normalize(minus(elbow, wrist));
  return offset[0] * back[0] + offset[1] * back[1] + offset[2] * back[2];
}

/* A jacket that is open at the top: a shirt, and a tie in the middle of it. With seams, a collar, and cuffs. */
function clothColor({ neck, belly, across, left, right, jacket, tie }: Somebody): ColorAt {
  const side = normalize(across);
  const down = normalize(minus(belly, neck));
  const out = normalize(cross(minus(neck, belly), side));
  return (x, y, z) => {
    const spot: Vector = [x, y, z];
    const cuff = Math.min(fromWrist(left, spot), fromWrist(right, spot));
    if (tie && cuff < 0.006) return SHIRT;
    if (cuff < 0.013 && cuff > (tie ? 0.006 : 0.009)) return darker(jacket, 0.45);
    const offset = minus(spot, neck);
    const along = offset[0] * down[0] + offset[1] * down[1] + offset[2] * down[2];
    const beside = Math.abs(offset[0] * side[0] + offset[1] * side[1] + offset[2] * side[2]);
    const isInFront = offset[0] * out[0] + offset[1] * out[1] + offset[2] * out[2] > 0;
    const lapel = 0.036 - along * 0.27;
    const isOpen = tie && isInFront && along > -0.05 && along < 0.115 && beside < lapel;
    if (isOpen) return beside < 0.0075 + along * 0.05 && along > 0.004 ? tie : SHIRT;
    const isLapel = isInFront && along < 0.12 && Math.abs(beside - lapel - 0.004) < 0.0035;
    const isBackSeam = !isInFront && beside < 0.0022 && along > 0;
    const isCollar = along < -0.004 && along > -0.012 && beside < 0.045;
    if (isLapel || isBackSeam || isCollar) return darker(jacket, 0.5);
    return frosted(jacket, x, y, z);
  };
}

function shapesOf(person: Somebody, seed: number): FrozenShape[] {
  const { neck, belly, hips, left, right, leftLeg, rightLeg, jacket, trousers, hair } = person;
  const size = TALL;
  const across = normalize(person.across);
  const spine = normalize(minus(neck, belly));
  const out = normalize(cross(spine, across));
  const chest = between(belly, neck, 0.62);
  const shoulder = (side: 1 | -1) => plus(plus(neck, across, side * 0.1 * size), spine, -0.028 * size);
  const hip = (side: 1 | -1) => plus(hips, across, side * 0.05 * size);
  const shoulders: [Vector, Vector] = [shoulder(-1), shoulder(1)];

  const torso = together(
    [
      limb(plus(chest, across, -0.045 * size), plus(chest, across, 0.045 * size), 0.066 * size),
      limb(plus(chest, out, 0.012 * size), belly, 0.066 * size, 0.06 * size),
      limb(plus(belly, across, -0.028 * size), plus(belly, across, 0.028 * size), 0.058 * size),
      limb(belly, hips, 0.062 * size, 0.066 * size),
      limb(shoulders[0], neck, 0.036 * size, 0.032 * size),
      limb(shoulders[1], neck, 0.036 * size, 0.032 * size),
      limb(shoulders[0], left.elbow, 0.037 * size, 0.03 * size),
      limb(left.elbow, left.wrist, 0.031 * size, 0.024 * size),
      limb(shoulders[1], right.elbow, 0.037 * size, 0.03 * size),
      limb(right.elbow, right.wrist, 0.031 * size, 0.024 * size),
    ],
    0.026 * size,
  );
  /* The jacket is wider than what's in it, and it ends below the hips. */
  const hem = plus(hips, spine, -0.05 * size);
  const waist = between(belly, hips, 0.2);
  const flap = (side: 1 | -1) => {
    const [top, end] = [plus(waist, across, side * 0.02 * size), plus(hem, across, side * 0.05 * size)];
    return limb(top, end, 0.062 * size, 0.071 * size);
  };
  const skirt = together([flap(-1), flap(1)], 0.05 * size);
  const jacketShape: Distance = (x, y, z) => {
    const toHem = (hem[0] - x) * spine[0] + (hem[1] - y) * spine[1] + (hem[2] - z) * spine[2];
    return Math.min(torso(x, y, z), Math.max(skirt(x, y, z), toHem));
  };
  const legs = together(
    [
      limb(plus(hips, across, -0.03 * size), plus(hips, across, 0.03 * size), 0.069 * size),
      limb(hip(-1), leftLeg.knee, 0.06 * size, 0.043 * size),
      limb(leftLeg.knee, leftLeg.ankle, 0.043 * size, 0.032 * size),
      limb(hip(1), rightLeg.knee, 0.06 * size, 0.043 * size),
      limb(rightLeg.knee, rightLeg.ankle, 0.043 * size, 0.032 * size),
    ],
    0.02 * size,
  );
  const joints = [neck, belly, hips, left.elbow, left.wrist, right.elbow, right.wrist, ...shoulders];
  const knees = [hips, leftLeg.knee, leftLeg.ankle, rightLeg.knee, rightLeg.ankle];
  const { head } = person;
  const headPosture = { ...head, size };
  const throat = limb(plus(neck, spine, -0.02 * size), head.at, 0.034 * size, 0.034 * size);
  const faceOnNeck: Distance = (x, y, z) => {
    return blendShapes(inPosture(headPosture, faceShape)(x, y, z), throat(x, y, z), 0.014 * size);
  };
  const headBall = { middle: between(head.at, neck, 0.25), radius: 0.095 * size };
  const shapes: FrozenShape[] = [
    {
      stuff: "cloth",
      color: jacket,
      colorAt: clothColor(person),
      distance: crumpled(jacketShape, 0.0075, seed),
      thick: 0.11,
      around: ballAround(joints, 0.08),
    },
    {
      stuff: "trousers",
      color: trousers,
      colorAt: (x, y, z) => frosted(trousers, x, y, z),
      distance: crumpled(legs, 0.0065, seed + 9),
      thick: 0.09,
      around: ballAround(knees, 0.08),
    },
    {
      stuff: "skin",
      color: SKIN,
      colorAt: faceColor(headPosture),
      distance: faceOnNeck,
      thick: 0.09,
      around: headBall,
    },
    { stuff: "hair", color: hair, distance: inPosture(headPosture, hairShape), thick: 0.09, around: headBall },
  ];
  for (const [arm, side] of [[left, -1], [right, 1]] as [Arm, 1 | -1][]) {
    /* With the palm to the front the thumbs are on the inside. */
    const thumbSide = (person.isTurnedAway ? side : -side) as 1 | -1;
    const posture = { at: arm.wrist, ...arm.hand, size: size * 1.06 };
    const middle = plus(arm.wrist, minus(arm.wrist, arm.elbow), 0.25);
    const distance = inPosture(posture, handShape(thumbSide, arm.curl));
    shapes.push({ stuff: "skin", color: SKIN, distance, thick: 0.022, around: { middle, radius: 0.14 * size } });
  }
  for (const leg of [leftLeg, rightLeg]) {
    const sole = limb(leg.ankle, leg.toes, 0.034 * size, 0.029 * size);
    const around = ballAround([leg.ankle, leg.toes], 0.06);
    shapes.push({ stuff: "shoe", color: SHOE, distance: sole, thick: 0.06, around });
  }
  return shapes.map((shape) => {
    const { middle, radius } = shape.around;
    return { ...shape, distance: withinBall(middle, radius, shape.distance) };
  });
}

/* ---------- where everybody is ---------- */

/* On their knees. Their eyes are exactly as high as those of whoever is stuck to the ice. */
const HEAD_OF_FIRST: Omit<Posture, "size"> = { at: [0.01, 0.148, 0.615], yaw: 0.16, pitch: 0.05, roll: 0.13 };

const FIRST: Somebody = {
  head: HEAD_OF_FIRST,
  neck: [-0.005, 0.098, 0.52],
  belly: [-0.02, 0.085, 0.36],
  hips: [-0.03, 0.02, 0.215],
  across: [1, 0.1, 0.1],
  left: { elbow: [-0.2, 0.12, 0.35], wrist: [-0.185, 0.192, 0.475], hand: { roll: -0.22, pitch: 0.06 }, curl: 0.55 },
  right: { elbow: [0.205, 0.135, 0.5], wrist: [0.185, 0.2, 0.64], hand: { roll: 0.1 }, curl: 0.12 },
  leftLeg: { knee: [-0.115, 0.165, 0.085], ankle: [-0.12, -0.05, 0.05], toes: [-0.12, -0.13, 0.03] },
  rightLeg: { knee: [0.075, 0.17, 0.09], ankle: [0.1, -0.05, 0.05], toes: [0.1, -0.13, 0.03] },
  jacket: [58, 66, 84],
  trousers: [40, 40, 46],
  hair: [44, 36, 32],
  tie: [62, 40, 44],
};

/* Upside down, and nobody knows for how long. */
const SECOND: Somebody = {
  head: { at: [-0.545, 0.085, 0.335], yaw: -0.5, pitch: 0.2, roll: Math.PI - 0.32 },
  neck: [-0.575, 0.035, 0.435],
  belly: [-0.62, -0.005, 0.6],
  hips: [-0.6, -0.03, 0.76],
  across: [-0.92, 0.3, -0.2],
  left: { elbow: [-0.4, 0.09, 0.36], wrist: [-0.355, 0.15, 0.215], hand: { roll: 2.75, pitch: 0.2 }, curl: 0.75 },
  right: { elbow: [-0.77, 0.12, 0.5], wrist: [-0.76, 0.195, 0.63], hand: { roll: -0.12, pitch: 0.62 }, curl: 0.35 },
  leftLeg: { knee: [-0.44, 0.05, 0.95], ankle: [-0.4, -0.06, 1.15], toes: [-0.35, 0.0, 1.22] },
  rightLeg: { knee: [-0.72, 0.03, 0.97], ankle: [-0.62, -0.09, 1.14], toes: [-0.6, -0.02, 1.23] },
  jacket: [150, 146, 138],
  trousers: [54, 50, 44],
  hair: [62, 48, 36],
};

/* This one didn't want to see it. */
const THIRD: Somebody = {
  head: { at: [0.6, -0.015, 0.93], yaw: Math.PI + 0.35, pitch: -0.5, roll: 0.16 },
  neck: [0.6, 0.02, 0.83],
  belly: [0.585, 0.03, 0.66],
  hips: [0.59, 0.01, 0.52],
  across: [-1, 0.18, 0.06],
  left: { elbow: [0.74, 0.02, 0.62], wrist: [0.72, -0.07, 0.5], hand: { roll: Math.PI, yaw: 1 }, curl: 0.6 },
  right: {
    elbow: [0.42, 0.075, 0.64],
    wrist: [0.4, 0.165, 0.52],
    hand: { roll: 2.9, yaw: 0.2, pitch: 0.25 },
    curl: 0.5,
  },
  leftLeg: { knee: [0.655, 0.03, 0.28], ankle: [0.65, -0.03, 0.06], toes: [0.66, -0.1, 0.035] },
  rightLeg: { knee: [0.535, 0.05, 0.27], ankle: [0.51, 0.0, 0.07], toes: [0.5, -0.07, 0.035] },
  isTurnedAway: true,
  jacket: [92, 84, 70],
  trousers: [44, 46, 54],
  hair: [30, 27, 26],
};

/* On the other side of the block, where nobody looks. This one tried to get out at the back. Written down as if they
   stood at the front, and then turned around. */
const FOURTH: Somebody = {
  head: { at: [0.015, 0.142, 0.79], yaw: -0.2, pitch: -0.25, roll: -0.1 },
  neck: [0, 0.095, 0.7],
  belly: [0.01, 0.06, 0.53],
  hips: [0.02, 0.0, 0.38],
  across: [1, 0.05, -0.08],
  left: { elbow: [-0.17, 0.12, 0.74], wrist: [-0.13, 0.192, 0.89], hand: { roll: 0.12 }, curl: 0.2 },
  right: { elbow: [0.19, 0.12, 0.56], wrist: [0.175, 0.195, 0.7], hand: { roll: 0.2 }, curl: 0.65 },
  leftLeg: { knee: [-0.06, 0.11, 0.21], ankle: [-0.07, -0.02, 0.05], toes: [-0.08, 0.06, 0.035] },
  rightLeg: { knee: [0.09, 0.09, 0.2], ankle: [0.1, -0.07, 0.06], toes: [0.11, 0.0, 0.035] },
  jacket: [104, 112, 104],
  trousers: [52, 48, 44],
  hair: [84, 78, 70],
};

/* And one on the floor of it, curled up. That one had given up first. */
const FIFTH: Somebody = {
  head: { at: [-0.5, -0.47, 0.115], yaw: 0.1, pitch: -0.4, roll: -Math.PI / 2 + 0.2 },
  neck: [-0.41, -0.5, 0.105],
  belly: [-0.24, -0.53, 0.1],
  hips: [-0.09, -0.5, 0.095],
  across: [0.05, -0.25, -1],
  left: { elbow: [-0.3, -0.36, 0.14], wrist: [-0.42, -0.33, 0.12], hand: { roll: -1.4, pitch: 0.3 }, curl: 1 },
  right: { elbow: [-0.27, -0.37, 0.06], wrist: [-0.39, -0.31, 0.05], hand: { roll: -1.5, pitch: 0.3 }, curl: 0.9 },
  leftLeg: { knee: [-0.12, -0.31, 0.13], ankle: [0.09, -0.37, 0.12], toes: [0.12, -0.3, 0.12] },
  rightLeg: { knee: [-0.09, -0.3, 0.055], ankle: [0.13, -0.38, 0.05], toes: [0.17, -0.31, 0.05] },
  jacket: [120, 96, 78],
  trousers: [44, 44, 50],
  hair: [52, 40, 32],
};

/* Half a turn around this spot. */
function turnedAround(shapes: FrozenShape[], middleX: number, middleY: number): FrozenShape[] {
  return shapes.map((shape) => {
    const { colorAt } = shape;
    const [x, y, z] = shape.around.middle;
    return {
      ...shape,
      distance: (atX, atY, atZ) => shape.distance(middleX - atX, middleY - atY, atZ),
      colorAt: colorAt && ((atX, atY, atZ) => colorAt(middleX - atX, middleY - atY, atZ)),
      around: { ...shape.around, middle: [middleX - x, middleY - y, z] },
    };
  });
}

/* ---------- somebody the player knows ---------- */

export const CANVAS: Color = [176, 168, 148];

/* The jacket from the second floor, with everything that was in its pockets. */
const YOU: Somebody = { ...FIRST, tie: undefined, jacket: CANVAS, trousers: [70, 66, 60], hair: [40, 36, 34] };

export function everybodyInside(hasPlayerInside: boolean): FrozenShape[] {
  const first = hasPlayerInside ? [...shapesOf(YOU, 1), ...YOUR_THINGS] : shapesOf(FIRST, 1);
  const atTheBack = turnedAround(shapesOf(FOURTH, 11), 0.18, -0.77);
  const others = [SECOND, THIRD, FIFTH].flatMap((person, index) => shapesOf(person, 4 + index * 3));
  return [...first, ...others, ...atTheBack, ...LEG, ...THINGS];
}

/* ---------- the one in front ---------- */

const intoHead = intoPosture({ ...HEAD_OF_FIRST, size: TALL });

/* Where a spot is on one of the two eyes: across from -1 to 1, and up from -1 to 1. Null beside them. */
export function placeOnEye(x: number, y: number, z: number): { across: number; up: number } | null {
  const place = intoHead(x, y, z);
  const across = (Math.abs(place.x) - EYE.x) / EYE.radius;
  const up = (place.z - EYE.z) / EYE.radius;
  const isInside = Math.hypot(across, up * 1.35) < 1.02 && place.y > 0.036;
  return isInside ? { across: place.x < 0 ? -across : across, up } : null;
}

/* In front of the mouth, on the inside of the ice. */
export const MOUTH_AT = { x: 0.012, z: 0.585 };
