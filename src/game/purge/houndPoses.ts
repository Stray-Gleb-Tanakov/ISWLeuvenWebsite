/* How NEXUS stands, walks, listens and lies down. He looks along y, x goes to his left, and z up. A bone in his
   spine is about as long as a hand. */

import type { Posture } from "./bodyShapes";
import type { Vector } from "./model";

export interface HoundPose {
  hips: Vector;
  chest: Vector;
  /* His skull, without its size. */
  head: Omit<Posture, "size">;
  /* How far his mouth is open, in radians. */
  jaw: number;
  /* Where his paws are: left and right in front, left and right behind. */
  frontPaws: [Vector, Vector];
  backPaws: [Vector, Vector];
  /* Which way his tail goes. */
  tail: Vector;
  /* How far his ears are turned forward. */
  ears: number;
}

const STANDING: HoundPose = {
  hips: [0, -0.4, 0.55],
  chest: [0, 0.16, 0.55],
  head: { at: [0, 0.56, 0.66], pitch: -0.12 },
  jaw: 0.06,
  frontPaws: [[-0.12, 0.27, 0], [0.12, 0.27, 0]],
  backPaws: [[-0.12, -0.5, 0], [0.12, -0.5, 0]],
  tail: [0.1, -0.7, -0.7],
  ears: 0.3,
};

/* Slowly, with his head low, one paw after the other. stride goes from -1 to 1 and back. */
function walking(stride: number): HoundPose {
  const paw = (side: number, y: number, ahead: number): Vector => {
    return [side * 0.115, y + ahead * 0.13, Math.max(0, ahead < 0 ? 0 : (1 - Math.abs(ahead)) * 0.09)];
  };
  return {
    ...STANDING,
    hips: [stride * 0.018, -0.4, 0.545],
    chest: [-stride * 0.015, 0.16, 0.53],
    head: { at: [-stride * 0.03, 0.6, 0.52], pitch: -0.3, roll: stride * 0.08 },
    frontPaws: [paw(-1, 0.26, stride), paw(1, 0.26, -stride)],
    backPaws: [paw(-1, -0.48, -stride), paw(1, -0.48, stride)],
    tail: [stride * 0.25, -0.75, -0.65],
    ears: 0.1,
  };
}

/* One paw stays in the air. */
const LISTENING: HoundPose = {
  ...STANDING,
  chest: [0, 0.14, 0.57],
  head: { at: [0.02, 0.44, 0.84], pitch: 0.12, roll: 0.42, yaw: 0.15 },
  jaw: 0.02,
  frontPaws: [[-0.12, 0.3, 0.17], [0.12, 0.24, 0]],
  tail: [0, -0.9, -0.1],
  ears: 1,
};

/* Everything in him is a spring. */
const CROUCHING: HoundPose = {
  ...STANDING,
  hips: [0, -0.42, 0.5],
  chest: [0, 0.14, 0.37],
  head: { at: [0, 0.57, 0.41], pitch: 0.08 },
  jaw: 0.34,
  frontPaws: [[-0.17, 0.4, 0], [0.17, 0.4, 0]],
  backPaws: [[-0.14, -0.44, 0], [0.14, -0.44, 0]],
  tail: [0, -0.95, 0.15],
  ears: -0.8,
};

/* The two moments of a gallop: as long as he gets, and as short. */
const STRETCHED: HoundPose = {
  ...STANDING,
  hips: [0, -0.36, 0.57],
  chest: [0, 0.18, 0.53],
  head: { at: [0, 0.6, 0.6], pitch: 0.02 },
  jaw: 0.62,
  frontPaws: [[-0.1, 0.66, 0.16], [0.11, 0.56, 0.1]],
  backPaws: [[-0.11, -0.74, 0.12], [0.11, -0.7, 0.18]],
  tail: [0, -1, 0.2],
  ears: -1,
};
const GATHERED: HoundPose = {
  ...STANDING,
  hips: [0, -0.3, 0.6],
  chest: [0, 0.2, 0.56],
  head: { at: [0, 0.6, 0.64], pitch: -0.05 },
  jaw: 0.5,
  frontPaws: [[-0.11, 0.05, 0.03], [0.11, -0.02, 0.08]],
  backPaws: [[-0.15, 0.12, 0.02], [0.15, 0.04, 0.06]],
  tail: [0, -0.9, -0.3],
  ears: -1,
};

/* Nose on the floor, where somebody just was. */
function sniffing(side: number): HoundPose {
  return {
    ...STANDING,
    hips: [0, -0.4, 0.55],
    chest: [side * 0.02, 0.14, 0.46],
    head: { at: [side * 0.09, 0.56, 0.25], pitch: -0.62, yaw: side * 0.3, roll: side * 0.15 },
    jaw: 0.04,
    frontPaws: [[-0.15, 0.24 - side * 0.05, 0], [0.15, 0.24 + side * 0.05, 0]],
    tail: [side * 0.2, -0.85, -0.3],
    ears: 0.4,
  };
}

/* Somebody told him to. He remembers how that goes. */
const SITTING: HoundPose = {
  ...STANDING,
  hips: [0, -0.3, 0.17],
  chest: [0, 0.06, 0.45],
  head: { at: [0.03, 0.27, 0.78], pitch: 0.05, roll: 0.36 },
  jaw: 0.12,
  frontPaws: [[-0.09, 0.2, 0], [0.09, 0.2, 0]],
  backPaws: [[-0.17, -0.06, 0], [0.17, -0.06, 0]],
  tail: [0.5, -0.7, -0.2],
  ears: 0.7,
};

/* His head on his paws. */
const LYING: HoundPose = {
  ...STANDING,
  hips: [0.03, -0.38, 0.13],
  chest: [0, 0.12, 0.17],
  head: { at: [0.02, 0.5, 0.12], pitch: -0.03, roll: 0.12 },
  jaw: 0,
  frontPaws: [[-0.12, 0.55, 0], [0.13, 0.5, 0]],
  backPaws: [[-0.2, -0.2, 0], [0.22, -0.24, 0]],
  tail: [0.6, -0.6, -0.05],
  ears: 0,
};

const POSES = {
  walk0: walking(1),
  walk1: walking(0.1),
  walk2: walking(-1),
  walk3: walking(-0.1),
  listening: LISTENING,
  crouching: CROUCHING,
  stretched: STRETCHED,
  gathered: GATHERED,
  sniffLeft: sniffing(-1),
  sniffRight: sniffing(1),
  sitting: SITTING,
  lying: LYING,
} satisfies Record<string, HoundPose>;

export type HoundPoseId = keyof typeof POSES;
export const HOUND_POSES = Object.keys(POSES) as HoundPoseId[];
export const houndPose = (id: HoundPoseId): HoundPose => POSES[id];
