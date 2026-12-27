/* How the Rack Walker holds itself, and where its bones are then. Somebody climbed into a server rack to hide,
   and the door fell shut. By now they carry it around with them, bent over inside of it. All angles are in
   radians, and shares run from 0 to 1. */

import { plus } from "./bodyParts";
import type { Posture } from "./bodyShapes";
import type { Vector } from "./model";

interface RackArm {
  /* From the shoulder: forward, and away from the rack. */
  ahead: number;
  out: number;
  /* How much further forward the elbow bends. */
  bend: number;
  wrist: number;
}

interface RackStance {
  /* The rack: leaning forward and to a side, and how high the legs hold it, compared to standing up. */
  lean: number;
  tilt: number;
  high: number;
  left: RackArm;
  right: RackArm;
  /* Where it is in its walk, in steps, and how long those are. */
  step: number;
  stride: number;
  /* How far a server sticks out in front, to be thrown. */
  offers: number;
  /* The door: how far it stands open. Null: it has lost it. */
  door: number | null;
}

/* Around the corners of the rack, holding it from outside. */
const HOLDS: RackArm = { ahead: 0.5, out: 0.2, bend: 1.5, wrist: -0.4 };
const HANGS: RackArm = { ahead: 0.16, out: 0.24, bend: 0.3, wrist: 0 };

const WALKING: RackStance = {
  lean: 0.16,
  tilt: 0,
  high: 0.94,
  left: HANGS,
  right: HANGS,
  step: 0,
  stride: 0.42,
  offers: 0,
  door: null,
};

function carrying(step: number): RackStance {
  const sway = Math.sin(step * Math.PI);
  return {
    ...WALKING,
    step,
    tilt: sway * 0.09,
    left: { ...HANGS, ahead: 0.2 - sway * 0.34 },
    right: { ...HANGS, ahead: 0.2 + sway * 0.34 },
  };
}

const REACHES: RackArm = { ahead: 0.94, out: 0.18, bend: 0.62, wrist: 0.1 };

const STANCES = {
  /* It looks like all the others. Only the fingers are wrong. */
  hidden: { ...WALKING, lean: 0, high: 0, stride: 0, door: 0 },
  waking: { ...WALKING, lean: 0.06, high: 0.5, stride: 0, tilt: 0.05, right: HOLDS, door: 0.62 },
  walk0: carrying(0.5),
  walk1: carrying(1),
  walk2: carrying(1.5),
  walk3: carrying(2),
  /* Pulls one out of its own chest. */
  pulls: { ...WALKING, lean: -0.1, high: 0.98, stride: 0.1, step: 0.5, left: REACHES, right: REACHES, offers: 0.55 },
  throws: {
    ...WALKING,
    lean: 0.4,
    high: 0.86,
    step: 1.5,
    left: { ...REACHES, ahead: 1.3, bend: 0.2 },
    right: { ...REACHES, ahead: 1.3, bend: 0.2 },
    offers: 1,
  },
  spent: { ...WALKING, lean: 0.26, high: 0.78, stride: 0.1, step: 0.5 },
  stunned: { ...WALKING, lean: -0.16, tilt: 0.24, high: 0.84, stride: 0.2, step: 1.5 },
} satisfies Record<string, RackStance>;

export type RackPoseId = keyof typeof STANCES;
export const RACK_POSES = Object.keys(STANCES) as RackPoseId[];
export const rackStance = (id: RackPoseId): RackStance => STANCES[id];

/* ---------- bones ---------- */

export interface RackLimb {
  start: Vector;
  joint: Vector;
  end: Vector;
}

export interface RackBones {
  /* The middle of its lower side. */
  rack: Posture;
  arms: [RackLimb & { wrist: number }, RackLimb & { wrist: number }];
  legs: [RackLimb, RackLimb];
  /* Whether the legs are folded up inside of it. */
  isFolded: boolean;
  toes: [Vector, Vector];
}

/* Half of it, in tiles. */
export const RACK = { wide: 0.235, deep: 0.165, high: 0.345 };
const THIGH = 0.19;
const SHIN = 0.2;
const ANKLE = 0.045;
const UPPER_ARM = 0.235;
const FOREARM = 0.25;

function along([x, y, z]: Vector, ahead: number, out: number, length: number): Vector {
  const inPlane = Math.cos(out) * length;
  return [x + Math.sin(out) * length, y + Math.sin(ahead) * inPlane, z - Math.cos(ahead) * inPlane];
}

function legsOf({ step, stride, high }: RackStance): { thigh: number; shin: number }[] {
  /* The less it stands up, the more the knees stick out in front. */
  const bent = Math.acos(Math.min(0.995, Math.max(0.2, high)));
  return [1, -1].map((side) => {
    const swing = Math.sin(step * Math.PI) * side * stride;
    const lifted = Math.max(0, Math.cos(step * Math.PI) * side) * stride;
    return { thigh: swing + bent + lifted * 0.7, shin: swing - bent * 0.9 - lifted * 0.9 };
  });
}

export function rackBonesOf(stance: RackStance): RackBones {
  const { lean, tilt, high, left, right } = stance;
  const angles = legsOf(stance);
  const lengths = angles.map(({ thigh, shin }) => Math.cos(thigh) * THIGH + Math.cos(shin) * SHIN + ANKLE);
  const isFolded = high === 0;
  const hips = isFolded ? 0.03 : Math.max(...lengths);
  const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
  /* A place on the rack, from the middle of its lower side. */
  const onRack = (x: number, y: number, z: number): Vector => {
    const [side, up] = [x * Math.cos(tilt) + z * Math.sin(tilt), z * Math.cos(tilt) - x * Math.sin(tilt)];
    return [side, y * cos + up * sin, hips + up * cos - y * sin];
  };
  const legs = angles.map(({ thigh, shin }, leg): RackLimb => {
    const side = leg === 0 ? -1 : 1;
    const start = onRack(side * 0.115, -0.01, 0.02);
    const joint = along(start, thigh, side * 0.14, THIGH);
    return { start, joint, end: along(joint, shin, side * -0.03, SHIN) };
  });
  const arms = [left, right].map(({ ahead, out, bend, wrist }, arm) => {
    const side = arm === 0 ? -1 : 1;
    const start = onRack(side * (RACK.wide + 0.004), 0.01, 0.5);
    const joint = along(start, ahead + lean * 0.6, side * out, UPPER_ARM);
    const end = along(joint, ahead + lean * 0.6 + bend, side * (out - bend * 0.34), FOREARM);
    return { start, joint, end, wrist };
  });
  return {
    rack: { at: onRack(0, 0, 0), pitch: -lean, roll: tilt },
    arms: arms as RackBones["arms"],
    legs: legs as RackBones["legs"],
    isFolded,
    toes: legs.map(({ end }, leg) => plus(end, [leg === 0 ? -0.02 : 0.02, 0.1, 0.022 - end[2]])) as RackBones["toes"],
  };
}
