/* How the Day Shift holds itself, and where its bones are then. All angles are in radians, and shares run from
   0 to 1. They move like people who have been standing in the same place for seven years: from one position to
   the next. */

import { plus } from "./bodyParts";
import type { Vector } from "./model";

export interface Stance {
  /* Forward, from the hips. */
  lean: number;
  /* 0 looks at its shoes, 1 looks straight ahead, and more than that up at the ceiling. */
  head: number;
  headTurn: number;
  headTilt: number;
  /* The arms: hanging down, or stretched out in front of it. */
  reach: number;
  /* The arm that is about to come down. */
  raised: number;
  /* Where it is in its walk, in steps, and how much it's walking at all. */
  step: number;
  walking: number;
  /* How far one shoulder hangs lower than the other. */
  sag: number;
}

const HANGING: Stance = {
  lean: 0.16,
  head: 0.08,
  headTurn: 0,
  headTilt: 0.1,
  reach: 0,
  raised: 0,
  step: 0,
  walking: 0,
  sag: 0.02,
};

const shuffling = (step: number): Stance => ({
  ...HANGING,
  step,
  walking: 0.62,
  head: 0.14,
  headTilt: 0.12 - step * 0.08,
});
const running = (step: number): Stance => ({
  ...HANGING,
  lean: 0.36,
  head: 1,
  headTilt: step % 1 === 0 ? 0.16 : -0.1,
  reach: 0.86,
  step,
  walking: 1,
});
/* Stiff as a plank, so that it can lie on its back. The lamp has fallen over to the side. */
const LYING: Stance = { ...HANGING, lean: 0, head: 0.92, headTilt: 0, headTurn: 1.25, reach: 0.04 };

const STANCES = {
  hanging: HANGING,
  /* Its hands do something on the wall, very slowly. */
  wallHigh: { ...HANGING, lean: 0.05, head: 0.5, reach: 0.68 },
  wallLow: { ...HANGING, lean: 0.06, head: 0.44, reach: 0.56, headTilt: -0.06 },
  looking: { ...HANGING, lean: 0.03, head: 0.94, headTilt: 0.05 },
  shuffle0: shuffling(0.5),
  shuffle1: shuffling(1),
  shuffle2: shuffling(1.5),
  shuffle3: shuffling(2),
  screamLeft: { ...HANGING, lean: -0.2, head: 1.34, headTilt: 0.14, reach: 0.2, sag: 0.03 },
  screamRight: { ...HANGING, lean: -0.17, head: 1.28, headTilt: -0.14, reach: 0.26, sag: -0.02 },
  run0: running(0.5),
  run1: running(1),
  run2: running(1.5),
  run3: running(2),
  raised: { ...HANGING, lean: 0.24, head: 1, reach: 0.74, raised: 1, headTilt: 0.12, step: 0.5, walking: 0.6 },
  struck: { ...HANGING, lean: 0.56, head: 1, reach: 0.44, headTilt: -0.12, step: 1.5, walking: 0.7 },
  stunned: { ...HANGING, lean: -0.24, head: 0.66, headTilt: 0.72, reach: 0.3, sag: 0.05 },
  peeking: { ...HANGING, lean: 0.26, head: 1, headTilt: 0.34, headTurn: 0.12, reach: 0.12 },
  fallen: LYING,
  twitching: { ...LYING, headTurn: 0.7, headTilt: 0.3, reach: 0.16 },
} satisfies Record<string, Stance>;

export type DayShiftPoseId = keyof typeof STANCES;
export const DAY_SHIFT_POSES = Object.keys(STANCES) as DayShiftPoseId[];
export const stanceOf = (id: DayShiftPoseId): Stance => STANCES[id];

/* ---------- bones ---------- */

export interface Limb {
  start: Vector;
  joint: Vector;
  end: Vector;
}

export interface Bones {
  hips: Vector;
  belly: Vector;
  chest: Vector;
  neck: Vector;
  /* Where the lamp hangs on its neck. */
  lamp: Vector;
  /* Left and right. */
  arms: [Limb, Limb];
  legs: [Limb, Limb];
  toes: [Vector, Vector];
}

const THIGH = 0.195;
const SHIN = 0.185;
const ANKLE = 0.04;
/* Longer than anybody's. */
const UPPER_ARM = 0.185;
const FOREARM = 0.2;
/* The right leg doesn't bend any more. */
const STIFF = 0.62;

/* From a joint, along a bone. 0 hangs straight down, and positive angles go forward. */
const along = (from: Vector, angle: number, length: number): Vector => {
  return plus(from, [0, Math.sin(angle) * length, -Math.cos(angle) * length]);
};

function legAngles({ step, walking }: Stance): { thigh: number; shin: number }[] {
  const phase = step * Math.PI;
  const left = Math.sin(phase) * 0.56 * walking;
  const right = -Math.sin(phase) * 0.56 * STIFF * walking;
  const leftBend = Math.max(0, Math.cos(phase)) * 0.95 * walking;
  return [
    { thigh: left + leftBend * 0.4 + 0.04, shin: left - leftBend - 0.05 },
    { thigh: right + 0.03, shin: right - 0.06 },
  ];
}

export function bonesOf(stance: Stance): Bones {
  const { lean, reach, raised, step, walking, sag } = stance;
  const angles = legAngles(stance);
  const lengths = angles.map(({ thigh, shin }) => Math.cos(thigh) * THIGH + Math.cos(shin) * SHIN + ANKLE);
  const hips: Vector = [0, 0, Math.max(...lengths)];
  /* Everything above the hips leans with them, and the back is a bit round. */
  const up = (x: number, y: number, z: number): Vector => {
    const bent = lean * (0.7 + z * 1.1);
    return plus(hips, [x, y * Math.cos(bent) + z * Math.sin(bent), z * Math.cos(bent) - y * Math.sin(bent)]);
  };
  const [legs, toes] = [[], []] as [Limb[], Vector[]];
  angles.forEach(({ thigh, shin }, leg) => {
    const start = plus(hips, [leg === 0 ? -0.055 : 0.055, 0, -0.005]);
    const joint = along(start, thigh, THIGH);
    const end = along(joint, shin, SHIN);
    legs.push({ start, joint, end });
    toes.push(plus(end, [leg === 0 ? -0.012 : 0.016, 0.092, Math.max(-ANKLE + 0.018, 0.018 - end[2])]));
  });
  const arms = ([-1, 1] as const).map((side): Limb => {
    const isRight = side === 1;
    const swinging = Math.sin(step * Math.PI) * 0.35 * walking * (1 - reach) * -side;
    const lifted = isRight ? raised * 1.75 : 0;
    const upper = lean * 0.8 + swinging + reach * (1.32 + side * 0.12) + lifted;
    const lower = upper + 0.18 + reach * 0.24 + (isRight ? raised * 0.75 : 0);
    const start = up(side * 0.118, 0.004, 0.262 - side * sag);
    const joint = plus(along(start, upper, UPPER_ARM), [side * 0.024, 0, 0]);
    const end = plus(along(joint, lower, FOREARM), [-side * 0.008, 0, 0]);
    return { start, joint, end };
  });
  return {
    hips,
    belly: up(0, 0.006, 0.09),
    chest: up(0, 0.002, 0.2),
    neck: up(0, 0.004, 0.292),
    lamp: up(0, 0.062, 0.408),
    arms: arms as [Limb, Limb],
    legs: legs as [Limb, Limb],
    toes: toes as [Vector, Vector],
  };
}
