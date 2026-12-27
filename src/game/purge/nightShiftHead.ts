/* The head of the Night Shift: an old man who hasn't slept since 2019, in a fur hat with the flaps down. Where the
   mouth was the skin has closed over the teeth. Nobody in the game ever says anything about that.

   Everything here is in the space of the head, see bodyParts.ts. */

import { darker, type ColorAt } from "./bodyParts";
import type { BodyShape } from "./bodyPictures";
import {
  blendShapes,
  carve,
  clamp,
  egg,
  inPosture,
  intoPosture,
  limb,
  outOfPosture,
  slab,
  together,
  type Distance,
  type Posture,
} from "./bodyShapes";
import type { Vector } from "./model";
import type { Color } from "./screen";

const SKIN: Color = [190, 176, 156];
const HOLLOW: Color = [136, 120, 110];
const SOCKET: Color = [62, 46, 46];
const EYEBALL: Color = [196, 178, 120];
const FROSTBITE: Color = [128, 84, 78];
const STRETCHED: Color = [186, 170, 152];
const SEAM: Color = [142, 112, 102];
const FUR: Color = [112, 98, 80];
const LEATHER: Color = [40, 36, 36];
const LEATHER_SEAM: Color = [24, 21, 22];
const STRING: Color = [70, 62, 54];

export const EYE = { x: 0.0195, y: 0.036, z: 0.004, radius: 0.0112 };

const onBothSides = ([x, y, z]: Vector, size: Vector): Distance => {
  const one = egg([x, y, z], size);
  return (toX, toY, toZ) => one(Math.abs(toX), toY, toZ);
};

/* ---------- the face ---------- */

const FACE = {
  skull: egg([0, -0.01, 0.022], [0.043, 0.054, 0.05]),
  long: egg([0, 0.01, -0.025], [0.0375, 0.037, 0.056]),
  cheekbones: onBothSides([0.0245, 0.031, -0.0115], [0.0125, 0.0135, 0.009]),
  /* Up in the middle, like somebody who is asking for something. */
  brows: [-1, 1].map((side) => limb([side * 0.029, 0.037, 0.0135], [side * 0.006, 0.0435, 0.0235], 0.0074)),
  nose: limb([0, 0.045, 0.011], [0, 0.0625, -0.02], 0.0048, 0.0068),
  nostrils: onBothSides([0.0052, 0.053, -0.021], [0.004, 0.0062, 0.0036]),
  jaw: egg([0, 0.024, -0.066], [0.0255, 0.018, 0.0145]),
  sockets: onBothSides([EYE.x, 0.053, 0.003], [0.0135, 0.0135, 0.0105]),
  hollows: onBothSides([0.0425, 0.03, -0.034], [0.012, 0.016, 0.018]),
  eyes: onBothSides([EYE.x, EYE.y, EYE.z], [EYE.radius, EYE.radius, EYE.radius]),
  /* Teeth, from outside. */
  teeth: egg([0, 0.027, -0.046], [0.0245, 0.019, 0.017]),
};
export const MOUTH = { z: -0.0465, wide: 0.0175, high: 0.013 };

/* strain goes from 0, when nothing moves, to 1: the jaw is as far down as the skin lets it. */
const JAW_DROPS = 0.021;

export const faceShape = (strain: number): Distance => (x, y, z) => {
  const down = strain * JAW_DROPS;
  /* Everything below the nose is pulled long. */
  const pulled = z + down * clamp((-0.028 - z) / 0.03, 0, 1);
  let distance = blendShapes(FACE.skull(x, y, z), FACE.long(x, y, pulled), 0.02);
  distance = blendShapes(distance, FACE.jaw(x, y, z + down), 0.014);
  distance = blendShapes(distance, FACE.cheekbones(x, y, z), 0.009);
  distance = blendShapes(distance, Math.min(FACE.brows[0](x, y, z), FACE.brows[1](x, y, z)), 0.009);
  distance = carve(distance, FACE.hollows(x, y, z), 0.012);
  distance = carve(distance, FACE.sockets(x, y, z), 0.005);
  distance = blendShapes(distance, FACE.teeth(x, y, pulled), 0.01);
  if (strain > 0) {
    /* It's sucked in where it would like to be open. */
    const hole = egg([0, 0.057, MOUTH.z - down * 0.5], [0.015, 0.017, 0.004 + strain * 0.0115]);
    distance = carve(distance, hole(x, y, z) + 0.004 * (1 - strain), 0.011);
  }
  distance = blendShapes(distance, Math.min(FACE.nose(x, y, z), FACE.nostrils(x, y, z)), 0.006);
  return Math.min(distance, FACE.eyes(x, y, z));
};

function colorInFace(x: number, y: number, z: number): Color {
  if (y < 0.012) return HOLLOW;
  if (FACE.eyes(x, y, z) < 0.0012) return EYEBALL;
  const toEye = Math.hypot((Math.abs(x) - EYE.x) / 0.0138, (z - EYE.z) / 0.0118);
  if (toEye < 1) return SOCKET;
  if (Math.hypot(x / 0.0125, (z + 0.02) / 0.011) < 1 && y > 0.05) return FROSTBITE;
  const isMouth = Math.abs(x) < MOUTH.wide && Math.abs(z - MOUTH.z) < MOUTH.high && y > 0.02;
  if (isMouth) return Math.abs(z - MOUTH.z) < 0.004 ? SEAM : STRETCHED;
  const isHollow = z < -0.018 && z > -0.056 && Math.abs(x) > 0.0315;
  /* Bags under the eyes. */
  if (isHollow || (toEye < 1.4 && z < EYE.z)) return HOLLOW;
  return darker(SKIN, 0.96 + Math.sin(x * 90 + z * 70) * 0.05);
}

/* ---------- the hat ---------- */

/* Two flaps that nobody has tied up for years. One of them has frozen to the side. */
const FLAPS: Distance = together(
  [
    inPosture({ at: [-0.058, -0.012, 0.002], roll: -0.05 }, slab([0, 0, 0], [0.0135, 0.027, 0.044], 0.0125)),
    inPosture({ at: [0.07, -0.014, 0.006], roll: -0.42 }, slab([0, 0, 0], [0.0135, 0.027, 0.044], 0.0125)),
    /* Down over the neck. */
    slab([0, -0.06, 0.01], [0.04, 0.0135, 0.034], 0.0125),
  ],
  0.012,
);
const FRONT_FLAP = inPosture({ at: [0, 0.05, 0.062], pitch: 0.16 }, slab([0, 0, 0], [0.05, 0.0135, 0.024], 0.0125));
const CROWN = together(
  [egg([0, -0.008, 0.062], [0.055, 0.06, 0.042]), slab([0, -0.008, 0.062], [0.048, 0.052, 0.03], 0.024)],
  0.01,
);
const STRINGS = together(
  [
    limb([-0.057, 0.008, -0.064], [-0.052, 0.014, -0.112], 0.0034),
    limb([0.069, 0, -0.058], [0.074, 0.004, -0.1], 0.0034),
  ],
  0.001,
);

/* In thick tufts, with the light on top of them and the dark in between. */
const tuftAt = (x: number, y: number, z: number): number => {
  return Math.sin(x * 150 + y * 130 + Math.sin(z * 90) * 1.6) * Math.sin(z * 140 - x * 40 + Math.sin(y * 80) * 1.4);
};

const furShape: Distance = (x, y, z) => {
  const flat = blendShapes(FLAPS(x, y, z), FRONT_FLAP(x, y, z), 0.01);
  return flat > 0.012 ? flat - 0.003 : flat - 0.0014 - tuftAt(x, y, z) * 0.0026;
};

/* ---------- into the world ---------- */

const inHead = (posture: Posture, colorAt: ColorAt): ColorAt => {
  const into = intoPosture(posture);
  return (worldX, worldY, worldZ) => {
    const { x, y, z } = into(worldX, worldY, worldZ);
    return colorAt(x, y, z);
  };
};

export function headOf(posture: Posture, strain = 0): BodyShape[] {
  const { at, size = 1 } = posture;
  const around = { middle: at, radius: 0.135 * size };
  const face: BodyShape = {
    distance: inPosture(posture, faceShape(strain)),
    color: SKIN,
    colorAt: inHead(posture, colorInFace),
    dye: null,
    shine: 0.16,
    thick: 0.08,
    around,
  };
  faces.add(face);
  return [
    face,
    {
      distance: inPosture(posture, furShape),
      color: FUR,
      colorAt: inHead(posture, (x, y, z) => darker(FUR, 0.96 + tuftAt(x, y, z) * 0.2)),
      dye: null,
      shine: 0.02,
      isDusty: true,
      thick: 0.04,
      around,
    },
    {
      distance: inPosture(posture, CROWN),
      color: LEATHER,
      colorAt: inHead(posture, (x) => (Math.abs(Math.abs(x) - 0.024) < 0.0028 ? LEATHER_SEAM : LEATHER)),
      dye: null,
      shine: 0.16,
      isDusty: true,
      thick: 0.09,
      around,
    },
    {
      distance: inPosture(posture, STRINGS),
      color: STRING,
      dye: null,
      shine: 0.02,
      thick: 0.012,
      around,
    },
  ];
}

/* For the close-up, which has more to show there. */
const faces = new WeakSet<BodyShape>();
export const isFace = (shape: BodyShape): boolean => faces.has(shape);

/* In front of the eyeballs, where the light comes from. */
export function eyesIn(posture: Posture): Vector[] {
  return [-1, 1].map((side) => outOfPosture(posture, [side * EYE.x, EYE.y + 0.006, EYE.z]));
}
