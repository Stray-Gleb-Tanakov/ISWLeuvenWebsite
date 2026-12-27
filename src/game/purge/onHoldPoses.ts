/* Every way somebody on hold can sit, stand and walk. Between two poses there is nothing: they move like people who
   haven't moved for seven years, from one position to the next. */

import { BodyAlbum } from "./bodyAlbum";
import { between, plus } from "./bodyParts";
import type { Vector } from "./model";
import { callerShapes, type CallerBuild, type CallerPose } from "./onHoldBody";

/* Cuts off every corner, twice, until there are none left. */
function rounded(points: Vector[], times = 2): Vector[] {
  if (times === 0) return points;
  const cut = points.slice(1).flatMap((point, index) => {
    return [between(points[index], point, 0.25), between(points[index], point, 0.75)];
  });
  return rounded([points[0], ...cut, points[points.length - 1]], times - 1);
}

/* From the phone, twice around the neck. */
function aroundNeck(head: Vector, neck: Vector): Vector[] {
  return [
    plus(head, [-0.012, 0.055, -0.045]),
    plus(neck, [0.05, 0.07, 0.03]),
    plus(neck, [-0.03, 0.06, 0.012]),
    plus(neck, [-0.056, 0.0, 0.03]),
    plus(neck, [-0.02, -0.05, 0.03]),
    plus(neck, [0.045, -0.02, 0.045]),
    plus(neck, [0.035, 0.062, 0.0]),
    plus(neck, [-0.035, 0.07, -0.02]),
  ];
}

/* ---------- on a chair ---------- */

const SITTING_NECK: Vector = [0, 0.045, 0.655];
const SITTING_HEAD: Vector = [0.128, 0.092, 0.7];

const SITTING: CallerPose = {
  neck: SITTING_NECK,
  belly: [0, 0.02, 0.475],
  hips: [0, -0.015, 0.345],
  across: [1, 0, -0.1],
  head: { at: SITTING_HEAD, roll: 1.36 },
  left: { elbow: [-0.15, 0.05, 0.475], wrist: [-0.06, 0.17, 0.41], hand: { roll: 1.0, pitch: -0.9 }, curl: 0.9 },
  right: { elbow: [0.165, 0.04, 0.46], wrist: [0.105, 0.19, 0.395], hand: { roll: -0.2, pitch: -1.35 }, curl: 0.5 },
  leftLeg: { knee: [-0.075, 0.24, 0.335], ankle: [-0.085, 0.235, 0.05], toes: [-0.095, 0.33, 0.032] },
  rightLeg: { knee: [0.07, 0.245, 0.335], ankle: [0.08, 0.215, 0.05], toes: [0.1, 0.31, 0.032] },
  awake: 0,
  cord: rounded([
    ...aroundNeck(SITTING_HEAD, SITTING_NECK),
    [-0.085, 0.09, 0.55],
    [-0.1, 0.05, 0.42],
    [-0.19, 0, 0.3],
    [-0.2, -0.05, 0.06],
    [-0.22, -0.2, 0.02],
  ]),
  holdsTicket: true,
};

/* Somebody has pulled the plug. There's nobody on the line any more, and nobody in here. */
const SLUMPED_NECK: Vector = [-0.03, 0.17, 0.56];
const SLUMPED: CallerPose = {
  ...SITTING,
  neck: SLUMPED_NECK,
  belly: [-0.01, 0.07, 0.45],
  head: { at: [0.085, 0.235, 0.545], roll: 1.75, pitch: -0.7 },
  left: { elbow: [-0.17, 0.16, 0.38], wrist: [-0.14, 0.2, 0.2], hand: { roll: 2.9, pitch: 0.2 }, curl: 0.8 },
  right: { elbow: [0.14, 0.17, 0.37], wrist: [0.13, 0.22, 0.18], hand: { roll: 3.1, pitch: 0.2 }, curl: 0.8 },
  cord: rounded([
    ...aroundNeck([0.085, 0.235, 0.545], SLUMPED_NECK),
    [-0.1, 0.2, 0.4],
    [-0.16, 0.24, 0.12],
    [-0.15, 0.3, 0.02],
  ]),
  holdsTicket: false,
};

/* On the floor, face down, with the phone still on the ear. */
const FALLEN_NECK: Vector = [0.31, 0.03, 0.085];
const FALLEN_HEAD: Vector = [0.385, 0.115, 0.08];
const FALLEN: CallerPose = {
  neck: FALLEN_NECK,
  belly: [0.12, 0, 0.09],
  hips: [-0.04, -0.01, 0.085],
  across: [0.1, 1, 0.12],
  head: { at: FALLEN_HEAD, roll: 1.7, yaw: 0.6, pitch: -0.4 },
  left: { elbow: [0.33, -0.17, 0.05], wrist: [0.47, -0.21, 0.04], hand: { roll: 1.6, pitch: -0.3 }, curl: 0.6 },
  right: { elbow: [0.2, 0.2, 0.05], wrist: [0.35, 0.27, 0.04], hand: { roll: 1.4, pitch: -0.3 }, curl: 0.7 },
  leftLeg: { knee: [-0.27, -0.09, 0.05], ankle: [-0.49, -0.08, 0.045], toes: [-0.56, -0.13, 0.035] },
  rightLeg: { knee: [-0.24, 0.1, 0.06], ankle: [-0.44, 0.17, 0.045], toes: [-0.53, 0.2, 0.035] },
  awake: 0.2,
  cord: rounded(aroundNeck(FALLEN_HEAD, FALLEN_NECK)),
  holdsTicket: false,
};

/* ---------- on two feet ---------- */

const STANDING_NECK: Vector = [0.01, 0.075, 0.825];
const STANDING_HEAD: Vector = [0.142, 0.135, 0.862];

const STANDING: CallerPose = {
  neck: STANDING_NECK,
  belly: [-0.01, 0.03, 0.655],
  hips: [-0.015, 0, 0.515],
  across: [1, -0.12, -0.16],
  head: { at: STANDING_HEAD, roll: 1.5 },
  left: { elbow: [-0.17, 0.16, 0.66], wrist: [-0.13, 0.33, 0.6], hand: { roll: -0.2, pitch: -0.5 }, curl: 0.6 },
  right: { elbow: [0.16, 0.07, 0.61], wrist: [0.17, 0.12, 0.43], hand: { roll: 3.0, pitch: 0.1 }, curl: 0.55 },
  leftLeg: { knee: [-0.075, 0.05, 0.295], ankle: [-0.08, -0.02, 0.05], toes: [-0.09, 0.075, 0.032] },
  rightLeg: { knee: [0.055, 0.045, 0.295], ankle: [0.07, -0.03, 0.05], toes: [0.09, 0.065, 0.032] },
  awake: 1,
  cord: rounded(aroundNeck(STANDING_HEAD, STANDING_NECK)),
  holdsTicket: false,
};

/* Halfway up, with a hand on the back of the chair. */
const RISING_NECK: Vector = [0.01, 0.2, 0.7];
const RISING_HEAD: Vector = [0.14, 0.255, 0.735];
const RISING: CallerPose = {
  ...STANDING,
  neck: RISING_NECK,
  belly: [0, 0.1, 0.56],
  hips: [-0.01, 0, 0.43],
  head: { at: RISING_HEAD, roll: 1.45, pitch: 0.2 },
  left: { elbow: [-0.17, 0.13, 0.53], wrist: [-0.2, 0.02, 0.4], hand: { roll: 2.6 }, curl: 0.7 },
  right: { elbow: [0.18, 0.16, 0.52], wrist: [0.15, 0.27, 0.42], hand: { roll: 0.3, pitch: -1.2 }, curl: 0.5 },
  leftLeg: { knee: [-0.08, 0.19, 0.32], ankle: [-0.085, 0.13, 0.05], toes: [-0.095, 0.225, 0.032] },
  rightLeg: { knee: [0.07, 0.17, 0.31], ankle: [0.08, 0.05, 0.05], toes: [0.1, 0.145, 0.032] },
  awake: 0.8,
  cord: rounded(aroundNeck(RISING_HEAD, RISING_NECK)),
};

/* One leg forward, and the other one is dragged after it. stride goes from -1 to 1. */
function walking(stride: number, lifted: "left" | "right" | null): CallerPose {
  const leg = (x: number, forward: number, isLifted: boolean) => {
    const lift = isLifted ? 0.045 : 0;
    return {
      knee: [x, 0.05 + forward * 0.055, 0.295 + lift * 0.5] as Vector,
      ankle: [x * 1.1, -0.02 + forward * 0.125, 0.05 + lift] as Vector,
      toes: [x * 1.25, 0.075 + forward * 0.125, 0.032 + lift * 0.8] as Vector,
    };
  };
  const sink = lifted ? 0 : -0.014;
  const lower = ([x, y, z]: Vector): Vector => [x, y, z + sink];
  const head: Vector = lower(plus(STANDING_HEAD, [stride * 0.012, 0, 0]));
  const neck = lower(STANDING_NECK);
  return {
    ...STANDING,
    neck,
    belly: lower(STANDING.belly),
    hips: lower(STANDING.hips),
    head: { at: head, roll: 1.5 + stride * 0.08 },
    left: { ...STANDING.left, wrist: plus(STANDING.left.wrist, [0, -stride * 0.03, stride * 0.03]) },
    right: { ...STANDING.right, wrist: plus(STANDING.right.wrist, [0, stride * 0.05, 0]) },
    leftLeg: leg(-0.075, stride, lifted === "left"),
    rightLeg: leg(0.055, -stride, lifted === "right"),
    cord: rounded(aroundNeck(head, neck)),
  };
}

/* Both hands for the player, and the head pulled back by the cord. */
function reaching(strain: number): CallerPose {
  const head: Vector = plus(STANDING_HEAD, [-0.02 * strain, 0.06 - 0.12 * strain, -0.015]);
  const neck: Vector = plus(STANDING_NECK, [0, 0.07 - 0.03 * strain, -0.02]);
  return {
    ...walking(0.7, null),
    neck,
    belly: plus(STANDING.belly, [0, 0.03, -0.01]),
    head: { at: head, roll: 1.42, pitch: 0.12 * strain },
    left: {
      elbow: [-0.13, 0.27, 0.72],
      wrist: [-0.05, 0.47, 0.76],
      hand: { roll: -0.1, pitch: 0.2 },
      curl: 0.25 + strain * 0.3,
    },
    right: {
      elbow: [0.18, 0.24, 0.66],
      wrist: [0.12, 0.43, 0.68],
      hand: { roll: 0.15, pitch: 0.05 },
      curl: 0.4 + strain * 0.2,
    },
    cord: rounded(aroundNeck(head, neck)),
  };
}

/* ---------- all of them ---------- */

const POSES = {
  sitting: SITTING,
  listening: { ...SITTING, awake: 0.45, head: { ...SITTING.head, pitch: 0.12 } },
  staring: { ...SITTING, awake: 1, head: { ...SITTING.head, pitch: 0.18, roll: 1.24 } },
  slumped: SLUMPED,
  fallen: FALLEN,
  rising: RISING,
  standing: STANDING,
  walk0: walking(1, null),
  walk1: walking(0.1, "right"),
  walk2: walking(-1, null),
  walk3: walking(-0.1, "left"),
  reaching: reaching(0),
  straining: reaching(1),
} satisfies Record<string, CallerPose>;

export type CallerPoseId = keyof typeof POSES;
const POSE_IDS = Object.keys(POSES) as CallerPoseId[];
export const numberOfPose = (id: CallerPoseId): number => POSE_IDS.indexOf(id);

/* Two people are enough, as long as they don't wear the same. */
const BUILDS: CallerBuild[] = [
  { hairLength: 0.34, isWide: false },
  { hairLength: 0, isWide: true },
];

export const callerAlbums = BUILDS.map((build) => {
  return new BodyAlbum(POSE_IDS.length, (pose) => callerShapes(POSES[POSE_IDS[pose]], build));
});

export const albumOf = (look: number): BodyAlbum => callerAlbums[look % callerAlbums.length];
