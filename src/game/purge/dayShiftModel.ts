/* What one of the Day Shift looks like at this moment: which position it's in, what it's wearing, and its lamp. */

import { balanced, bodyModel, type Balance } from "./bodyPictureView";
import { bulbIn, dayShiftAlbum, numberOfDayShiftPose } from "./dayShiftBody";
import type { DayShiftPoseId } from "./dayShiftPoses";
import { ball, type Model, type Part, type Vector } from "./model";
import type { Color } from "./screen";

export const DAY_SHIFT_SIZE = 0.83;

const SHIRTS: Color[] = [
  [198, 194, 180],
  [142, 158, 176],
  [176, 158, 130],
  [116, 126, 108],
];
const TIES: Color[] = [
  [134, 36, 34],
  [44, 62, 96],
  [76, 74, 76],
  [150, 110, 42],
];
const SHADES: Color[] = [
  [44, 92, 66],
  [36, 36, 40],
  [132, 42, 36],
  [174, 164, 134],
];
const TROUSERS: Color = [58, 60, 70];
const STAIN: Color = [112, 84, 56];
const RUST: Color = [106, 66, 42];
const BULB: Color = [255, 236, 196];
const ENAMEL: Color = [206, 196, 164];
const LIT_ENAMEL: Color = [255, 190, 104];

export interface DayShiftLook {
  pose: DayShiftPoseId;
  /* Which clothes it's wearing. */
  look: number;
  /* 0 on its last ordinary afternoon, 1 now. */
  wear: number;
  /* How bright its lamp is. */
  lamp: number;
  balance: Balance;
}

const mix = (first: Color, second: Color, share: number): Color => {
  return [0, 1, 2].map((part) => first[part] + (second[part] - first[part]) * share) as unknown as Color;
};

/* The bulb. */
function bulbOf({ pose, lamp, balance }: DayShiftLook, isMirrored: boolean): Part[] {
  if (lamp < 0.02) return [];
  const size = DAY_SHIFT_SIZE;
  const [x, y, z] = balanced(bulbIn(pose), balance);
  const place: Vector = [(isMirrored ? -x : x) * size, y * size, z * size];
  return [ball(place, 0.037 * size, BULB, { glow: lamp })];
}

export function dayShiftModel(dayShift: DayShiftLook): Model {
  const { pose, look, wear, lamp, balance } = dayShift;
  const shirt = SHIRTS[look % SHIRTS.length];
  const shade = SHADES[(look >> 2) % SHADES.length];
  const isMirrored = look % 2 === 1;
  const body = bodyModel({
    album: dayShiftAlbum,
    pose: numberOfDayShiftPose(pose),
    glows: { lining: Math.min(1, lamp * 0.8) },
    size: DAY_SHIFT_SIZE,
    isMirrored,
    balance,
    dyes: {
      jacket: mix(shirt, [150, 138, 116], wear * 0.12),
      trousers: TROUSERS,
      hair: TIES[(look >> 1) % TIES.length],
      shade,
      lining: mix(ENAMEL, LIT_ENAMEL, Math.min(1, lamp * 2)),
      /* On that last afternoon there was nothing on it yet. */
      stain: mix(shirt, STAIN, wear * 0.62),
      rust: mix(shade, RUST, wear),
    },
  });
  return { ...body, parts: bulbOf(dayShift, isMirrored) };
}
