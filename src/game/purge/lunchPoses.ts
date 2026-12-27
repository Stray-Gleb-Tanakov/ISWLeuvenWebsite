/* How the Lunch Break holds itself, and where its bones are then. It's heavy, and it never learned to walk with that
   belly. All angles are in radians, and shares run from 0 to 1. */

import { plus } from "./bodyParts";
import type { Posture } from "./bodyShapes";
import type { Vector } from "./model";

export interface CookStance {
  /* Forward, from the hips. */
  lean: number;
  /* How far the head hangs down, and which way it looks. */
  sag: number;
  turn: number;
  tilt: number;
  /* The mouth. */
  open: number;
  /* The arms: dragging over the floor, or stretched out to whoever is there. */
  reach: number;
  /* How far apart they are then. */
  apart: number;
  /* Where it is in its walk, in steps, and how much it's walking at all. */
  step: number;
  walking: number;
  /* On its knees. */
  kneels: number;
}

const STANDING: CookStance = {
  lean: 0.12,
  sag: 0.6,
  turn: 0,
  tilt: 0.1,
  open: 0.16,
  reach: 0,
  apart: 0.12,
  step: 0,
  walking: 0,
  kneels: 0,
};

function dragging(step: number): CookStance {
  const sway = Math.sin(step * Math.PI);
  return { ...STANDING, step, walking: 1, tilt: 0.05 + sway * 0.14, turn: sway * 0.12 };
}

/* It has smelled something. */
function coming(step: number): CookStance {
  const sway = Math.sin(step * Math.PI);
  const tilt = sway * 0.12;
  return { ...STANDING, step, walking: 1, sag: 0.12, open: 0.46, reach: 0.5, apart: 0.42, lean: 0.16, tilt };
}

const STANCES = {
  drag0: dragging(0.5),
  drag1: dragging(1),
  drag2: dragging(1.5),
  drag3: dragging(2),
  come0: coming(0.5),
  come1: coming(1),
  come2: coming(1.5),
  come3: coming(2),
  opening: { ...STANDING, sag: 0.02, open: 0.74, reach: 0.8, apart: 0.6, lean: 0.22 },
  wide: { ...STANDING, sag: -0.06, open: 1, reach: 1, apart: 0.46, lean: 0.3, tilt: -0.06 },
  /* There's something between the blades. */
  jammed: { ...STANDING, sag: 0.3, open: 0.3, reach: 0.24, apart: 0.5, lean: -0.12, tilt: 0.42, turn: 0.3 },
  chewing: { ...STANDING, sag: 0.72, open: 0.1, reach: 0.3, apart: 0.05, lean: 0.62, tilt: 0.16 },
  biting: { ...STANDING, sag: 0.64, open: 0.56, reach: 0.34, apart: 0.08, lean: 0.66, tilt: -0.1 },
  /* It has somebody in its hands, holds them above its mouth, and tips its head back. */
  feeding: { ...STANDING, sag: -0.5, open: 1, reach: 1.16, apart: 0.46, lean: 0.06, tilt: 0 },
  peeking: { ...STANDING, sag: 0, open: 0.36, reach: 0.3, apart: 0.3, lean: 0.24, tilt: 0.3 },
  sinking: { ...STANDING, sag: 0.26, open: 0.62, reach: 0.1, apart: 0.3, lean: 0.16, kneels: 0.5 },
  /* The mouth stays open, so somebody can reach in. */
  kneeling: { ...STANDING, sag: 0, open: 0.82, reach: 0.08, apart: 0.34, lean: 0.18, kneels: 1, tilt: 0 },
  hungry: { ...STANDING, sag: 0, open: 0.58, reach: 0.34, apart: 0.4, lean: 0.24, kneels: 1, tilt: 0.12 },
} satisfies Record<string, CookStance>;

export type LunchPoseId = keyof typeof STANCES;
export const LUNCH_POSES = Object.keys(STANCES) as LunchPoseId[];
export const lunchStance = (id: LunchPoseId): CookStance => STANCES[id];

/* ---------- bones ---------- */

export interface CookLimb {
  start: Vector;
  joint: Vector;
  end: Vector;
}

export interface CookBones {
  hips: Vector;
  /* The middle of the belly, which is a bin with a window. */
  belly: Vector;
  back: Vector;
  hump: Vector;
  neck: Vector;
  head: Omit<Posture, "size">;
  open: number;
  /* Left and right. */
  arms: [CookLimb, CookLimb];
  legs: [CookLimb, CookLimb];
  toes: [Vector, Vector];
  /* Which way is up on its back, and which way the belly looks. */
  up: Vector;
  out: Vector;
}

const HIPS = { standing: 0.36, kneeling: 0.15 };
const THIGH = 0.17;
const SHIN = 0.17;
const ANKLE = 0.045;
const UPPER_ARM = 0.27;
const FOREARM = 0.3;
/* Its hands drag over the floor, but not through it. */
const KNUCKLES = 0.13;

const above = ([x, y, z]: Vector, least: number): Vector => [x, y, Math.max(z, least)];

const mix = (first: number, second: number, share: number): number => first + (second - first) * share;

function along([x, y, z]: Vector, ahead: number, out: number, length: number): Vector {
  const inPlane = Math.cos(out) * length;
  return [x + Math.sin(out) * length, y + Math.sin(ahead) * inPlane, z - Math.cos(ahead) * inPlane];
}

export function cookBonesOf(stance: CookStance): CookBones {
  const { lean, sag, turn, tilt, open, reach, apart, step, walking, kneels } = stance;
  const stride = Math.sin(step * Math.PI) * 0.34 * walking;
  const lifts = Math.cos(step * Math.PI) * 0.3 * walking;
  const hips: Vector = [0, -0.05, mix(HIPS.standing, HIPS.kneeling, kneels)];
  const onBack = (x: number, y: number, z: number): Vector => {
    const bent = lean * (0.6 + z * 0.9);
    return plus(hips, [x, y * Math.cos(bent) + z * Math.sin(bent), z * Math.cos(bent) - y * Math.sin(bent)]);
  };

  const legs = [-1, 1].map((side): CookLimb => {
    const start = plus(hips, [side * 0.078, 0, 0]);
    const lifted = Math.max(0, lifts * side);
    /* On its knees the thighs go forward and the shins back. */
    const thigh = mix(stride * side + 0.16 + lifted * 0.7, 1.12, kneels);
    const shin = mix(stride * side - 0.16 - lifted * 0.8, -1.5, kneels);
    const joint = along(start, thigh, side * mix(0.1, 0.34, kneels), THIGH);
    const end = above(along(joint, shin, 0, SHIN), ANKLE);
    return { start, joint, end };
  });
  const toes = legs.map(({ end }, leg): Vector => {
    const flat = plus(end, [leg === 0 ? -0.02 : 0.02, 0.1, 0.026 - end[2]]);
    const folded = plus(end, [0, -0.09, -0.012]);
    return kneels > 0.5 ? folded : flat;
  });
  const arms = [-1, 1].map((side): CookLimb => {
    const start = onBack(side * 0.182, 0.02, 0.36);
    const swing = -stride * side * 0.7 * (1 - reach);
    const upper = lean * 0.6 + 0.12 + swing + reach * (1.05 + side * 0.08) + kneels * 0.35;
    const joint = along(start, upper, side * (0.16 + apart * 0.72), UPPER_ARM);
    const lower = upper + 0.18 + reach * 0.34 + kneels * 0.3;
    const end = above(along(joint, lower, side * (apart * 0.1 - 0.06 - reach * 0.16), FOREARM), KNUCKLES);
    return { start, joint, end };
  });
  const bent = lean * 0.9;
  const nod = 0.06 - sag * 0.72 - lean * 0.2;
  return {
    hips,
    belly: onBack(0, 0.09, 0.075),
    back: onBack(0, -0.055, 0.16),
    hump: onBack(0, -0.045, 0.33),
    neck: onBack(0, 0.03, 0.4),
    head: { at: onBack(0, 0.165, 0.43 - sag * 0.09), pitch: nod, yaw: turn, roll: tilt },
    open,
    arms: arms as [CookLimb, CookLimb],
    legs: legs as [CookLimb, CookLimb],
    toes: toes as [Vector, Vector],
    up: [0, Math.sin(bent), Math.cos(bent)],
    out: [0, Math.cos(bent), -Math.sin(bent)],
  };
}

/* ---------- the head ---------- */

export const LUNCH_HEAD_SIZE = 1.18;

export const headOfLunch = (id: LunchPoseId): { posture: Posture; open: number } => {
  const { head, open } = cookBonesOf(lunchStance(id));
  return { posture: { ...head, size: LUNCH_HEAD_SIZE }, open };
};
