/* What the Lunch Break looks like: a canteen coat that doesn't close any more, arms down to the floor, a bin with a
   window for a belly, and on top of that a paper shredder with teeth. */

import {
  ball,
  box,
  moved,
  plus,
  resized,
  tube,
  turned,
  type Model,
  type Painter,
  type Part,
  type Vector,
} from "./model";
import { chance } from "./modelsOffice";
import type { Color } from "./screen";

const COAT: Color = [168, 162, 146];
const STAIN: Color = [74, 52, 38];
const CASE: Color = [58, 60, 64];
const DARK: Color = [20, 20, 22];
const STEEL: Color = [150, 154, 158];
const SKIN: Color = [150, 142, 128];
const PAPER: Color = [220, 214, 196];
const TROUSERS: Color = [44, 44, 50];
const FUSE: Color = [255, 176, 70];
const FUSE_CORE: Color = [255, 226, 160];
const READY: Color = [70, 255, 120];
const JAMMED: Color = [255, 60, 40];

/* Angles are in radians, and shares run from 0 to 1. */
export interface LunchPose {
  age: number;
  /* Where it is in its walk, in steps, and how much it's walking at all. */
  step: number;
  walking: number;
  /* The mouth. */
  open: number;
  /* The arms: dragging over the floor, or stretched out and wide open. */
  reach: number;
  lean: number;
  /* How much the head hangs down. */
  sag: number;
  /* How far the blades have turned. */
  spin: number;
  isJammed: boolean;
  /* How brightly the fuse shines in its belly. */
  glow: number;
  /* On its knees. */
  down: number;
}

const SIZE = 1.1;

/* From a joint, along a bone. 0 hangs straight down, positive angles go forward, and out goes to the side. */
function along(from: Vector, forward: number, length: number, out: number): Vector {
  const inPlane = Math.cos(out) * length;
  return plus(from, [Math.sin(out) * length, Math.sin(forward) * inPlane, -Math.cos(forward) * inPlane]);
}

/* ---------- the coat, and what's under it ---------- */

const coatPainter = (seed: number): Painter => (face, across, down) => {
  const spot = chance(seed * 7, Math.floor(across * 9) + Math.floor(down * 9) * 13);
  if (spot < 0.1 + down * 0.24) return { color: STAIN, brightness: 0.95 };
  const isFold = face === "side" && Math.abs(((across * 11) % 1) - 0.5) < 0.09;
  if (isFold) return { color: COAT, brightness: 0.62 };
  return spot > 0.86 ? { color: COAT, brightness: 0.8 } : null;
};

/* Whatever it has eaten can be seen from outside: strips of paper, and sometimes something that shines. */
const bellyPainter = (glow: number, age: number): Painter => (face, across, down) => {
  if (face !== "front") return down > 0.92 || down < 0.05 ? { color: DARK, brightness: 1 } : null;
  const isFrame = across < 0.09 || across > 0.91 || down < 0.08 || down > 0.93;
  if (isFrame) return { color: CASE, brightness: 0.9 };
  const isRib = Math.abs(((down * 6) % 1) - 0.5) < 0.11;
  if (isRib) return { color: STEEL, brightness: 0.55 };

  const fromFuse = Math.hypot((across - 0.56) * 1.15, down - 0.55);
  if (glow > 0 && fromFuse < 0.09) return { color: FUSE_CORE, brightness: 1.15 * glow, glows: true };
  const flicker = 0.85 + Math.sin(age * 2.1) * 0.15;
  const shine = glow * Math.max(0, 1 - fromFuse * 2.6) * flicker;
  const strip = chance(3, Math.floor(across * 26) + Math.floor(down * 5 + across * 3) * 31);
  const isPaper = down > 0.3 + Math.sin(across * 9) * 0.05 && strip > 0.42;
  if (isPaper) {
    const color: Color = [PAPER[0] * 0.5 + 200 * shine, PAPER[1] * 0.46 + 110 * shine, PAPER[2] * 0.4 + 30 * shine];
    return { color, brightness: 0.35 + strip * 0.4 + shine * 0.5, glows: shine > 0.16 };
  }
  if (shine > 0.16) return { color: FUSE, brightness: shine * 0.75, glows: true };
  return { color: DARK, brightness: 0.8 };
};

function drawLeg({ step, walking, down }: LunchPose, side: 1 | -1): Part[] {
  if (down > 0.5) {
    const knee: Vector = [side * 0.15, 0.17, 0.055];
    return [
      tube([side * 0.09, -0.02, 0.09], knee, 0.07, TROUSERS, { endRadius: 0.056 }),
      tube(knee, [side * 0.13, -0.2, 0.045], 0.054, TROUSERS, { endRadius: 0.046 }),
      box([side * 0.13, -0.25, 0], [0.095, 0.08, 0.13], DARK),
    ];
  }
  const phase = step * Math.PI;
  const forward = Math.sin(phase) * side * 0.09 * walking;
  /* They hardly leave the floor. */
  const lift = Math.max(0, Math.cos(phase) * side) * 0.028 * walking;
  return [
    tube([side * 0.085, 0, 0.3], [side * 0.1, forward, 0.06 + lift], 0.068, TROUSERS, { endRadius: 0.05 }),
    box([side * 0.1, forward + 0.035, lift], [0.095, 0.19, 0.06], DARK),
  ];
}

const FINGERS = [-1.5, -0.5, 0.5, 1.5];

function drawArm({ reach, walking, step, age, open, down }: LunchPose, side: 1 | -1): Part[] {
  const swing = Math.sin(step * Math.PI) * 0.22 * walking * side;
  const shoulder: Vector = [side * 0.2, 0.02, 0.655];
  /* On its knees they lie on the floor in front of it. */
  const upper = 0.2 + swing + reach * (1 + side * 0.09) + down * 0.55;
  const elbow = along(shoulder, upper, 0.255, side * (0.14 + reach * 0.62 * (1 - open * 0.3)));
  const lower = upper + 0.22 + reach * 0.3 + down * 0.3 + Math.sin(age * 0.8 + side) * 0.04;
  const outwards = side * (-0.02 - reach * 0.3);
  const wrist = along(elbow, lower, 0.285, outwards);
  const fingers = FINGERS.flatMap((finger) => {
    const curl = Math.sin(age * 1.7 + finger * 2 + side) * 0.12;
    const knuckle = along(wrist, lower + 0.2 + curl, 0.085, outwards + finger * 0.24);
    const tip = along(knuckle, lower - 0.35 - curl, 0.075, outwards + finger * 0.1);
    return [
      tube(wrist, knuckle, 0.0135, SKIN, { endRadius: 0.0105 }),
      tube(knuckle, tip, 0.0105, SKIN, { endRadius: 0.003 }),
    ];
  });
  return [
    ball(shoulder, 0.062, COAT, { paint: coatPainter(side + 4) }),
    tube(shoulder, elbow, 0.05, COAT, { endRadius: 0.038, paint: coatPainter(side + 2) }),
    ball(elbow, 0.04, COAT),
    tube(elbow, wrist, 0.03, SKIN, { endRadius: 0.019 }),
    ...fingers,
  ];
}

/* ---------- the shredder ---------- */

/* Steel discs next to each other, each with a few notches. */
const bladePainter = (turnedBy: number): Painter => (face, across, down) => {
  if (face !== "side") return null;
  const disc = Math.floor(down * 27);
  if (disc % 2 === 1) return { color: DARK, brightness: 0.7 };
  const notch = (((across * 5 + turnedBy + disc * 0.37) % 1) + 1) % 1;
  return notch < 0.22 ? { color: STAIN, brightness: 0.5 } : { color: STEEL, brightness: 0.62 + notch * 0.5 };
};

const casePainter: Painter = (face, across, down) => {
  if (face === "top") {
    const isSlot = Math.abs(down - 0.5) < 0.07 && across > 0.12 && across < 0.88;
    return isSlot ? { color: DARK, brightness: 1 } : null;
  }
  if (face !== "front") return chance(5, Math.floor(across * 8)) > 0.7 ? { color: CASE, brightness: 0.7 } : null;
  /* What may go in and what may not. Nobody can read it any more. */
  const isLabel = across > 0.1 && across < 0.4 && down > 0.25 && down < 0.7;
  if (!isLabel) return null;
  return { color: PAPER, brightness: chance(6, Math.floor(across * 40)) > 0.5 ? 0.8 : 0.3 };
};

function drawTeeth(count: number, goUp: boolean): Part[] {
  const seed = goUp ? 30 : 2;
  return Array.from({ length: count }, (_, index) => {
    const x = (index - (count - 1) / 2) * 0.037;
    const long = 0.043 + chance(seed, index) * 0.032;
    const lean = (chance(seed + 1, index) - 0.5) * 0.016;
    return tube([x, 0.186, 0.01], [x + lean, 0.198, goUp ? long : -long], 0.012, STEEL, { endRadius: 0.001 });
  });
}

/* Its last meal, hanging over the edge. */
function drawStrips(age: number): Part[] {
  return Array.from({ length: 11 }, (_, index) => {
    const x = -0.13 + index * 0.026;
    const sway = Math.sin(age * 1.3 + index * 1.9) * 0.02;
    const long = 0.09 + chance(9, index) * 0.17;
    return tube([x, 0.165, 0.004], [x + sway, 0.19 + sway * 0.6, -long], 0.0052, PAPER, { endRadius: 0.004 });
  });
}

/* It gets darker the further it goes in. */
function drawThroat(open: number): Part[] {
  if (open < 0.08) return [];
  const down = -0.03 - open * 0.045;
  return [
    ball([0, 0, down], [0.135, 0.05, 0.03 + open * 0.06], [200, 40, 24], { glow: 0.12 + open * 0.3 }),
    ball([0, 0.022, down], [0.108, 0.045, 0.016 + open * 0.045], [60, 8, 8], { glow: 0.3 }),
    ball([0, 0.04, down], [0.074, 0.04, 0.008 + open * 0.03], [4, 2, 2]),
  ];
}

const HINGE: Vector = [0, -0.035, -0.02];

function drawHead({ open, spin, age, isJammed }: LunchPose): Part[] {
  const upper = [
    box([0, 0.08, 0], [0.36, 0.24, 0.085], CASE, { paint: casePainter }),
    ball([0.135, 0.203, 0.055], 0.0075, isJammed ? JAMMED : READY, { glow: 1.1 }),
    tube([-0.16, 0.12, -0.018], [0.16, 0.12, -0.018], 0.032, STEEL, { paint: bladePainter(spin) }),
    ...drawTeeth(9, false),
  ];
  const lower = [
    box([0, 0.08, -0.04], [0.33, 0.22, 0.045], CASE),
    tube([-0.15, 0.1, 0.02], [0.15, 0.1, 0.02], 0.026, STEEL, { paint: bladePainter(-spin) }),
    ...drawTeeth(8, true),
    ...drawStrips(age),
  ];
  const shaking = isJammed ? Math.sin(age * 31) * 0.05 : 0;
  return [
    ...turned(upper, { pitch: open * 0.34, around: HINGE }),
    ...drawThroat(open),
    ...turned(moved(lower, [0, 0, -0.028]), { pitch: -open * 0.95 - shaking, around: HINGE }),
  ];
}

/* ---------- somebody else's arm ---------- */

const SLEEVE: Color = [112, 100, 78];
const HAND: Color = [198, 158, 132];

export interface ArmPose {
  /* Where the player is, seen from the one on its knees: to the right, and in front of it. */
  playerAt: readonly [right: number, front: number];
  /* 0 in front of its teeth, 1 in there up to the elbow. */
  depth: number;
  age: number;
  /* What the hand has found, standing on its own foot. */
  holds: Part[];
}

/* In front of the teeth, in the middle between the upper and the lower ones, and all the way down. */
const OUTSIDE: Vector = [0.05, 0.66, 0.42];
const DEEP_INSIDE: Vector = [0, 0.1, 0.385];
const FOREARM = 0.3;
const FINGER_TIPS = [-0.022, 0, 0.022];

/* The player's. It has the same place and looks the same way as the body it reaches into. */
export function armInMouth({ playerAt, depth, age, holds }: ArmPose): Model {
  const [right, front] = playerAt;
  const between = (index: 0 | 1 | 2) => OUTSIDE[index] + (DEEP_INSIDE[index] - OUTSIDE[index]) * depth;
  /* It can't see what it's doing in there. */
  const feel = depth > 0.7 ? Math.sin(age * 7) * 0.014 : 0;
  const wrist: Vector = [between(0) + feel, between(1), between(2) + feel * 0.5];
  const shoulder: Vector = [right + 0.2, front - 0.02, 0.36];
  const elbow: Vector = [wrist[0] + 0.06, Math.min(wrist[1] + FOREARM, front - 0.08), wrist[2] + 0.012];
  const palm = plus(wrist, [0, -0.045, 0]);
  const fingers = FINGER_TIPS.map((beside) => {
    const curl = holds.length > 0 ? 0.03 : 0.006;
    return tube(plus(palm, [beside, 0, 0.004]), plus(palm, [beside * 1.3, -0.058, -curl]), 0.0095, HAND, {
      endRadius: 0.006,
    });
  });
  return {
    parts: [
      tube(shoulder, elbow, 0.05, SLEEVE, { endRadius: 0.041 }),
      ball(elbow, 0.041, SLEEVE),
      tube(elbow, wrist, 0.041, SLEEVE, { endRadius: 0.032 }),
      tube(wrist, palm, 0.024, HAND, { endRadius: 0.028 }),
      ...fingers,
      ...moved(turned(resized(holds, 0.62), { roll: Math.PI / 2 }), plus(palm, [-0.11, -0.045, 0.005])),
    ],
  };
}

/* ---------- all of it ---------- */

const HOSE: Painter = (_face, _across, down) => ((down * 7) % 1 < 0.45 ? { color: STEEL, brightness: 0.5 } : null);

/* How much lower it is on its knees. */
const KNEELS = 0.235;

export function lunch(pose: LunchPose): Model {
  const { step, walking, lean, age, glow, sag, down } = pose;
  const sway = Math.sin(step * Math.PI) * 0.05 * walking;
  const breath = Math.sin(age * 1.5) * 0.007;
  const nod = { pitch: -0.14 - sag * 0.75 + down * 0.42, roll: Math.sin(age * 0.7) * 0.07 + sway };
  const body = [
    box([0, 0.02, 0.24], [0.31, 0.24, 0.3], CASE, { paint: bellyPainter(glow, age) }),
    ball([-0.165, -0.01, 0.4], [0.06, 0.15, 0.25], COAT, { paint: coatPainter(1) }),
    ball([0.165, -0.01, 0.4], [0.06, 0.15, 0.25], COAT, { paint: coatPainter(5) }),
    ball([0, -0.08, 0.5], [0.21, 0.13, 0.27 + breath], COAT, { paint: coatPainter(9) }),
    ball([0, -0.035, 0.665], [0.205, 0.125, 0.095 + breath], COAT, { paint: coatPainter(3) }),
    tube([0, 0.02, 0.665], [0, 0.125, 0.69 - sag * 0.07], 0.066, DARK, { endRadius: 0.052, paint: HOSE }),
    ...moved(turned(drawHead(pose), nod), [0, 0.15, 0.705 - sag * 0.08]),
    ...drawArm(pose, 1),
    ...drawArm(pose, -1),
  ];
  const standing = [
    ...drawLeg(pose, 1),
    ...drawLeg(pose, -1),
    ...moved(turned(body, { pitch: -lean, roll: sway, around: [0, 0, 0.28] }), [0, 0, -down * KNEELS]),
  ];
  return { parts: resized(standing, SIZE), shadow: 0.38 + down * 0.1 };
}
