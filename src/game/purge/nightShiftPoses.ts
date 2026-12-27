/* How the Night Shift holds itself, and where its bones are then. It's too tall for every room it was ever in, so
   its back has grown round. On duty it only moves while nobody looks. So every one of these is a position in which
   somebody finds it.

   A position says where the hips, the wrists and the ankles are, in tiles. Knees and elbows follow from that. */

import { minus, normalize, plus } from "./bodyParts";
import type { Vector } from "./model";

export interface NightStance {
  hips: Vector;
  /* Forward from the hips, and how much further the back bends on its way up. In radians. */
  lean: number;
  hunch: number;
  /* The head: looking down (more than 0), to its right, and leaning over. */
  nod: number;
  turn: number;
  tilt: number;
  /* Everything that there are two of: first the one on the left, seen from the front. */
  wrists: [Vector, Vector];
  ankles: [Vector, Vector];
  /* How far the fingers are apart, and how far they are bent. */
  spread: number;
  curl: number;
  /* With both hands around the mug. If not, that hangs on its belt. */
  hasMug: boolean;
  /* How hard it tries to open its mouth, from 0 to 1. */
  strain?: number;
  /* Its hands are around somebody's shoulders, with the thumbs in front. */
  isHolding?: boolean;
}

const ANKLE = 0.046;

const STANDING: NightStance = {
  hips: [0, 0, 0.53],
  lean: 0.04,
  hunch: 0.62,
  nod: 0.16,
  turn: 0,
  tilt: 0.2,
  wrists: [
    [-0.188, 0.07, 0.36],
    [0.19, 0.1, 0.345],
  ],
  ankles: [
    [-0.062, -0.012, ANKLE],
    [0.068, 0.03, ANKLE],
  ],
  spread: 0.35,
  curl: 0.3,
  hasMug: false,
};

/* How far in front of its feet its hands are then, in between two pushes. */
export const HOLDS_AHEAD = 0.435;

/* With somebody in its hands. push goes from -1, pulled close, to 1, at arm's length. whip: which way its head flies,
   also from -1 to 1. The hands stay where they are on whoever it holds, this far in front of it. */
export function stanceWhileShaking(push: number, whip: number, strain: number, held: number): NightStance {
  return {
    ...STANDING,
    hips: [0, 0.03 - push * 0.014, 0.505],
    lean: 0.6 - push * 0.08,
    hunch: 0.62,
    tilt: 0.1 + whip * 0.2,
    turn: whip * 0.1,
    wrists: [
      [-0.19, held, 0.515],
      [0.192, held + 0.01, 0.525],
    ],
    ankles: [
      [-0.07, 0.1, ANKLE],
      [0.076, -0.12, ANKLE + 0.02],
    ],
    spread: 0.3,
    curl: 0.55,
    strain,
    isHolding: true,
  };
}

const ON_DUTY = {
  stands: STANDING,
  /* One foot in front of the other, like somebody who doesn't want to wake anybody. */
  walksLeft: {
    ...STANDING,
    hips: [0.008, 0.01, 0.512],
    lean: 0.13,
    tilt: -0.12,
    turn: 0.1,
    wrists: [
      [-0.186, -0.04, 0.35],
      [0.18, 0.2, 0.4],
    ],
    ankles: [
      [-0.055, 0.15, ANKLE],
      [0.062, -0.14, ANKLE + 0.035],
    ],
  },
  walksRight: {
    ...STANDING,
    hips: [-0.008, 0.01, 0.512],
    lean: 0.15,
    tilt: 0.26,
    turn: -0.08,
    wrists: [
      [-0.18, 0.22, 0.42],
      [0.188, -0.03, 0.34],
    ],
    ankles: [
      [-0.06, -0.15, ANKLE + 0.04],
      [0.058, 0.14, ANKLE],
    ],
  },
  /* It has seen where the player is. */
  raises: {
    ...STANDING,
    hips: [0, 0.01, 0.516],
    lean: 0.12,
    hunch: 0.66,
    tilt: 0.34,
    wrists: [
      [-0.15, 0.27, 0.6],
      [0.17, 0.2, 0.47],
    ],
    ankles: [
      [-0.06, -0.12, ANKLE + 0.02],
      [0.06, 0.13, ANKLE],
    ],
    spread: 0.7,
    curl: 0.45,
  },
  reaches: {
    ...STANDING,
    hips: [0, 0, 0.51],
    lean: 0.24,
    hunch: 0.62,
    nod: 0.08,
    tilt: -0.2,
    wrists: [
      [-0.185, 0.43, 0.7],
      [0.2, 0.39, 0.6],
    ],
    ankles: [
      [-0.06, 0.12, ANKLE],
      [0.066, -0.14, ANKLE + 0.03],
    ],
    spread: 1,
    curl: 0.34,
  },
  /* Right in front of somebody, or of the locker that somebody is in: over them, with a hand on each side. */
  bends: {
    ...STANDING,
    hips: [0, -0.02, 0.502],
    lean: 0.42,
    hunch: 0.62,
    nod: 0.02,
    tilt: 0.42,
    wrists: [
      [-0.225, 0.42, 0.66],
      [0.23, 0.4, 0.74],
    ],
    ankles: [
      [-0.075, -0.05, ANKLE],
      [0.075, -0.02, ANKLE],
    ],
    spread: 1,
    curl: 0.5,
  },
  /* The film is only for whoever it holds, and only once its pictures are there. */
  grabs: stanceWhileShaking(0, -0.39, 0, HOLDS_AHEAD),
} satisfies Record<string, NightStance>;

/* Around the mug. The hands themselves belong to that, see nightShiftHands.ts. */
const WITH_MUG: NightStance = {
  ...STANDING,
  lean: 0.02,
  hunch: 0.56,
  nod: 0.62,
  tilt: 0.04,
  wrists: [
    [-0.088, 0.2, 0.606],
    [0.088, 0.2, 0.606],
  ],
  ankles: [
    [-0.056, 0, ANKLE],
    [0.058, 0.014, ANKLE],
  ],
  hasMug: true,
};

/* How high the seats of the bus are, and how far away the next one is. */
const SEAT = 0.2;
const SITTING: NightStance = {
  ...WITH_MUG,
  hips: [0, -0.02, SEAT + 0.075],
  lean: 0.1,
  hunch: 0.62,
  wrists: [
    [-0.088, 0.21, 0.4],
    [0.088, 0.21, 0.4],
  ],
  /* There's no room for legs like that. */
  ankles: [
    [-0.09, 0.2, ANKLE],
    [0.094, 0.23, ANKLE],
  ],
};

const OFF_DUTY = {
  /* Looks into the mug. */
  holds: WITH_MUG,
  looksUp: { ...WITH_MUG, nod: 0.12, tilt: 0.12 },
  sits: SITTING,
  /* Out of the window, and at somebody next to its seat. */
  sitsLooking: { ...SITTING, nod: 0.12, turn: 0.95, tilt: 0.06 },
  sitsGreeting: { ...SITTING, nod: -0.02, turn: -0.85, tilt: 0.1 },
} satisfies Record<string, NightStance>;

export type OnDutyPoseId = keyof typeof ON_DUTY;
export type OffDutyPoseId = keyof typeof OFF_DUTY;
export const ON_DUTY_POSES = Object.keys(ON_DUTY) as OnDutyPoseId[];
export const OFF_DUTY_POSES = Object.keys(OFF_DUTY) as OffDutyPoseId[];
export const nightStance = (id: OnDutyPoseId | OffDutyPoseId): NightStance => ({ ...ON_DUTY, ...OFF_DUTY })[id];

/* ---------- bones ---------- */

export interface Limb {
  start: Vector;
  joint: Vector;
  end: Vector;
}

/* A place on its back, and which way is up and out of the chest there. */
export interface Vertebra {
  at: Vector;
  up: Vector;
  out: Vector;
}

export interface NightBones {
  waist: Vertebra;
  belly: Vertebra;
  chest: Vertebra;
  /* Between the shoulders. */
  top: Vertebra;
  /* The middle of the head. */
  head: Vector;
  arms: [Limb, Limb];
  legs: [Limb, Limb];
  toes: [Vector, Vector];
}

const THIGH = 0.262;
const SHIN = 0.25;
/* Its hands hang below its knees. */
const UPPER_ARM = 0.236;
const FOREARM = 0.25;
const BACK = 0.33;
const SHOULDER = 0.128;
const HEAD_HEIGHT = 0.095;

const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* Two bones from here to there. The joint between them points this way. */
function reachFor(start: Vector, goal: Vector, first: number, second: number, points: Vector): Limb {
  const offset = minus(goal, start);
  const way = normalize(offset);
  const far = Math.min(Math.hypot(...offset), (first + second) * 0.998);
  const along = (first * first - second * second + far * far) / (2 * far);
  const aside = Math.sqrt(Math.max(0, first * first - along * along));
  const sideways = normalize(plus(points, way, -dot(points, way)));
  return { start, joint: plus(plus(start, way, along), sideways, aside), end: plus(start, way, far) };
}

const STEPS = 24;

/* Up along the back, which bends more and more. height goes from 0 at the hips to 1 between the shoulders. */
function backAt({ hips, lean, hunch }: NightStance, height: number): Vertebra {
  let at = hips;
  let angle = lean;
  for (let step = 0; step < STEPS; step++) {
    const share = ((step + 0.5) / STEPS) * height;
    angle = lean + hunch * share * share;
    at = plus(at, [0, Math.sin(angle), Math.cos(angle)], (BACK * height) / STEPS);
  }
  return { at, up: [0, Math.sin(angle), Math.cos(angle)], out: [0, Math.cos(angle), -Math.sin(angle)] };
}

export function nightBonesOf(stance: NightStance): NightBones {
  const { hips, wrists, ankles } = stance;
  const top = backAt(stance, 1);
  const shoulders = backAt(stance, 0.9);
  const arms = [-1, 1].map((side, index) => {
    const start = plus(shoulders.at, [side * SHOULDER, 0, 0]);
    /* Elbows go back and out, and down when the hands are up. */
    return reachFor(start, wrists[index], UPPER_ARM, FOREARM, [side * 0.55, -0.7, -0.5]);
  });
  const legs = [-1, 1].map((side, index) => {
    return reachFor(plus(hips, [side * 0.056, 0, -0.01]), ankles[index], THIGH, SHIN, [side * 0.12, 1, 0.1]);
  });
  const toes = legs.map(({ end }, index): Vector => {
    /* Whoever has the heel up stands on the toes. */
    return [end[0] + (index === 0 ? -0.016 : 0.016), end[1] + 0.085, 0.03];
  });
  return {
    waist: backAt(stance, 0.05),
    belly: backAt(stance, 0.32),
    chest: backAt(stance, 0.7),
    top,
    head: plus(plus(top.at, top.up, HEAD_HEIGHT), top.out, 0.03),
    arms: arms as [Limb, Limb],
    legs: legs as [Limb, Limb],
    toes: toes as [Vector, Vector],
  };
}
