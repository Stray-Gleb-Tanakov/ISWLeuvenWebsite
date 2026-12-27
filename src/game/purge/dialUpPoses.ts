/* How Dial-Up holds itself, and where its bones are then. Somebody pulled it as long as a phone line, so it
   never knows what to do with all of that. All angles are in radians, and shares run from 0 to 1. */

import { plus } from "./bodyParts";
import type { Posture } from "./bodyShapes";
import type { Vector } from "./model";

interface ArmStance {
  /* From the shoulder: forward, and away from the body. */
  ahead: number;
  out: number;
  /* How much further forward the elbow bends. */
  bend: number;
  /* The hand: hanging down (less than 0), or bent back with the fingers up. */
  wrist: number;
}

interface LongStance {
  /* Forward, from the hips. */
  lean: number;
  /* How far the neck hangs forward: 0 is straight up. */
  neck: number;
  /* The head: looking down (less than 0) or up, turned to a side, and leaning over. */
  nod: number;
  turn: number;
  tilt: number;
  /* How far the mouth is open. */
  jaw: number;
  left: ArmStance;
  right: ArmStance;
  /* How far its knees are bent, on top of what walking does. */
  crouch: number;
  /* Where it is in its walk, in steps, and how long those are. */
  step: number;
  stride: number;
}

const LIMP: ArmStance = { ahead: 0.1, out: 0.1, bend: 0.12, wrist: 0.1 };
/* It can't see, so one hand always goes first. */
const FEELING: ArmStance = { ahead: 0.5, out: 0.56, bend: 0.62, wrist: -0.5 };

const STANDING: LongStance = {
  lean: 0.22,
  neck: 0.72,
  nod: -0.44,
  turn: 0,
  tilt: 0.16,
  jaw: 0.06,
  left: LIMP,
  right: LIMP,
  crouch: 0.16,
  step: 0,
  stride: 0,
};

function wandering(step: number): LongStance {
  const sway = Math.sin(step * Math.PI);
  return {
    ...STANDING,
    lean: 0.26,
    tilt: 0.14 - step * 0.09,
    turn: sway * 0.22,
    right: { ...FEELING, ahead: FEELING.ahead + sway * 0.16 },
    left: { ...LIMP, ahead: 0.12 - sway * 0.2 },
    step,
    stride: 0.36,
  };
}

function coming(step: number): LongStance {
  const sway = Math.sin(step * Math.PI);
  return {
    ...STANDING,
    lean: 0.52,
    neck: 1.02,
    nod: -0.52,
    tilt: sway * 0.12,
    jaw: 0.42,
    /* It sweeps the floor on both sides, so that nobody gets past it. */
    left: { ahead: 0.42 - sway * 0.34, out: 0.66, bend: 0.4, wrist: 0.24 },
    right: { ahead: 0.42 + sway * 0.34, out: 0.7, bend: 0.4, wrist: 0.24 },
    crouch: 0.24,
    step,
    stride: 0.62,
  };
}

const screaming = (side: number): LongStance => ({
  ...STANDING,
  lean: 0.44,
  neck: 0.84,
  nod: -0.56,
  tilt: side * 0.15,
  jaw: 1,
  left: { ahead: -0.3, out: 0.56 + side * 0.05, bend: 0.72, wrist: 0.5 },
  right: { ahead: -0.3, out: 0.56 - side * 0.05, bend: 0.72, wrist: 0.5 },
  crouch: 0.34,
});

const STANCES = {
  wander0: wandering(0.5),
  wander1: wandering(1),
  wander2: wandering(1.5),
  wander3: wandering(2),
  /* One of its cups goes to where the sound was. */
  listenLeft: {
    ...STANDING,
    lean: 0.5,
    neck: 1.06,
    turn: 0.62,
    tilt: 0.5,
    left: { ahead: 0.5, out: 0.34, bend: 0.3, wrist: -0.3 },
    right: { ahead: 0.62, out: 0.22, bend: 0.2, wrist: 0.2 },
    crouch: 0.36,
  },
  listenRight: {
    ...STANDING,
    lean: 0.46,
    neck: 1,
    turn: -0.58,
    tilt: -0.46,
    left: { ahead: 0.56, out: 0.2, bend: 0.24, wrist: 0.2 },
    right: { ahead: 0.44, out: 0.36, bend: 0.34, wrist: -0.3 },
    crouch: 0.32,
  },
  screamLeft: screaming(1),
  screamRight: screaming(-1),
  come0: coming(0.5),
  come1: coming(1),
  come2: coming(1.5),
  come3: coming(2),
  struck: {
    ...coming(1.5),
    lean: 0.74,
    jaw: 0.8,
    left: { ahead: 0.74, out: 0.12, bend: 0.1, wrist: -0.2 },
    right: { ahead: 0.6, out: 0.1, bend: 0.14, wrist: -0.2 },
  },
  /* No carrier. */
  offline: { ...STANDING, lean: 0.4, neck: 1.3, nod: -1.05, tilt: 0.34, jaw: 0.5, crouch: 0.3 },
} satisfies Record<string, LongStance>;

export type DialUpPoseId = keyof typeof STANCES;
export const DIAL_UP_POSES = Object.keys(STANCES) as DialUpPoseId[];
export const dialUpStance = (id: DialUpPoseId): LongStance => STANCES[id];

/* ---------- bones ---------- */

export interface LongLimb {
  start: Vector;
  joint: Vector;
  end: Vector;
}

export interface LongArm extends LongLimb {
  wrist: number;
}

export interface LongBones {
  hips: Vector;
  belly: Vector;
  chest: Vector;
  neck: Vector;
  /* Halfway up the neck. */
  bend: Vector;
  head: Omit<Posture, "size">;
  jaw: number;
  /* Left and right. */
  arms: [LongArm, LongArm];
  legs: [LongLimb, LongLimb];
  /* Which way is up on its back, and which way its chest looks. */
  up: Vector;
  out: Vector;
}

const THIGH = 0.345;
const SHIN = 0.335;
const ANKLE = 0.045;
const UPPER_ARM = 0.33;
const FOREARM = 0.35;

function along([x, y, z]: Vector, ahead: number, out: number, length: number): Vector {
  const reach = Math.cos(out) * length;
  return [x + Math.sin(out) * length, y + Math.sin(ahead) * reach, z - Math.cos(ahead) * reach];
}

function legsOf({ step, stride, crouch }: LongStance): { thigh: number; shin: number }[] {
  return [1, -1].map((side) => {
    const swing = Math.sin(step * Math.PI) * side * stride;
    const lifted = Math.max(0, Math.cos(step * Math.PI) * side) * stride * 1.5;
    return { thigh: swing + crouch + lifted * 0.6, shin: swing - crouch * 1.1 - lifted * 0.7 };
  });
}

export function longBonesOf(stance: LongStance): LongBones {
  const { lean, neck: hangs, nod, turn, tilt, jaw, left, right } = stance;
  const angles = legsOf(stance);
  const lengths = angles.map(({ thigh, shin }) => Math.cos(thigh) * THIGH + Math.cos(shin) * SHIN + ANKLE);
  /* Whatever it does, the head stays above the feet. */
  const hips: Vector = [0, -Math.sin(lean) * 0.24, Math.max(...lengths)];
  const onBack = (x: number, y: number, z: number): Vector => {
    const bent = lean * (0.7 + z * 0.9);
    return plus(hips, [x, y * Math.cos(bent) + z * Math.sin(bent), z * Math.cos(bent) - y * Math.sin(bent)]);
  };
  const neck = onBack(0, 0, 0.45);
  const bend = plus(neck, [0, Math.sin(lean + hangs * 0.55) * 0.09, Math.cos(lean + hangs * 0.55) * 0.09]);
  const top = plus(bend, [0, Math.sin(lean + hangs) * 0.1, Math.cos(lean + hangs) * 0.1]);
  const legs = angles.map(({ thigh, shin }, leg): LongLimb => {
    const side = leg === 0 ? -1 : 1;
    const start = plus(hips, [side * 0.052, 0, -0.01]);
    const joint = along(start, thigh, side * 0.1, THIGH);
    return { start, joint, end: along(joint, shin, side * -0.05, SHIN) };
  });
  const arms = [left, right].map(({ ahead, out, bend: elbow, wrist }, arm): LongArm => {
    const side = arm === 0 ? -1 : 1;
    const start = onBack(side * 0.112, 0.006, 0.415);
    const joint = along(start, ahead, side * out, UPPER_ARM);
    return { start, joint, end: along(joint, ahead + elbow, side * (out * 0.35 - 0.04), FOREARM), wrist };
  });
  const bent = lean * 1.05;
  return {
    hips,
    belly: onBack(0, 0.004, 0.15),
    chest: onBack(0, 0, 0.32),
    neck,
    bend,
    head: { at: plus(top, [0, 0.03, 0.05]), pitch: nod, yaw: turn, roll: tilt },
    jaw,
    arms: arms as [LongArm, LongArm],
    legs: legs as [LongLimb, LongLimb],
    up: [0, Math.sin(bent), Math.cos(bent)],
    out: [0, Math.cos(bent), -Math.sin(bent)],
  };
}
