/* What OFF looks like: a meeting room with the light off, that has stood up. Nobody can see it. Only its wet
   edges catch what little light there is, and below the knees there isn't anything any more. */

import { BodyAlbum } from "./bodyAlbum";
import { across, ballAround, between, plus } from "./bodyParts";
import { pictureSize, type BodyShape } from "./bodyPictures";
import {
  blendShapes,
  carve,
  egg,
  inPosture,
  intoPosture,
  limb,
  outOfPosture,
  together,
  type Distance,
  type Posture,
} from "./bodyShapes";
import { longHand, type HandLook } from "./longHands";
import type { Vector } from "./model";
import type { Color } from "./screen";

const NOTHING: Color = [34, 38, 48];
const DEEPER: Color = [6, 6, 9];
/* How bright the light on its edges is. */
const WET = 190;

/* ---------- how it stands ---------- */

interface DarkArm {
  /* From the shoulder: forward, and away from the body. */
  ahead: number;
  out: number;
  /* How much further forward the elbow bends. */
  bend: number;
  wrist: number;
}

interface DarkStance {
  lean: number;
  /* The head: looking down (less than 0) or up, turned, and leaning over. */
  nod: number;
  turn: number;
  tilt: number;
  /* From chin to chest. */
  mouth: number;
  left: DarkArm;
  right: DarkArm;
}

const LOOSE: DarkArm = { ahead: 0.12, out: 0.1, bend: 0.16, wrist: 0 };

const STANCES = {
  lurkLeft: { lean: 0.1, nod: -0.2, turn: 0.1, tilt: 0.34, mouth: 0, left: LOOSE, right: LOOSE },
  lurkRight: {
    lean: 0.14,
    nod: -0.26,
    turn: -0.12,
    tilt: -0.3,
    mouth: 0,
    left: { ...LOOSE, ahead: 0.3, bend: 0.5 },
    right: LOOSE,
  },
  /* The click. */
  coils: {
    lean: -0.18,
    nod: 0.06,
    turn: 0,
    tilt: 0.1,
    mouth: 0.34,
    left: { ahead: -0.5, out: 0.6, bend: 1.2, wrist: 0.5 },
    right: { ahead: -0.5, out: 0.6, bend: 1.2, wrist: 0.5 },
  },
  strikes: {
    lean: 0.62,
    nod: -0.1,
    turn: 0,
    tilt: -0.08,
    mouth: 1,
    left: { ahead: 0.66, out: 0.94, bend: 0.62, wrist: 0.4 },
    right: { ahead: 0.82, out: 0.86, bend: 0.56, wrist: 0.4 },
  },
  /* Caught in the light. It can't look away. */
  stunned: {
    lean: -0.24,
    nod: 0.24,
    turn: 0.36,
    tilt: 0.24,
    mouth: 0.62,
    left: { ahead: 1.5, out: 0.3, bend: 1.15, wrist: -0.3 },
    right: { ahead: 1.1, out: 0.5, bend: 1.4, wrist: 0.4 },
  },
} satisfies Record<string, DarkStance>;

export type OffPoseId = keyof typeof STANCES;
const OFF_POSES = Object.keys(STANCES) as OffPoseId[];

const HIPS = 0.66;
const UPPER_ARM = 0.33;
const FOREARM = 0.36;
const HEAD_SIZE = 1.28;

function along([x, y, z]: Vector, ahead: number, out: number, length: number): Vector {
  const inPlane = Math.cos(out) * length;
  return [x + Math.sin(out) * length, y + Math.sin(ahead) * inPlane, z - Math.cos(ahead) * inPlane];
}

interface DarkBones {
  hips: Vector;
  belly: Vector;
  chest: Vector;
  neck: Vector;
  head: Posture;
  arms: { start: Vector; joint: Vector; end: Vector; wrist: number }[];
}

function bonesOf({ lean, nod, turn, tilt, left, right }: DarkStance): DarkBones {
  const hips: Vector = [0, -Math.sin(lean) * 0.2, HIPS];
  const onBack = (x: number, y: number, z: number): Vector => {
    const bent = lean * (0.7 + z * 0.8);
    return plus(hips, [x, y * Math.cos(bent) + z * Math.sin(bent), z * Math.cos(bent) - y * Math.sin(bent)]);
  };
  const arms = [left, right].map(({ ahead, out, bend, wrist }, arm) => {
    const side = arm === 0 ? -1 : 1;
    const start = onBack(side * 0.135, 0, 0.43);
    const joint = along(start, ahead, side * out, UPPER_ARM);
    return { start, joint, end: along(joint, ahead + bend, side * out * 0.3, FOREARM), wrist };
  });
  return {
    hips,
    belly: onBack(0, 0.01, 0.16),
    chest: onBack(0, 0, 0.34),
    neck: onBack(0, 0.01, 0.48),
    head: { at: onBack(0, 0.045, 0.62), pitch: nod, yaw: turn, roll: tilt, size: HEAD_SIZE },
    arms,
  };
}

/* ---------- the head ---------- */

const EYE: Vector = [0.034, 0.058, 0.012];
const MOUTH_TOP = -0.022;

/* No nose, no lips, no ears. Two holes, and a slit that goes on over the chin and down the throat. */
function headOf(mouth: number): Distance {
  const skull = together(
    [egg([0, -0.012, 0.03], [0.068, 0.082, 0.082]), egg([0, 0.012, -0.04], [0.048, 0.058, 0.062])],
    0.03,
  );
  const socket = egg([0, 0, 0], [0.021, 0.026, 0.027]);
  const long = 0.03 + mouth * 0.15;
  const slit = egg([0, 0.066, MOUTH_TOP - long / 2], [0.009 + mouth * 0.034, 0.05, long / 2 + 0.006]);
  return (x, y, z) => {
    const holes = Math.min(socket(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]), slit(x, y, z));
    return carve(skull(x, y, z), holes, 0.012);
  };
}

/* What can be seen glowing in its face: two eyes, and when it's open the teeth on both sides of the slit. */
export function facesOf(id: OffPoseId): { eyes: Vector[]; teeth: Vector[] } {
  const stance = STANCES[id];
  const { head } = bonesOf(stance);
  const eyes = [-1, 1].map((side) => outOfPosture(head, [side * EYE[0], EYE[1] - 0.004, EYE[2]]));
  const { mouth } = stance;
  if (mouth < 0.2) return { eyes, teeth: [] };
  const teeth: Vector[] = [];
  const rows = 4 + Math.round(mouth * 5);
  for (let row = 0; row < rows; row++) {
    const share = (row + 0.5) / rows;
    const wide = Math.sin(share * Math.PI) * (0.006 + mouth * 0.027) + 0.003;
    const z = MOUTH_TOP - share * (0.03 + mouth * 0.15);
    /* The slit runs along the throat further down. */
    const y = 0.064 - share * mouth * 0.05;
    for (const side of [-1, 1]) teeth.push(outOfPosture(head, [side * wide, y, z]));
  }
  return { eyes, teeth };
}

/* ---------- the rest ---------- */

/* It gets thinner towards the floor, and darker, until there is only floor. */
const FADES = { from: 0.5, to: 0.12 };
const fadeAt = (z: number): number => Math.max(0, Math.min(1, (z - FADES.to) / (FADES.from - FADES.to)));

const skinColor = (_x: number, _y: number, z: number): Color => {
  const share = fadeAt(z);
  return [0, 1, 2].map((part) => DEEPER[part] + (NOTHING[part] - DEEPER[part]) * share) as unknown as Color;
};

const HANDS: HandLook = { skinColor, nail: NOTHING, size: 1.16, long: 1.2 };

function bodyOf({ hips, belly, chest, neck, head }: DarkBones, mouth: number): BodyShape {
  const soft = together(
    [
      limb(across(hips, -0.03), across(hips, 0.03), 0.056),
      limb(hips, belly, 0.054, 0.043),
      limb(belly, chest, 0.043, 0.074),
      limb(across(chest, -0.05), across(chest, 0.05), 0.066),
      limb(plus(chest, [0, 0, 0.02]), neck, 0.052, 0.027),
      limb(neck, plus(head.at, [0, -0.02, -0.03]), 0.027, 0.036),
      /* Two legs, more or less. */
      limb(across(hips, -0.045), [-0.075, hips[1] + 0.02, 0.34], 0.05, 0.032),
      limb([-0.075, hips[1] + 0.02, 0.34], [-0.085, hips[1] - 0.03, 0.08], 0.032, 0.008),
      limb(across(hips, 0.045), [0.075, hips[1] + 0.03, 0.35], 0.05, 0.032),
      limb([0.075, hips[1] + 0.03, 0.35], [0.09, hips[1] - 0.02, 0.1], 0.032, 0.008),
    ],
    0.03,
  );
  const skull = inPosture(head, headOf(mouth));
  const into = intoPosture(head);
  return {
    distance: (x, y, z) => {
      const distance = blendShapes(soft(x, y, z), skull(x, y, z), 0.016);
      if (distance > 0.03) return distance;
      /* Ribs. */
      const isRib = z > belly[2] && z < chest[2] + 0.06 && Math.abs(x) > 0.014;
      return isRib ? distance - Math.sin((z + Math.abs(x) * 0.5) * 230) * 0.003 : distance;
    },
    color: NOTHING,
    colorAt: (x, y, z) => {
      const place = into(x, y, z);
      const isHole = Math.hypot(Math.abs(place.x) - EYE[0], place.z - EYE[2]) < 0.017 && place.y > 0.02;
      return isHole ? DEEPER : skinColor(x, y, z);
    },
    dye: "jacket",
    shine: 0,
    edge: WET,
    thick: 0.09,
    around: ballAround([hips, belly, chest, neck, head.at, [0, hips[1], 0.1]], 0.14),
  };
}

function armShape({ start, joint, end }: DarkBones["arms"][number]): BodyShape {
  const second = between(joint, end, 0.5);
  const shape = together(
    [
      egg(start, [0.046, 0.044, 0.046]),
      limb(start, joint, 0.031, 0.019),
      egg(joint, [0.023, 0.023, 0.024]),
      /* One elbow too many. */
      limb(joint, plus(second, [0, 0.012, 0.012]), 0.019, 0.017),
      egg(plus(second, [0, 0.012, 0.012]), [0.02, 0.02, 0.021]),
      limb(plus(second, [0, 0.012, 0.012]), end, 0.017, 0.0135),
    ],
    0.012,
  );
  return {
    distance: shape,
    color: NOTHING,
    colorAt: skinColor,
    dye: "jacket",
    shine: 0,
    edge: WET,
    thick: 0.036,
    around: ballAround([start, joint, end], 0.06),
  };
}

function shapesOf(id: OffPoseId): BodyShape[] {
  const stance = STANCES[id];
  const bones = bonesOf(stance);
  const isReaching = stance.mouth > 0.2;
  const hand = { spread: isReaching ? 1 : 0.3, curl: isReaching ? 0.36 : 0.16 };
  return [
    bodyOf(bones, stance.mouth),
    ...bones.arms.map(armShape),
    ...bones.arms.map((arm, index): BodyShape => {
      return {
        ...longHand({ ...arm, ...hand, side: index === 0 ? -1 : 1 }, HANDS),
        dye: "jacket",
        shine: 0,
        edge: WET,
      };
    }),
  ];
}

export const numberOfOffPose = (id: OffPoseId): number => OFF_POSES.indexOf(id);

export const offAlbum = new BodyAlbum(
  OFF_POSES.length,
  (pose) => shapesOf(OFF_POSES[pose]),
  pictureSize(0.86, 1.52, true),
);
