/* What NEXUS looks like: a guard dog that somebody left alone in the dark for seven years. He has stopped eating, his
   eyes have nearly grown shut because there was nothing to see, and he has grown more ears. */

import { ballAround, between, darker, normalize, plus, type ColorAt } from "./bodyParts";
import { BodyAlbum } from "./bodyAlbum";
import { pictureSize, type BodyShape } from "./bodyPictures";
import {
  blendShapes,
  carve,
  egg,
  inPosture,
  intoPosture,
  limb,
  together,
  type Distance,
  type Posture,
} from "./bodyShapes";
import { HOUND_POSES, houndPose, type HoundPose, type HoundPoseId } from "./houndPoses";
import type { Vector } from "./model";
import type { Color } from "./screen";
import { hashTile } from "./walls";

/* He's long, not tall, and his legs are often behind each other. */
const SIZE = pictureSize(0.92, 1.12, true);

const HIDE: Color = [104, 97, 99];
const BELLY: Color = [124, 104, 102];
const SCAR: Color = [142, 104, 100];
const DARK: Color = [44, 41, 43];
const GUMS: Color = [138, 52, 52];
const THROAT: Color = [38, 14, 16];
const TOOTH: Color = [204, 194, 158];
const CLAW: Color = [38, 34, 32];
const INNER_EAR: Color = [128, 84, 82];
const STEEL: Color = [96, 100, 106];
const MILKY: Color = [204, 206, 192];

const mix = (first: Color, second: Color, share: number): Color => {
  return [0, 1, 2].map((part) => first[part] + (second[part] - first[part]) * share) as unknown as Color;
};

/* Always the same number from 0 to 1 for the same thing. */
const chance = (thing: number, which: number): number => (hashTile(thing * 17 + which * 5 + 9, which + 31) % 100) / 100;

/* ---------- his hide ---------- */

/* Hardly any hair is left on it. Lighter below, and full of old scratches. */
function hideColor(middleOf: (y: number) => number): ColorAt {
  return (x, y, z) => {
    const isBelow = Math.max(0, Math.min(1, (middleOf(y) - z) * 9));
    const patch = Math.sin(x * 21 + Math.sin(y * 13) * 2) * Math.sin(z * 24 + y * 17);
    const own = mix(darker(HIDE, 0.86 + patch * 0.16), BELLY, isBelow * 0.75);
    const scratch = Math.abs(Math.sin(y * 19 + z * 33 + Math.sin(x * 9) * 1.4));
    const isScratched = scratch < 0.05 && Math.sin(y * 7 + z * 5 + x * 3) > 0.35;
    if (isScratched) return SCAR;
    const speck = hashTile(Math.floor((x + y) * 170) + 700, Math.floor((z - x) * 170) + 300) % 9;
    return speck === 0 ? darker(own, 0.72) : own;
  };
}

interface Legs {
  shoulders: Vector[];
  elbows: Vector[];
  wrists: Vector[];
  hipJoints: Vector[];
  knees: Vector[];
  hocks: Vector[];
}

const SIDES_OF_HIM = [-1, 1];
const ANKLE: Vector = [0, 0, 0.035];

/* The front ones bend back at the elbow, the ones behind bend forward at the knee and back again at the hock. */
function legsOf({ chest, hips, frontPaws, backPaws }: HoundPose): Legs {
  const shoulders = SIDES_OF_HIM.map((side) => plus(chest, [side * 0.1, 0.1, -0.03]));
  const ankles = frontPaws.map((paw) => plus(paw, ANKLE));
  const elbows = shoulders.map((shoulder, leg) => {
    return plus(between(shoulder, ankles[leg], 0.46), [SIDES_OF_HIM[leg] * 0.022, -0.075, 0.01]);
  });
  const wrists = elbows.map((elbow, leg) => plus(between(elbow, ankles[leg], 0.68), [0, 0.026, 0]));
  const hipJoints = SIDES_OF_HIM.map((side) => plus(hips, [side * 0.08, -0.02, -0.02]));
  const heels = backPaws.map((paw) => plus(paw, ANKLE));
  const knees = hipJoints.map((hip, leg) => {
    return plus(between(hip, heels[leg], 0.42), [SIDES_OF_HIM[leg] * 0.035, 0.13, 0.01]);
  });
  const hocks = knees.map((knee, leg) => plus(between(knee, heels[leg], 0.5), [0, -0.12, 0.02]));
  return { shoulders, elbows, wrists, hipJoints, knees, hocks };
}

const NECK_ON_CHEST: Vector = [0, 0.16, 0.07];

function torsoOf(pose: HoundPose, legs: Legs): BodyShape {
  const { chest, hips, head } = pose;
  const { shoulders, elbows, hipJoints, knees } = legs;
  const behindRibs = between(chest, hips, 0.42);
  const neck = plus(chest, NECK_ON_CHEST);
  const skull = plus(head.at, [0, -0.05, -0.01]);
  const flesh = together(
    [
      egg(plus(chest, [0, 0, -0.035]), [0.112, 0.235, 0.17]),
      egg(plus(chest, [0, 0.12, 0.05]), [0.1, 0.12, 0.1]),
      limb(plus(chest, [0, -0.12, 0.03]), plus(behindRibs, [0, 0, 0.02]), 0.092, 0.054),
      limb(plus(behindRibs, [0, 0, 0.02]), hips, 0.052, 0.08),
      egg(plus(hips, [0, -0.02, 0]), [0.1, 0.12, 0.095]),
      limb(neck, between(neck, skull, 0.5), 0.092, 0.07),
      limb(between(neck, skull, 0.5), skull, 0.07, 0.055),
      ...shoulders.map((shoulder, leg) => limb(plus(shoulder, [0, -0.02, 0.05]), elbows[leg], 0.066, 0.036)),
      ...hipJoints.map((hip, leg) => limb(hip, knees[leg], 0.076, 0.042)),
    ],
    0.034,
  );
  const spineAt = (y: number) => {
    const share = Math.max(0, Math.min(1, (y - hips[1]) / (chest[1] - hips[1] || 1)));
    return hips[2] + (chest[2] - hips[2]) * share;
  };
  return {
    distance: (x, y, z) => {
      const distance = flesh(x, y, z);
      if (distance > 0.03) return distance;
      const beside = Math.abs(x);
      const above = z - spineAt(y);
      /* Every bone of it can be counted. */
      const isOnRibs = y > chest[1] - 0.24 && y < chest[1] + 0.1 && beside > 0.035 && above < 0.07 && above > -0.17;
      const rib = isOnRibs ? Math.max(0, Math.sin((y - chest[1]) * 118 + above * 26)) * 0.0135 : 0;
      const isOnSpine = beside < 0.03 && above > 0.04;
      const bone = isOnSpine ? Math.max(0, Math.sin(y * 92)) * 0.015 * (1 - beside / 0.03) : 0;
      return distance - rib - bone;
    },
    color: HIDE,
    colorAt: hideColor((y) => spineAt(y) - 0.09),
    dye: null,
    shine: 0.2,
    thick: 0.14,
    around: ballAround([hips, chest, skull, ...elbows, ...knees], 0.12),
  };
}

function lowerLegsOf({ frontPaws, backPaws }: HoundPose, { elbows, wrists, knees, hocks }: Legs): BodyShape[] {
  const legOf = (top: Vector, middle: Vector, paw: Vector, wide: number): BodyShape => {
    const ankle = plus(paw, ANKLE);
    const toes = [-0.03, -0.01, 0.01, 0.03].map((x) => {
      return limb(plus(ankle, [x * 0.8, 0.012, -0.008]), plus(paw, [x * 1.35, 0.075, 0.016]), 0.0155, 0.0125);
    });
    const claws = [-0.03, -0.01, 0.01, 0.03].map((x) => {
      return limb(plus(paw, [x * 1.35, 0.082, 0.018]), plus(paw, [x * 1.5, 0.122, 0.002]), 0.0062, 0.0015);
    });
    const flesh = together(
      [limb(top, middle, wide, wide * 0.68), limb(middle, ankle, wide * 0.72, 0.021), ...toes],
      0.012,
    );
    const nails = together(claws, 0.001);
    return {
      distance: (x, y, z) => Math.min(flesh(x, y, z), nails(x, y, z)),
      color: HIDE,
      colorAt: (x, y, z) => {
        if (nails(x, y, z) < flesh(x, y, z)) return CLAW;
        return hideColor(() => -1)(x, y, z);
      },
      dye: null,
      shine: 0.2,
      thick: 0.056,
      around: ballAround([top, middle, ankle, plus(paw, [0, 0.12, 0])], 0.05),
    };
  };
  return [
    ...elbows.map((elbow, leg) => legOf(elbow, wrists[leg], frontPaws[leg], 0.037)),
    ...knees.map((knee, leg) => legOf(knee, hocks[leg], backPaws[leg], 0.043)),
  ];
}

/* ---------- his head ---------- */

/* In the space of his skull: where the two halves of his mouth end. */
const MUZZLE: Vector = [0, 0.245, -0.02];
const HINGE: Vector = [0, 0.03, -0.045];
const JAW_LENGTH = 0.2;

const jawTip = (jaw: number): Vector => plus(HINGE, [0, Math.cos(jaw + 0.06), -Math.sin(jaw + 0.06)], JAW_LENGTH);

function headOf({ head, jaw }: HoundPose): BodyShape {
  const tip = jawTip(jaw);
  const skull = together(
    [
      egg([0, 0, 0], [0.069, 0.1, 0.066]),
      limb([0, 0.05, -0.008], MUZZLE, 0.05, 0.029),
      egg([-0.045, 0.0, -0.026], [0.032, 0.062, 0.045]),
      egg([0.045, 0.0, -0.026], [0.032, 0.062, 0.045]),
      limb([-0.03, 0.082, 0.032], [0.03, 0.082, 0.032], 0.019),
      egg([0, 0.262, -0.012], [0.022, 0.018, 0.018]),
    ],
    0.02,
  );
  const lower = limb(HINGE, tip, 0.032, 0.02);
  const sockets = together(
    [egg([-0.037, 0.085, 0.012], [0.02, 0.022, 0.015]), egg([0.037, 0.085, 0.012], [0.02, 0.022, 0.015])],
    0.002,
  );
  const lids = together(
    [egg([-0.036, 0.074, 0.011], [0.019, 0.02, 0.014]), egg([0.036, 0.074, 0.011], [0.019, 0.02, 0.014])],
    0.002,
  );
  const shape: Distance = (x, y, z) => {
    const upper = blendShapes(carve(skull(x, y, z), sockets(x, y, z), 0.008), lids(x, y, z), 0.005);
    const wrinkle = y > 0.1 && z > -0.02 ? Math.max(0, Math.sin(y * 210)) * 0.0022 : 0;
    return blendShapes(upper - wrinkle, lower(x, y, z), 0.006);
  };
  const into = intoPosture(head);
  const color = hideColor(() => -1);
  return {
    distance: inPosture(head, shape),
    color: HIDE,
    colorAt: (worldX, worldY, worldZ) => {
      const { x, y, z } = into(worldX, worldY, worldZ);
      const own = color(worldX, worldY, worldZ);
      if (y > 0.246 && z > -0.03) return DARK;
      const fromEye = Math.abs(Math.abs(x) - 0.037);
      /* One of them never shut completely. */
      const isOpen = x > 0.026 && y > 0.066 && y < 0.102 && Math.abs(z - 0.012) < 0.0085 - Math.abs(y - 0.084) * 0.3;
      if (isOpen) return MILKY;
      /* What is left of the other one is a seam. */
      if (y > 0.05 && y < 0.12 && fromEye < 0.02 && Math.abs(z - 0.011 - fromEye * 0.25) < 0.0024) return SCAR;
      const upperLip = -0.04 - (y - 0.05) * 0.03;
      const isMouth = y > 0.055 && z < upperLip && lower(x, y, z) > 0.004;
      if (isMouth) return y < 0.11 ? THROAT : GUMS;
      const lowerTop = z - (HINGE[2] + ((tip[2] - HINGE[2]) * (y - HINGE[1])) / JAW_LENGTH);
      const isInside = y > 0.05 && lowerTop > 0.012 && lower(x, y, z) < 0.004;
      if (isInside) return Math.abs(x) < 0.014 ? mix(GUMS, SCAR, 0.4) : GUMS;
      return y > 0.12 ? darker(own, 0.94) : own;
    },
    dye: null,
    shine: 0.3,
    thick: 0.09,
    around: { middle: plus(head.at, [0, 0.04, -0.01]), radius: 0.36 },
  };
}

/* They never stopped growing. */
function teethOf({ head, jaw }: HoundPose): BodyShape {
  const tip = jawTip(jaw);
  const parts: Distance[] = [];
  for (const side of SIDES_OF_HIM) {
    for (let tooth = 0; tooth < 7; tooth++) {
      const share = tooth / 6;
      const isFang = tooth === 5;
      const length = isFang ? 0.062 : 0.022 + chance(tooth, side + 2) * 0.016;
      const wide = isFang ? 0.0082 : 0.0056;
      const y = 0.09 + share * 0.145;
      const x = side * (0.037 - share * 0.02);
      const crooked = (chance(tooth, side + 6) - 0.5) * 0.012;
      parts.push(limb([x, y, -0.036], [x + crooked, y + crooked + 0.004, -0.04 - length], wide, 0.0012));
      const below = plus(HINGE, [0, tip[1] - HINGE[1], tip[2] - HINGE[2]], 0.3 + share * 0.66);
      const lowerLength = tooth === 6 ? 0.05 : 0.018 + chance(tooth, side + 9) * 0.014;
      const start = plus(below, [side * (0.027 - share * 0.013), 0, 0.012]);
      parts.push(limb(
        start,
        plus(start, [side * 0.004, Math.sin(jaw) * lowerLength, Math.cos(jaw) * lowerLength]),
        wide * 0.9,
        0.0012,
      ));
    }
  }
  return {
    distance: inPosture(head, together(parts, 0.001)),
    color: TOOTH,
    colorAt: (x, y, z) => (hashTile(
      Math.floor(y * 400) + 90,
      Math.floor((x + z) * 400) + 60,
    ) % 5 === 0 ? [146, 124, 84] : TOOTH),
    dye: null,
    shine: 0.5,
    thick: 0.013,
    around: { middle: plus(head.at, [0, 0.03, -0.05]), radius: 0.33 },
  };
}

/* ---------- his ears ---------- */

/* A funnel that is open in front. */
function earShape(length: number): Distance {
  const outside = limb([0, 0, 0], [0, 0, length], length * 0.21, length * 0.03);
  const inside = limb(
    [0, length * 0.13, length * 0.1],
    [0, length * 0.07, length * 0.86],
    length * 0.17,
    length * 0.02,
  );
  return (x, y, z) => carve(outside(x, y, z), inside(x, y, z), 0.004);
}

/* Two where they belong, and then a row of smaller ones down the neck. */
function earsOf({ chest, head, ears }: HoundPose): BodyShape[] {
  const into = plus(chest, NECK_ON_CHEST);
  const postures: { posture: Posture; length: number }[] = [];
  const { at, yaw = 0, roll = 0 } = head;
  for (const side of SIDES_OF_HIM) {
    const base = plus(at, [side * 0.05 * Math.cos(yaw), -0.045, 0.045 - side * roll * 0.04]);
    postures.push({
      posture: { at: base, yaw: -side * 0.35 + yaw, pitch: ears * 0.28 - 0.2, roll: side * 0.34 + roll },
      length: 0.235,
    });
    for (let ear = 0; ear < 3; ear++) {
      const place = between(plus(at, [0, -0.07, 0.02]), into, 0.2 + ear * 0.42);
      const small: Posture = {
        at: plus(place, [side * 0.055, 0, 0.035]),
        yaw: -side * (0.5 + ear * 0.2),
        pitch: ears * 0.35 - 0.3 - ear * 0.1,
        roll: side * (0.75 + ear * 0.12),
      };
      postures.push({ posture: small, length: 0.185 - ear * 0.022 });
    }
  }
  return postures.map(({ posture, length }): BodyShape => {
    const shape = earShape(length);
    const inEar = intoPosture(posture);
    return {
      distance: inPosture(posture, shape),
      color: HIDE,
      colorAt: (worldX, worldY, worldZ) => {
        const { x, y, z } = inEar(worldX, worldY, worldZ);
        const isInside = y > -length * 0.03 && Math.abs(x) < length * (0.19 - (z / length) * 0.15);
        if (!isInside) return darker(HIDE, 0.8);
        return Math.sin(z * 190 + x * 80) > 0.8 ? SCAR : INNER_EAR;
      },
      dye: null,
      shine: 0.12,
      thick: 0.022,
      around: { middle: plus(posture.at, [0, 0, length * 0.4]), radius: length * 0.95 },
    };
  });
}

/* ---------- what somebody once put on him ---------- */

/* Where his collar is, and which way his neck goes there. */
export function collarOf({ chest, head }: HoundPose): { middle: Vector; along: Vector } {
  const neck = plus(chest, NECK_ON_CHEST);
  const skull = plus(head.at, [0, -0.05, -0.01]);
  return {
    middle: between(neck, skull, 0.62),
    along: normalize([skull[0] - neck[0], skull[1] - neck[1], skull[2] - neck[2]]),
  };
}

/* Half as wide as the collar. */
export const COLLAR = 0.086;

function collarShape(pose: HoundPose): BodyShape {
  const { middle, along } = collarOf(pose);
  return {
    distance: (x, y, z) => {
      const offset: Vector = [x - middle[0], y - middle[1], z - middle[2]];
      const up = offset[0] * along[0] + offset[1] * along[1] + offset[2] * along[2];
      const out = Math.sqrt(Math.max(0, offset[0] ** 2 + offset[1] ** 2 + offset[2] ** 2 - up * up));
      return Math.max(Math.abs(out - COLLAR + 0.006) - 0.009, Math.abs(up) - 0.02);
    },
    color: STEEL,
    colorAt: (x, y, z) => (Math.sin(x * 130 + z * 170) * Math.sin(y * 150) > 0.5 ? [98, 66, 48] : STEEL),
    dye: null,
    shine: 0.5,
    thick: 0.05,
    around: { middle, radius: 0.12 },
  };
}

function tailOf({ hips, tail }: HoundPose): BodyShape {
  const start = plus(hips, [0, -0.11, 0.03]);
  const way = normalize(tail);
  const middle = plus(start, [way[0], way[1], way[2] - 0.12], 0.17);
  const end = plus(middle, [way[0] * 1.3, way[1], way[2] + 0.25], 0.17);
  const bones = together([limb(start, middle, 0.03, 0.017), limb(middle, end, 0.017, 0.007)], 0.01);
  return {
    distance: (x, y, z) => bones(x, y, z) - Math.max(0, Math.sin((y + z * 0.6) * 160)) * 0.003,
    color: HIDE,
    colorAt: hideColor(() => -1),
    dye: null,
    shine: 0.15,
    thick: 0.03,
    around: ballAround([start, middle, end], 0.05),
  };
}

function shapesOf(pose: HoundPose): BodyShape[] {
  const legs = legsOf(pose);
  return [
    torsoOf(pose, legs),
    headOf(pose),
    teethOf(pose),
    ...earsOf(pose),
    ...lowerLegsOf(pose, legs),
    collarShape(pose),
    tailOf(pose),
  ];
}

/* ---------- pictures ---------- */

export const numberOfHoundPose = (id: HoundPoseId): number => HOUND_POSES.indexOf(id);

export const houndAlbum = new BodyAlbum(HOUND_POSES.length, (pose) => shapesOf(houndPose(HOUND_POSES[pose])), SIZE);
