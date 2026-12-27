/* What the Night Shift looks like: a watchman who is still doing his rounds. There are two albums, because most
   places only need one of them: on duty, and off duty with the mug. */

import { BodyAlbum } from "./bodyAlbum";
import { ballAround, darker, plus, type ColorAt } from "./bodyParts";
import { pictureSize, type BodyShape } from "./bodyPictures";
import { inPosture, intoPosture, limb, outOfPosture, together, type Posture } from "./bodyShapes";
import { longHand, type HandLook } from "./longHands";
import type { Vector } from "./model";
import { bootsOf, scarfOf, trousersOf, vestOf, wristOf } from "./nightShiftClothes";
import { eyesIn, headOf } from "./nightShiftHead";
import { jacketOf } from "./nightShiftJacket";
import { mugInHands, thingsOnBelt } from "./nightShiftMug";
import {
  nightBonesOf,
  nightStance,
  OFF_DUTY_POSES,
  ON_DUTY_POSES,
  type NightBones,
  type NightStance,
  type OffDutyPoseId,
  type OnDutyPoseId,
} from "./nightShiftPoses";
import type { Color } from "./screen";

const SKIN: Color = [152, 132, 116];
const VEIN: Color = [122, 112, 114];
const KNUCKLE: Color = [142, 108, 96];
const NAIL: Color = [84, 70, 60];
/* Compared to somebody who is one tile tall. */
const HEAD_SIZE = 1.24;

const skinColor: ColorAt = (x, y, z) => {
  const vein = Math.sin(x * 62 + Math.sin(z * 41 + y * 26) * 1.6) + Math.sin(z * 34 - x * 22 + y * 31) * 0.6;
  if (Math.abs(vein) < 0.08) return VEIN;
  const patch = Math.sin(x * 51 + Math.sin(z * 33) * 2) * Math.sin(z * 58 + y * 47);
  return patch > 0.7 ? KNUCKLE : darker(SKIN, 0.94 + patch * 0.1);
};

export function headPosture({ head }: NightBones, { nod, turn, tilt }: NightStance): Posture {
  return { at: head, pitch: -nod, yaw: -turn, roll: tilt, size: HEAD_SIZE };
}

function neckOf({ top, head }: NightBones): BodyShape {
  const low = plus(top.at, top.up, -0.02);
  return {
    distance: together([limb(low, plus(head, [0, -0.016, -0.03]), 0.04, 0.033)], 0.01),
    color: SKIN,
    colorAt: skinColor,
    dye: null,
    shine: 0.12,
    thick: 0.06,
    around: ballAround([low, head], 0.05),
  };
}

const HANDS: HandLook = { skinColor, nail: NAIL, size: 1.42, long: 0.76 };

function handsOf(bones: NightBones, { spread, curl, isHolding }: NightStance): BodyShape[] {
  return bones.arms.map((arm, index) => {
    const side = index === 0 ? -1 : 1;
    if (isHolding) return handOnShoulder(arm.end, side, spread, curl);
    return longHand({ ...arm, side, spread, curl, wrist: 0.12 + spread * 0.3 }, HANDS);
  });
}

/* The palm looks at whoever it holds, and the thumb is up. Made flat first, and then turned. */
function handOnShoulder(wrist: Vector, side: 1 | -1, spread: number, curl: number): BodyShape {
  const flat = longHand({ joint: [0, -0.2, 0], end: [0, 0, 0], side, spread, curl, wrist: 0 }, HANDS);
  const posture: Posture = { at: wrist, roll: -side * 0.95, pitch: 0.12, yaw: side * 0.22 };
  const into = intoPosture(posture);
  return {
    ...flat,
    distance: inPosture(posture, flat.distance),
    colorAt: (worldX, worldY, worldZ) => {
      const { x, y, z } = into(worldX, worldY, worldZ);
      return flat.colorAt!(x, y, z);
    },
    around: { ...flat.around, middle: outOfPosture(posture, flat.around.middle) },
  };
}

export function shapesOfNightShift(stance: NightStance): BodyShape[] {
  const bones = nightBonesOf(stance);
  const own = stance.hasMug
    ? mugInHands(bones, skinColor)
    : [...handsOf(bones, stance), ...thingsOnBelt(bones)];
  return [
    vestOf(bones),
    jacketOf(bones),
    scarfOf(bones),
    trousersOf(bones),
    ...bootsOf(bones),
    ...bones.arms.map(wristOf),
    neckOf(bones),
    ...headOf(headPosture(bones, stance), stance.strain),
    ...own,
  ];
}

/* ---------- the albums ---------- */

export const numberOnDuty = (id: OnDutyPoseId): number => ON_DUTY_POSES.indexOf(id);
export const numberOffDuty = (id: OffDutyPoseId): number => OFF_DUTY_POSES.indexOf(id);

const eyes = new Map<OnDutyPoseId | OffDutyPoseId, Vector[]>();

/* Where its eyes are. */
export function nightEyes(id: OnDutyPoseId | OffDutyPoseId): Vector[] {
  let found = eyes.get(id);
  if (!found) {
    const stance = nightStance(id);
    found = eyesIn(headPosture(nightBonesOf(stance), stance));
    eyes.set(id, found);
  }
  return found;
}

export const nightShiftAlbum = new BodyAlbum(
  ON_DUTY_POSES.length,
  (pose) => shapesOfNightShift(nightStance(ON_DUTY_POSES[pose])),
  pictureSize(0.72, 1.16, true),
);

export const offDutyAlbum = new BodyAlbum(
  OFF_DUTY_POSES.length,
  (pose) => shapesOfNightShift(nightStance(OFF_DUTY_POSES[pose])),
  pictureSize(0.48, 1.16, true),
);
