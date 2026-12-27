/* What the Lunch Break looks like: somebody from the canteen who never stopped eating. The coat doesn't close
   any more. Where the belly was there is the bin of the shredder, and through its window everybody can see the
   last meal. */

import { BodyAlbum } from "./bodyAlbum";
import { across, ballAround, between, crumpled, darker, minus, plus, type ColorAt } from "./bodyParts";
import { UNDYED } from "./bodyPictureView";
import { pictureSize, type BodyShape } from "./bodyPictures";
import {
  blendShapes,
  egg,
  inPosture,
  intoPosture,
  limb,
  slab,
  together,
  type Distance,
  type Posture,
} from "./bodyShapes";
import { longHand, type HandLook } from "./longHands";
import { cheeksShape, clothColor, clothShape, shredderOf } from "./lunchHead";
import {
  cookBonesOf,
  LUNCH_HEAD_SIZE,
  LUNCH_POSES,
  lunchStance,
  type CookBones,
  type CookLimb,
  type CookStance,
  type LunchPoseId,
} from "./lunchPoses";
import type { Color } from "./screen";

const GREY: Color = [UNDYED, UNDYED, UNDYED];
const COAT: Color = [164, 158, 140];
const GREASE: Color = [112, 88, 56];
const BLOOD: Color = [84, 40, 32];
const BUTTON: Color = [92, 86, 74];
const SKIN: Color = [168, 148, 130];
const SORE: Color = [142, 82, 74];
const VEIN: Color = [118, 104, 120];
const NAIL: Color = [72, 52, 42];
const TROUSERS: Color = [58, 56, 58];
const RUBBER: Color = [34, 32, 34];
const MUD: Color = [84, 72, 56];
const FRAME: Color = [66, 68, 74];

/* ---------- the window ---------- */

/* Half of it, in tiles. */
const WINDOW = { wide: 0.098, high: 0.108, frame: 0.02 };

/* From the middle of the window: to the side, and up. */
function onWindow({ belly, up, out }: CookBones, x: number, y: number, z: number) {
  const offset = minus([x, y, z], belly);
  return {
    side: offset[0],
    high: offset[1] * up[1] + offset[2] * up[2],
    ahead: offset[1] * out[1] + offset[2] * out[2],
  };
}

const chance = (first: number, second: number): number => {
  return Math.abs(Math.sin(first * 12.9898 + second * 78.233) * 43758.5453) % 1;
};

/* Strips of paper, pressed against it from the inside. How bright every spot is. */
function mealAt(side: number, high: number): number {
  const bend = Math.sin(high * 46 + Math.floor(side * 90) * 1.7) * 0.006;
  const strip = Math.floor((side + bend + high * 0.24) * 118);
  const piece = Math.floor(high * 22 + chance(strip, 3) * 9);
  const isPaper = chance(strip, piece) > 0.34;
  const fallsOff = Math.max(0.2, 1 - Math.max(0, high + 0.02) * 6);
  return (isPaper ? 0.42 + chance(strip, piece + 50) * 0.56 : 0.1) * fallsOff;
}

function windowOf(bones: CookBones): BodyShape {
  const { belly, out } = bones;
  const middle = plus(belly, out, 0.158);
  const { wide, high, frame } = WINDOW;
  const posture: Posture = { at: middle, pitch: Math.atan2(out[2], out[1]) };
  const glass = slab([0, -0.03, 0], [wide, 0.036, high], 0.026);
  const outer = slab([0, -0.026, 0], [wide + frame, 0.04, high + frame], 0.03);
  const inner = slab([0, 0, 0], [wide - 0.003, 0.2, high - 0.003], 0.024);
  /* Bars, so that nobody puts a hand in. */
  const bars = together(
    [-0.056, 0, 0.056].map((height) => limb([-wide, 0.008, height], [wide, 0.008, height], 0.0052)),
    0.001,
  );
  const frameShape: Distance = (x, y, z) => Math.min(Math.max(outer(x, y, z), -inner(x, y, z)), bars(x, y, z));
  const into = intoPosture(posture);
  const isFrame = (x: number, y: number, z: number): boolean => {
    const place = into(x, y, z);
    return frameShape(place.x, place.y, place.z) < glass(place.x, place.y, place.z);
  };
  return {
    distance: inPosture(posture, (x, y, z) => Math.min(frameShape(x, y, z), glass(x, y, z))),
    color: FRAME,
    colorAt: (x, y, z) => {
      if (isFrame(x, y, z)) return Math.sin(x * 210 + z * 150) > 0.8 ? darker(FRAME, 1.6) : FRAME;
      const { side, high: up } = onWindow(bones, x, y, z);
      return darker(GREY, mealAt(side, up));
    },
    dye: null,
    dyeAt: (x, y, z) => (isFrame(x, y, z) ? null : "hair"),
    shine: 0.5,
    thick: 0.06,
    around: { middle, radius: 0.19 },
  };
}

/* ---------- skin ---------- */

const skinColor: ColorAt = (x, y, z) => {
  const vein = Math.abs(Math.sin(x * 44 + Math.sin(z * 31 + y * 22) * 1.8) + Math.sin(z * 27 - x * 15 + y * 29) * 0.6);
  if (vein < 0.07) return VEIN;
  const patch = Math.sin(x * 39 + Math.sin(z * 26) * 2) * Math.sin(z * 43 + y * 37);
  return patch > 0.62 ? SORE : darker(SKIN, 0.9 + patch * 0.12);
};

/* What the coat can't hold any more. It has grown around the frame. */
function bellyOf({ belly, back, hips, out, up }: CookBones): BodyShape {
  const fat = together(
    [
      egg(plus(belly, up, -0.02), [0.196, 0.15, 0.176]),
      limb(across(hips, -0.05), across(hips, 0.05), 0.1),
      egg(plus(belly, up, 0.12), [0.15, 0.11, 0.1]),
      limb(back, plus(belly, up, 0.1), 0.12),
    ],
    0.05,
  );
  const middle = plus(belly, out, 0.15);
  /* Swollen where the metal cuts in. */
  const rim = (x: number, y: number, z: number): number => {
    const side = Math.max(0, Math.abs(x) - WINDOW.wide);
    const high = Math.max(0, Math.abs((y - middle[1]) * up[1] + (z - middle[2]) * up[2]) - WINDOW.high);
    return Math.hypot(side, high);
  };
  return {
    distance: (x, y, z) => {
      const distance = fat(x, y, z);
      if (distance > 0.03) return distance;
      return distance - Math.max(
        0,
        1 - Math.abs(rim(x, y, z) - 0.03) * 34,
      ) * 0.014 + Math.sin(x * 90 + z * 70) * 0.0008;
    },
    color: SKIN,
    colorAt: (x, y, z) => (rim(x, y, z) < 0.045 ? SORE : skinColor(x, y, z)),
    dye: null,
    shine: 0.26,
    thick: 0.12,
    around: ballAround([belly, back, hips], 0.2),
  };
}

function forearmOf({ joint, end }: CookLimb): BodyShape {
  const shape = together(
    [
      limb(between(joint, end, -0.05), between(joint, end, 0.4), 0.04, 0.038),
      limb(between(joint, end, 0.4), end, 0.038, 0.023),
      egg(end, [0.027, 0.027, 0.029]),
    ],
    0.014,
  );
  return {
    distance: shape,
    color: SKIN,
    colorAt: skinColor,
    dye: null,
    shine: 0.22,
    thick: 0.05,
    around: ballAround([joint, end], 0.06),
  };
}

const HANDS: HandLook = { skinColor, nail: NAIL, size: 1.24, long: 0.82 };

/* ---------- the coat ---------- */

function coatOf(bones: CookBones): BodyShape {
  const { hips, belly, back, hump, neck, arms, up, out } = bones;
  const sleeves = arms.flatMap(({ start, joint, end }) => [
    egg(start, [0.078, 0.076, 0.074]),
    limb(start, joint, 0.064, 0.05),
    limb(joint, between(joint, end, 0.12), 0.052, 0.05),
  ]);
  const body = together(
    [
      limb(across(back, -0.09), across(back, 0.09), 0.126),
      limb(across(hump, -0.1), across(hump, 0.1), 0.108),
      egg(plus(hump, up, 0.012), [0.17, 0.128, 0.11]),
      limb(hump, neck, 0.096, 0.07),
      /* On both sides of the belly it hangs open. */
      limb(across(plus(belly, up, 0.14), -0.14), across(plus(belly, up, -0.06), -0.192), 0.062, 0.05),
      limb(across(plus(belly, up, 0.14), 0.14), across(plus(belly, up, -0.06), 0.192), 0.062, 0.05),
      limb(across(plus(hips, up, 0.03), -0.13), across(plus(hips, up, -0.13), -0.17), 0.06, 0.042),
      limb(across(plus(hips, up, 0.03), 0.13), across(plus(hips, up, -0.11), 0.176), 0.06, 0.042),
      limb(
        across(plus(plus(hips, out, -0.06), up, 0.02), -0.09),
        across(plus(plus(hips, out, -0.09), up, -0.16), -0.08),
        0.08,
        0.05,
      ),
      limb(
        across(plus(plus(hips, out, -0.06), up, 0.02), 0.09),
        across(plus(plus(hips, out, -0.09), up, -0.14), 0.09),
        0.08,
        0.05,
      ),
      ...sleeves,
    ],
    0.034,
  );
  const cloth = crumpled(body, 0.0092, 71);
  const { colorAt } = coatPaint(bones);
  return {
    distance: (x, y, z) => {
      const distance = cloth(x, y, z);
      if (distance > 0.04) return distance;
      const { side, high, ahead } = onWindow(bones, x, y, z);
      /* The opening in front, wide enough for that belly. */
      const half = 0.142 - Math.abs(high + 0.01) * 0.36 + Math.sin(high * 60) * 0.004;
      const opening = ahead > 0.01 ? Math.abs(side) - half : 1;
      return Math.max(distance, -opening * 0.8);
    },
    color: COAT,
    colorAt,
    dye: null,
    shine: 0.03,
    thick: 0.14,
    around: ballAround([hips, back, hump, neck, ...arms.flatMap(({ start, joint }) => [start, joint])], 0.17),
  };
}

function coatPaint(bones: CookBones): { colorAt: ColorAt } {
  const { neck, up } = bones;
  return {
    colorAt: (x, y, z) => {
      const { side, high, ahead } = onWindow(bones, x, y, z);
      const down = -((y - neck[1]) * up[1] + (z - neck[2]) * up[2]);
      const wobble = Math.sin(x * 43 + Math.sin(z * 37) * 1.9) * 0.5 + Math.sin(z * 71 + y * 46) * 0.36;
      /* It eats without a napkin. */
      const isRun = ahead > -0.04 && down < 0.34 && Math.abs(side) < 0.19 && wobble > 0.1 + down * 1.1;
      if (isRun) return darker(BLOOD, 0.9 + wobble * 0.3);
      const isInRow = Math.abs(((high * 13) % 1) - 0.5) < 0.12;
      const isButton = ahead > 0 && isInRow && Math.abs(Math.abs(side) - 0.165) < 0.0085;
      if (isButton) return BUTTON;
      /* Grease, more of it further down, without an edge. */
      const greasy = Math.max(0, Math.min(1, 0.16 + wobble * 0.5 + down * 0.9));
      const weave = 0.92 + Math.sin(x * 480 + y * 200) * Math.sin(z * 560) * 0.06;
      return [0, 1, 2].map((part) => (COAT[part] + (GREASE[part] - COAT[part]) * greasy) * weave) as unknown as Color;
    },
  };
}

/* ---------- below that ---------- */

function trousersOf({ hips, legs }: CookBones): BodyShape {
  const parts = legs.flatMap(({ start, joint, end }) => [
    limb(start, joint, 0.082, 0.066),
    limb(joint, between(joint, end, 0.7), 0.066, 0.058),
  ]);
  return {
    distance: crumpled(together([limb(across(hips, -0.05), across(hips, 0.05), 0.09), ...parts], 0.02), 0.0074, 19),
    color: TROUSERS,
    colorAt: (x, y, z) => darker(TROUSERS, 0.9 + Math.sin((x - y) * 380) * 0.07 + Math.sin(z * 31 + x * 44) * 0.12),
    dye: null,
    shine: 0.03,
    isDusty: true,
    thick: 0.1,
    around: ballAround([hips, ...legs.flatMap(({ joint, end }) => [joint, end])], 0.1),
  };
}

/* The kind that is made for wet floors. */
function bootsOf({ legs, toes }: CookBones): BodyShape[] {
  return legs.map(({ joint, end }, leg): BodyShape => {
    const shaft = between(joint, end, 0.5);
    const shape = together(
      [
        limb(shaft, end, 0.064, 0.052),
        limb(end, toes[leg], 0.05, 0.042),
        limb(shaft, between(shaft, end, 0.06), 0.071),
      ],
      0.012,
    );
    return {
      distance: shape,
      color: RUBBER,
      colorAt: (x, y, z) => (z < 0.05 + Math.sin(x * 90 + y * 70) * 0.016 ? MUD : RUBBER),
      dye: null,
      shine: 0.4,
      thick: 0.08,
      around: ballAround([shaft, end, toes[leg]], 0.09),
    };
  });
}

/* ---------- the head ---------- */

function headShapes({ head, open, neck, hump }: CookBones): BodyShape[] {
  const posture: Posture = { ...head, size: LUNCH_HEAD_SIZE };
  const into = intoPosture(posture);
  const { shape, colorAt, dyeAt } = shredderOf(open, GREY);
  const around = { middle: head.at, radius: 0.3 };
  const cheeks = inPosture(posture, cheeksShape(open));
  const throat = together(
    [limb(hump, neck, 0.086, 0.076), limb(neck, plus(head.at, [0, -0.07, 0]), 0.078, 0.09)],
    0.03,
  );
  return [
    {
      distance: inPosture(posture, clothShape),
      color: COAT,
      colorAt: clothColor(into),
      dye: null,
      shine: 0.12,
      thick: 0.12,
      around,
    },
    {
      distance: (x, y, z) => blendShapes(cheeks(x, y, z), throat(x, y, z), 0.03),
      color: SKIN,
      colorAt: (x, y, z) => {
        /* Raw at the front, where it's pulled every time it opens. */
        const place = into(x, y, z);
        return place.y > 0.01 && Math.abs(place.x) > 0.07 ? SORE : skinColor(x, y, z);
      },
      dye: null,
      shine: 0.3,
      thick: 0.08,
      around: ballAround([head.at, neck], 0.24),
    },
    {
      distance: inPosture(posture, shape),
      color: GREY,
      colorAt: (x, y, z) => {
        const place = into(x, y, z);
        return colorAt(place.x, place.y, place.z);
      },
      dye: null,
      dyeAt: (x, y, z) => {
        const place = into(x, y, z);
        return dyeAt(place.x, place.y, place.z);
      },
      shine: 0.4,
      thick: 0.05,
      around,
    },
  ];
}

/* ---------- all of it ---------- */

export function shapesOfLunch(stance: CookStance): BodyShape[] {
  const bones = cookBonesOf(stance);
  const { reach } = stance;
  const hand = { wrist: 0.1 + reach * 0.3, spread: 0.4 + reach * 0.6, curl: 0.5 - reach * 0.14 };
  return [
    coatOf(bones),
    bellyOf(bones),
    windowOf(bones),
    trousersOf(bones),
    ...bootsOf(bones),
    ...bones.arms.map(forearmOf),
    ...bones.arms.map((arm, index) => longHand({ ...arm, ...hand, side: index === 0 ? -1 : 1 }, HANDS)),
    ...headShapes(bones),
  ];
}

export const numberOfLunchPose = (id: LunchPoseId): number => LUNCH_POSES.indexOf(id);

export const lunchAlbum = new BodyAlbum(
  LUNCH_POSES.length,
  (pose) => shapesOfLunch(lunchStance(LUNCH_POSES[pose])),
  pictureSize(0.72, 1.12, true),
);
