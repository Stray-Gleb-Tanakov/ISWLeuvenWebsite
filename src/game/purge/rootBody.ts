/* What ROOT looks like. Plants that have to grow in the dark get long, thin and pale, because they are looking for
   light. This one started inside of somebody who was repairing a server. */

import { ballAround, between, darker, faceShape, minus, normalize, plus, type ColorAt } from "./bodyParts";
import { BodyAlbum } from "./bodyAlbum";
import { type BodyShape } from "./bodyPictures";
import {
  blendShapes,
  carve,
  egg,
  inPosture,
  intoPosture,
  limb,
  slab,
  together,
  type Distance,
  type Posture,
} from "./bodyShapes";
import type { Vector } from "./model";
import type { Color } from "./screen";
import { hashTile } from "./walls";

const PALE: Color = [178, 176, 146];
const VEIN: Color = [116, 134, 92];
const BRUISE: Color = [122, 104, 104];
const ROOT_BROWN: Color = [104, 84, 58];
const SHOOT: Color = [188, 200, 122];
const LEAF: Color = [150, 176, 84];
const STEEL: Color = [54, 58, 62];
const LAMP: Color = [150, 255, 170];
const RUST: Color = [96, 60, 42];

export interface RootPose {
  hips: Vector;
  chest: Vector;
  neck: Vector;
  head: Omit<Posture, "size">;
  leftElbow: Vector;
  leftHand: Vector;
  rightElbow: Vector;
  rightHand: Vector;
  /* The way the fingers go on. */
  leftWay: Vector;
  rightWay: Vector;
  leftFoot: Vector;
  rightFoot: Vector;
  /* The way everything that grows out of the mouth wants to go. */
  light: Vector;
}

/* Always the same number from 0 to 1 for the same strand. */
const chance = (strand: number, which: number): number => {
  return (hashTile(strand * 13 + which * 7 + 3, which + 5) % 100) / 100;
};

/* ---------- skin ---------- */

/* Stretched over the ribs, with green in the veins. */
const skinColor: ColorAt = (x, y, z) => {
  const vein = Math.abs(Math.sin(x * 46 + Math.sin(z * 31 + y * 20) * 1.9) + Math.sin(z * 27 - x * 17 + y * 31) * 0.6);
  if (vein < 0.09) return VEIN;
  const patch = Math.sin(x * 23 + Math.sin(z * 19) * 2) * Math.sin(z * 29 + y * 23);
  if (patch > 0.72) return BRUISE;
  return darker(PALE, 0.9 + patch * 0.1);
};

function bodyOf(pose: RootPose): BodyShape {
  const { hips, chest, neck, leftElbow, leftHand, rightElbow, rightHand } = pose;
  const shoulder = (side: 1 | -1): Vector => plus(neck, [side * 0.105, -0.01, -0.045]);
  const waist = between(hips, chest, 0.45);
  const skin = together(
    [
      limb(plus(chest, [-0.04, 0, 0]), plus(chest, [0.04, 0, 0]), 0.066),
      limb(chest, waist, 0.064, 0.036),
      limb(neck, plus(chest, [0, -0.01, 0.01]), 0.034, 0.058),
      limb(waist, hips, 0.036, 0.052),
      limb(plus(hips, [-0.035, 0, 0]), plus(hips, [0.035, 0, 0]), 0.047),
      limb(shoulder(-1), neck, 0.028, 0.024),
      limb(shoulder(1), neck, 0.028, 0.024),
      limb(shoulder(-1), leftElbow, 0.026, 0.017),
      limb(leftElbow, leftHand, 0.018, 0.0125),
      limb(shoulder(1), rightElbow, 0.026, 0.017),
      limb(rightElbow, rightHand, 0.018, 0.0125),
      limb(neck, plus(pose.head.at, [0, -0.012, -0.045]), 0.024, 0.019),
    ],
    0.022,
  );
  const spine = normalize(minus(chest, waist));
  return {
    distance: (x, y, z) => {
      const along = (x - chest[0]) * spine[0] + (y - chest[1]) * spine[1] + (z - chest[2]) * spine[2];
      const isRib = along < 0.05 && along > -0.13;
      const rib = isRib ? Math.max(0, Math.sin(along * 210 - Math.abs(x - chest[0]) * 60)) * 0.0045 : 0;
      return skin(x, y, z) - rib;
    },
    color: PALE,
    colorAt: skinColor,
    dye: null,
    shine: 0.26,
    thick: 0.07,
    around: ballAround([hips, chest, neck, leftElbow, leftHand, rightElbow, rightHand, pose.head.at], 0.08),
  };
}

/* ---------- a face that is turned up ---------- */

/* The eyes have grown shut, and the mouth can't any more. */
function faceOf({ head }: RootPose): BodyShape {
  const posture: Posture = { ...head, size: 0.92 };
  const lids = together(
    [egg([-0.0185, 0.044, 0.006], [0.0145, 0.0105, 0.011]), egg([0.0185, 0.044, 0.006], [0.0145, 0.0105, 0.011])],
    0.004,
  );
  const mouth = egg([0, 0.046, -0.044], [0.0165, 0.024, 0.0225]);
  const jaw = egg([0, 0.03, -0.076], [0.018, 0.015, 0.013]);
  const shape: Distance = (x, y, z) => {
    const face = blendShapes(blendShapes(faceShape(x, y, z), jaw(x, y, z), 0.018), lids(x, y, z), 0.006);
    return carve(face, mouth(x, y, z), 0.004);
  };
  const into = intoPosture(posture);
  return {
    distance: inPosture(posture, shape),
    color: PALE,
    colorAt: (worldX, worldY, worldZ) => {
      const { x, y, z } = into(worldX, worldY, worldZ);
      const isThroat = y > 0.008 && Math.hypot(x / 0.0172, (z + 0.044) / 0.0232) < 1;
      if (isThroat) return [34, 26, 20];
      const isSeam = Math.abs(z - 0.004 + x * x * 6) < 0.0016 && Math.abs(Math.abs(x) - 0.0185) < 0.012 && y > 0.03;
      if (isSeam) return BRUISE;
      return skinColor(worldX, worldY, worldZ);
    },
    dye: null,
    shine: 0.26,
    thick: 0.085,
    around: { middle: head.at, radius: 0.13 },
  };
}

/* ---------- what grows ---------- */

/* A bent line of limbs that gets thinner. */
function strandFrom(
  start: Vector,
  way: Vector,
  length: number,
  radius: number,
  seed: number,
  bends: number,
): Distance[] {
  const pieces: Distance[] = [];
  const steps = 3;
  let from = start;
  for (let step = 0; step < steps; step++) {
    const wild = (axis: number) => (chance(seed + step * 5, axis) - 0.5) * bends;
    const to = plus(from, [way[0] + wild(1), way[1] + wild(2), way[2] + wild(3)], length / steps);
    pieces.push(limb(from, to, radius * (1 - step / (steps + 0.4)), radius * (1 - (step + 1) / (steps + 0.4))));
    from = to;
  }
  return pieces;
}

const endOf = (start: Vector, way: Vector, length: number): Vector => plus(start, way, length);

function shootsOf({ head, light }: RootPose): BodyShape {
  const mouth = plus(head.at, light, 0.035);
  const way = normalize(light);
  const parts: Distance[] = [];
  for (let shoot = 0; shoot < 6; shoot++) {
    const own: Vector = [way[0] + (chance(shoot, 1) - 0.5) * 0.9, way[1] + (chance(shoot, 2) - 0.5) * 0.9, way[2]];
    const length = 0.09 + chance(shoot, 3) * 0.1;
    parts.push(...strandFrom(mouth, own, length, 0.0115, shoot * 11, 0.5));
    const tip = endOf(mouth, own, length * 0.92);
    const across: Vector = [0.017 + chance(shoot, 4) * 0.012, 0.006, 0.013];
    parts.push(egg(plus(tip, [0.014, 0, 0.004]), across), egg(plus(tip, [-0.013, 0.004, -0.004]), across));
  }
  return {
    distance: together(parts, 0.004),
    color: SHOOT,
    colorAt: (x, y, z) => (Math.sin(x * 330 + z * 210) * Math.sin(y * 260) > 0.35 ? LEAF : SHOOT),
    dye: null,
    shine: 0.12,
    thick: 0.03,
    around: { middle: plus(mouth, way, 0.09), radius: 0.17 },
  };
}

/* Fingers that didn't stop. */
function fingersOf({ leftHand, rightHand, leftWay, rightWay }: RootPose): BodyShape[] {
  return ([
    [leftHand, leftWay, 0],
    [rightHand, rightWay, 40],
  ] as [Vector, Vector, number][]).map(([hand, way, seed]) => {
    const parts: Distance[] = [];
    for (let finger = 0; finger < 6; finger++) {
      const spread = (finger - 2.5) * 0.2;
      const own: Vector = [
        way[0] + spread,
        way[1] + (chance(seed + finger, 1) - 0.5) * 0.4,
        way[2] + (chance(seed + finger, 2) - 0.5) * 0.4,
      ];
      parts.push(...strandFrom(hand, own, 0.13 + chance(seed + finger, 3) * 0.09, 0.0125, seed + finger * 7, 0.45));
    }
    return {
      distance: together(parts, 0.007),
      color: PALE,
      colorAt: skinColor,
      dye: null,
      shine: 0.2,
      thick: 0.026,
      around: { middle: plus(hand, normalize(way), 0.09), radius: 0.19 },
    };
  });
}

/* The legs, and everything below them that has found the floor. */
function rootsOf({ hips, leftFoot, rightFoot }: RootPose): BodyShape {
  const parts: Distance[] = [];
  const feet: [Vector, number][] = [
    [leftFoot, -1],
    [rightFoot, 1],
  ];
  for (const [foot, side] of feet) {
    const start = plus(hips, [side * 0.035, 0, -0.02]);
    const knee: Vector = [
      (start[0] + foot[0]) / 2 + side * 0.012,
      (start[1] + foot[1]) / 2 + 0.03,
      (start[2] + foot[2]) / 2,
    ];
    parts.push(limb(start, knee, 0.044, 0.027), limb(knee, foot, 0.028, 0.03));
    /* Two more that wind around the leg. */
    parts.push(limb(plus(start, [side * 0.03, 0.02, -0.04]), plus(knee, [-side * 0.022, 0.018, 0]), 0.011, 0.012));
    parts.push(limb(plus(knee, [-side * 0.022, 0.018, 0]), plus(foot, [side * 0.028, 0.012, 0.02]), 0.012, 0.011));
    for (let root = 0; root < 7; root++) {
      const angle = (root / 7) * Math.PI * 2 + side * 0.4;
      const way: Vector = [Math.cos(angle), Math.sin(angle), -0.14];
      parts.push(...strandFrom(
        plus(foot, [0, 0, 0.012]),
        way,
        0.13 + chance(root, side + 6) * 0.15,
        0.017,
        root * 9 + side * 3,
        0.55,
      ));
    }
  }
  return {
    distance: (x, y, z) => together(parts, 0.012)(x, y, z) - Math.sin(z * 160 + x * 90) * 0.0012,
    color: ROOT_BROWN,
    colorAt: (x, y, z) => {
      /* The skin ends somewhere at the knees, but nobody can say where. */
      const skin = Math.max(0, Math.min(1, (z - 0.22 + Math.sin(x * 70 + y * 50) * 0.04) * 7));
      const own = skinColor(x, y, z);
      return [0, 1, 2].map((part) => ROOT_BROWN[part] + (own[part] - ROOT_BROWN[part]) * skin) as unknown as Color;
    },
    dye: null,
    shine: 0.08,
    thick: 0.05,
    around: ballAround([hips, leftFoot, rightFoot], 0.32),
  };
}

/* ---------- the server ---------- */

/* Four units, still in their slots, only that the slots are ribs now. They're running. */
function serverIn({ chest, hips }: RootPose): BodyShape {
  const waist = between(hips, chest, 0.45);
  const parts: Distance[] = [];
  for (let unit = 0; unit < 4; unit++) {
    const at = plus(between(chest, waist, unit * 0.3 - 0.05), [(unit % 2 ? 1 : -1) * 0.008, 0.048, 0]);
    parts.push(slab(at, [0.052 - unit * 0.005, 0.03, 0.0095], 0.002));
  }
  const all = together(parts, 0.001);
  return {
    distance: all,
    color: STEEL,
    colorAt: (x, y, z) => {
      const isLamp = Math.sin(x * 300) > 0.86 && x > chest[0] - 0.034 && y > chest[1] + 0.07;
      if (isLamp) return LAMP;
      return Math.sin(x * 90 + z * 130) * Math.sin(z * 210) > 0.6 ? RUST : STEEL;
    },
    dye: null,
    shine: 0.4,
    thick: 0.05,
    around: { middle: plus(chest, [0, 0.03, -0.03]), radius: 0.13 },
  };
}

function shapesOf(pose: RootPose): BodyShape[] {
  return [bodyOf(pose), faceOf(pose), serverIn(pose), shootsOf(pose), ...fingersOf(pose), rootsOf(pose)];
}

/* ---------- how it stands ---------- */

/* Under a lamp, with everything it has turned towards it. */
const BASKING: RootPose = {
  hips: [0, 0, 0.5],
  chest: [0.01, 0.02, 0.73],
  neck: [0, 0.03, 0.86],
  head: { at: [0.005, 0.055, 0.985], pitch: 1.05, roll: 0.12 },
  leftElbow: [-0.2, 0.09, 0.72],
  leftHand: [-0.29, 0.2, 0.86],
  rightElbow: [0.21, 0.08, 0.7],
  rightHand: [0.31, 0.17, 0.82],
  leftWay: [-0.2, 0.2, 1],
  rightWay: [0.25, 0.15, 1],
  leftFoot: [-0.07, 0.0, 0.04],
  rightFoot: [0.075, 0.02, 0.04],
  light: [0, 0.35, 1],
};

/* It has found something brighter. */
function walking(stride: number): RootPose {
  const lean = 0.09;
  return {
    hips: [stride * 0.012, -0.02, 0.485],
    chest: [stride * 0.02, 0.06, 0.71],
    neck: [stride * 0.022, 0.05 + lean, 0.83],
    head: { at: [stride * 0.03, 0.12 + lean, 0.905], pitch: 0.28, roll: stride * 0.16 },
    leftElbow: [-0.18, 0.17 + stride * 0.03, 0.66],
    leftHand: [-0.15, 0.36 + stride * 0.05, 0.71],
    rightElbow: [0.19, 0.15 - stride * 0.03, 0.65],
    rightHand: [0.17, 0.34 - stride * 0.05, 0.68],
    leftWay: [0.1, 1, 0.15],
    rightWay: [-0.1, 1, 0.1],
    leftFoot: [-0.075, stride * 0.13, 0.04 + Math.max(0, -stride) * 0.02],
    rightFoot: [0.08, -stride * 0.13, 0.04 + Math.max(0, stride) * 0.02],
    light: [0, 1, 0.35],
  };
}

const REACHING: RootPose = {
  ...walking(0.8),
  chest: [0, 0.09, 0.72],
  neck: [0, 0.18, 0.84],
  head: { at: [0, 0.26, 0.9], pitch: 0.1 },
  leftElbow: [-0.28, 0.18, 0.76],
  leftHand: [-0.33, 0.38, 0.86],
  rightElbow: [0.29, 0.17, 0.75],
  rightHand: [0.34, 0.37, 0.84],
  leftWay: [0.5, 1, 0.1],
  rightWay: [-0.5, 1, 0.1],
  light: [0, 1, 0.1],
};

const HOLDING: RootPose = {
  ...REACHING,
  leftElbow: [-0.2, 0.3, 0.72],
  leftHand: [-0.08, 0.47, 0.76],
  rightElbow: [0.2, 0.29, 0.7],
  rightHand: [0.08, 0.46, 0.7],
  leftWay: [1, 0.2, 0],
  rightWay: [-1, 0.2, 0],
};

/* Without light it falls together. */
const WITHERED: RootPose = {
  hips: [0, -0.06, 0.15],
  chest: [0.05, 0.12, 0.13],
  neck: [0.08, 0.24, 0.09],
  head: { at: [0.13, 0.33, 0.075], pitch: -0.6, roll: 1.2 },
  leftElbow: [-0.17, 0.2, 0.05],
  leftHand: [-0.24, 0.36, 0.03],
  rightElbow: [0.26, 0.2, 0.05],
  rightHand: [0.38, 0.32, 0.03],
  leftWay: [-0.3, 1, 0],
  rightWay: [0.6, 1, 0],
  leftFoot: [-0.12, -0.24, 0.035],
  rightFoot: [0.13, -0.2, 0.035],
  light: [0.4, 1, 0.1],
};

const POSES = {
  basking: BASKING,
  walk0: walking(1),
  walk1: walking(0.15),
  walk2: walking(-1),
  walk3: walking(-0.15),
  reaching: REACHING,
  holding: HOLDING,
  withered: WITHERED,
} satisfies Record<string, RootPose>;

export type RootPoseId = keyof typeof POSES;
const POSE_IDS = Object.keys(POSES) as RootPoseId[];
export const numberOfRootPose = (id: RootPoseId): number => POSE_IDS.indexOf(id);

export const rootAlbum = new BodyAlbum(POSE_IDS.length, (pose) => shapesOf(POSES[POSE_IDS[pose]]));
