/* The mug of the Night Shift, enamel, with a chip. Off duty it's in both hands. On duty it hangs on the belt, next to
   the keys. */

import { across, ballAround, darker, plus, type ColorAt } from "./bodyParts";
import type { BodyShape } from "./bodyPictures";
import { egg, inPosture, intoPosture, limb, together, type Distance, type Posture } from "./bodyShapes";
import type { Vector } from "./model";
import type { NightBones } from "./nightShiftPoses";
import type { Color } from "./screen";

const ENAMEL: Color = [226, 226, 214];
const RIM: Color = [36, 60, 122];
const IRON: Color = [48, 42, 40];
const TEA: Color = [70, 38, 22];
const STAIN: Color = [150, 118, 82];
const STEEL: Color = [150, 152, 154];
const NAIL: Color = [92, 76, 66];

/* From the middle of its floor. */
export const MUG = { radius: 0.042, high: 0.104, wall: 0.0055, tea: 0.09 };

const mugShape: Distance = (x, y, z) => {
  const around = Math.hypot(x, y);
  const outside = Math.max(around - MUG.radius, -z, z - MUG.high);
  const inside = Math.max(around - MUG.radius + MUG.wall, MUG.tea - z);
  const rim = Math.hypot(around - MUG.radius + 0.002, z - MUG.high) - 0.0046;
  /* A ring that stands on its edge, on the side that nobody holds. */
  const handle = Math.hypot(Math.hypot(y - MUG.radius - 0.004, z - 0.058) - 0.0235, x) - 0.006;
  return Math.min(Math.max(outside, -inside), rim, handle);
};

const mugColor: ColorAt = (x, y, z) => {
  const isInside = Math.hypot(x, y) < MUG.radius - MUG.wall + 0.0015;
  if (isInside && z > MUG.tea - 0.004) return z < MUG.tea + 0.003 ? TEA : STAIN;
  if (z > MUG.high - 0.009) return RIM;
  const chip = Math.sin(x * 118 + 1) * Math.sin(z * 131 + y * 77);
  if (chip > 0.86) return IRON;
  const isDrip = Math.abs(x + 0.012) < 0.004 && z > 0.03;
  return isDrip ? STAIN : darker(ENAMEL, 0.94 + Math.sin(z * 60) * 0.04);
};

function mugAt(posture: Posture): BodyShape {
  const into = intoPosture(posture);
  return {
    distance: inPosture(posture, mugShape),
    color: ENAMEL,
    colorAt: (worldX, worldY, worldZ) => {
      const { x, y, z } = into(worldX, worldY, worldZ);
      return mugColor(x, y, z);
    },
    dye: null,
    shine: 0.5,
    thick: 0.05,
    around: { middle: plus(posture.at, [0, 0, 0.05]), radius: 0.1 },
  };
}

/* ---------- in both hands ---------- */

/* Where the mug is when the wrists are there. */
export function heldMug({ arms }: NightBones): Vector {
  const [left, right] = arms;
  return [(left.end[0] + right.end[0]) / 2, (left.end[1] + right.end[1]) / 2 + 0.05, left.end[2] - 0.012];
}

/* Fingers all the way around it, the ones of one hand between the ones of the other. */
function handAroundMug(mug: Vector, wrist: Vector, side: 1 | -1, skinColor: ColorAt): BodyShape {
  const onMug = (angle: number, height: number, away: number): Vector => {
    return plus(mug, [side * Math.cos(angle) * away, Math.sin(angle) * away, height]);
  };
  const palm = onMug(-0.34, 0.03, MUG.radius + 0.012);
  const pieces: Distance[] = [
    limb(wrist, palm, 0.0175, 0.022),
    limb(plus(palm, [0, 0, -0.016]), plus(palm, [0, 0, 0.02]), 0.0145),
  ];
  const tips: Vector[] = [];
  for (let finger = 0; finger < 4; finger++) {
    const height = 0.004 + finger * 0.0162 + (side === 1 ? 0.006 : 0);
    const reach = 1.34 - Math.abs(finger - 1.6) * 0.14;
    const joints = [0, 0.4, 0.72, 1].map((share) => {
      return onMug(-0.2 + share * reach, height, MUG.radius + 0.0095 + Math.sin(share * Math.PI) * 0.004);
    });
    for (let bone = 1; bone < joints.length; bone++) {
      const radius = 0.0092 - bone * 0.0009;
      pieces.push(limb(joints[bone - 1], joints[bone], radius, radius - 0.0006));
      if (bone > 1) pieces.push(egg(joints[bone - 1], [0.0094, 0.0094, 0.0094]));
    }
    tips.push(joints[3]);
  }
  /* The thumb points up along the side. */
  const thumb = onMug(0.36, 0.092, MUG.radius + 0.008);
  pieces.push(limb(plus(palm, [0, 0, 0.014]), onMug(0.05, 0.066, MUG.radius + 0.011), 0.0115, 0.0096));
  pieces.push(limb(onMug(0.05, 0.066, MUG.radius + 0.011), thumb, 0.0096, 0.008));
  tips.push(thumb);
  return {
    distance: together(pieces, 0.0042),
    color: NAIL,
    colorAt: (x, y, z) => {
      const toTip = Math.min(...tips.map((tip) => Math.hypot(x - tip[0], y - tip[1], z - tip[2])));
      return toTip < 0.0105 ? NAIL : darker(skinColor(x, y, z), 0.74 + Math.min(0.26, toTip * 4));
    },
    dye: null,
    shine: 0.16,
    thick: 0.026,
    around: ballAround([wrist, palm, ...tips], 0.03),
  };
}

export function mugInHands(bones: NightBones, skinColor: ColorAt): BodyShape[] {
  const mug = heldMug(bones);
  const [left, right] = bones.arms;
  return [
    mugAt({ at: mug, pitch: 0.06 }),
    handAroundMug(mug, left.end, -1, skinColor),
    handAroundMug(mug, right.end, 1, skinColor),
  ];
}

/* ---------- on the belt ---------- */

export function thingsOnBelt({ waist }: NightBones): BodyShape[] {
  const hook = plus(across(waist.at, -0.112), [0, 0.03, -0.035]);
  const ring = plus(across(waist.at, 0.108), [0, 0.046, -0.04]);
  const keys = [-0.014, 0, 0.013].map((aside, key): Distance => {
    const top = plus(ring, [aside * 0.4, aside, -0.014]);
    return limb(top, plus(top, [aside * 0.7, aside, -0.052 - key * 0.008]), 0.0068, 0.0048);
  });
  const loop: Distance = (x, y, z) => {
    return Math.hypot(Math.hypot(y - ring[1], z - ring[2]) - 0.017, x - ring[0]) - 0.0042;
  };
  return [
    /* By its handle, so it hangs with the opening to the side. */
    mugAt({ at: plus(hook, [-0.016, 0.012, -0.09]), roll: -0.16, pitch: -0.3, size: 0.88 }),
    {
      distance: together([loop, ...keys], 0.003),
      color: STEEL,
      colorAt: (x, y, z) => (Math.sin(x * 210 + z * 170 + y * 90) > 0.5 ? darker(STEEL, 0.6) : STEEL),
      dye: null,
      shine: 0.7,
      thick: 0.014,
      around: { middle: plus(ring, [0, 0, -0.03]), radius: 0.07 },
    },
  ];
}
