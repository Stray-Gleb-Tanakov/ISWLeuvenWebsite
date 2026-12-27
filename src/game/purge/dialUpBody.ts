/* What Dial-Up looks like. It was as tall as anybody once. Then somebody pulled, and its clothes were pulled
   along. */

import { BodyAlbum } from "./bodyAlbum";
import { across, ballAround, between, darker, minus, normalize, plus, type ColorAt } from "./bodyParts";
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
import { pulloverOf, trousersOf } from "./dialUpClothes";
import { hoodShape, modemLooks, modemShape } from "./dialUpHead";
import {
  DIAL_UP_POSES,
  dialUpStance,
  longBonesOf,
  type DialUpPoseId,
  type LongArm,
  type LongBones,
  type LongLimb,
} from "./dialUpPoses";
import type { Vector } from "./model";
import type { Color } from "./screen";

const GREY: Color = [UNDYED, UNDYED, UNDYED];
const SKIN: Color = [164, 152, 134];
const PULLED: Color = [124, 98, 94];
const VEIN: Color = [106, 104, 118];
const NAIL: Color = [84, 72, 58];
const CABLE: Color = [178, 170, 146];
const PLUG: Color = [150, 156, 160];

/* ---------- skin ---------- */

/* Where it was pulled the most, it has long marks. */
const skinColor: ColorAt = (x, y, z) => {
  const vein = Math.abs(Math.sin(x * 52 + Math.sin(z * 29 + y * 20) * 1.9) + Math.sin(z * 23 - x * 17 + y * 31) * 0.6);
  if (vein < 0.07) return VEIN;
  const mark = Math.sin(x * 240 + y * 190 + Math.sin(z * 17) * 2.4) * Math.sin(z * 21 + x * 13);
  return mark > 0.6 ? PULLED : darker(SKIN, 0.92 + mark * 0.1);
};

const skinShape = (distance: Distance, points: Vector[], margin: number, thick: number): BodyShape => ({
  distance,
  color: SKIN,
  colorAt: skinColor,
  dye: null,
  shine: 0.2,
  thick,
  around: ballAround(points, margin),
});

/* Every rib and every bone of the back can be counted. */
function trunkOf(bones: LongBones): BodyShape {
  const { hips, belly, chest, neck, bend, head, up, out } = bones;
  const skull = plus(head.at, [0, -0.03, -0.05]);
  const soft = together(
    [
      limb(across(hips, -0.04), across(hips, 0.04), 0.05),
      limb(hips, belly, 0.05, 0.038),
      limb(belly, plus(chest, out, 0.006), 0.038, 0.066),
      limb(across(chest, -0.036), across(chest, 0.036), 0.062),
      limb(plus(neck, up, -0.03), bend, 0.034, 0.02),
      limb(bend, skull, 0.02, 0.028),
    ],
    0.034,
  );
  /* Cords in its neck that have to carry a modem. */
  const cords = together(
    [-1, 1].map((side) => {
      const low = plus(plus(neck, out, 0.03), [side * 0.024, 0, 0]);
      return limb(low, plus(skull, [side * 0.024, 0.024, 0]), 0.0062, 0.0055);
    }),
    0.003,
  );
  const bumps: Distance[] = [];
  for (let bone = 0; bone < 11; bone++) {
    const share = bone / 10;
    const spine = share < 0.4 ? between(hips, belly, share / 0.4) : between(belly, neck, (share - 0.4) / 0.6);
    bumps.push(egg(plus(spine, out, -0.04 - Math.max(0, share - 0.4) * 0.036), [0.0085, 0.0085, 0.0105]));
  }
  const spine = together(bumps, 0.006);
  const ribbed: Distance = (x, y, z) => {
    const distance = soft(x, y, z);
    if (distance > 0.03) return distance;
    const from = minus([x, y, z], belly);
    const height = from[1] * up[1] + from[2] * up[2];
    const ahead = from[1] * out[1] + from[2] * out[2];
    const isRib = height > 0.035 && height < 0.24 && Math.abs(x) > 0.012;
    const rib = isRib ? Math.sin((height + Math.abs(x) * 0.5 - ahead * 0.35) * 245) * 0.0042 : 0;
    return distance - rib;
  };
  return skinShape(
    (x, y, z) => blendShapes(blendShapes(ribbed(x, y, z), spine(x, y, z), 0.012), cords(x, y, z), 0.008),
    [hips, belly, chest, neck, bend, skull],
    0.09,
    0.09,
  );
}

function bareLimb({ start, joint, end }: LongLimb, radii: number[], knob: number): BodyShape {
  const [first, middle, last] = radii;
  const calf = between(joint, end, 0.3);
  const shape = together(
    [
      limb(between(start, joint, 0.2), between(start, joint, 0.72), first, middle * 0.86),
      limb(between(start, joint, 0.72), joint, middle * 0.86, middle),
      egg(joint, [knob, knob, knob * 1.12]),
      limb(joint, calf, middle * 0.92, middle * 0.98),
      limb(calf, end, middle * 0.98, last),
      egg(end, [last * 1.24, last * 1.24, last * 1.3]),
    ],
    0.012,
  );
  return skinShape(shape, [start, joint, end], 0.05, 0.036);
}

/* Four fingers with one joint too many, and a thumb that is as long as they are. */
function handOf({ joint, end, wrist }: LongArm, side: 1 | -1, spread: number, curl: number): BodyShape {
  const arm = normalize(minus(end, joint));
  const [sin, cos] = [Math.sin(wrist), Math.cos(wrist)];
  const way: Vector = [arm[0], arm[1] * cos - arm[2] * sin, arm[2] * cos + arm[1] * sin];
  /* Fingers bend towards what's in front of it. */
  const bends: Vector = [0, -way[2], way[1]];
  const palm = plus(end, way, 0.062);
  const pieces: Distance[] = [limb(end, palm, 0.0165, 0.0255), limb(across(palm, -0.014), across(palm, 0.014), 0.017)];
  const tips: Vector[] = [];
  const finger = (root: Vector, sideways: number, length: number, turn: number) => {
    let from = root;
    let angle = turn;
    [0.4, 0.34, 0.3].forEach((share, joints) => {
      angle += curl * (0.35 + joints * 0.4);
      const direction = plus(plus([0, 0, 0], way, Math.cos(angle)), bends, Math.sin(angle));
      const to = plus(from, across(direction, sideways), length * share);
      pieces.push(limb(from, to, 0.0082 - joints * 0.0014, 0.0068 - joints * 0.0014));
      if (joints > 0) pieces.push(egg(from, [0.0084, 0.0084, 0.0084]));
      from = to;
    });
    tips.push(from);
  };
  [-1.5, -0.5, 0.5, 1.5].forEach((place) => {
    const length = 0.172 - Math.abs(place + 0.4) * 0.018;
    finger(plus(across(palm, place * 0.0125), way, 0.012), place * spread * 0.16, length, 0);
  });
  finger(across(plus(end, way, 0.026), -side * 0.02), -side * (0.42 + spread * 0.3), 0.13, 0.3);
  return {
    ...skinShape(together(pieces, 0.0042), [end, ...tips], 0.03, 0.026),
    colorAt: (x, y, z) => {
      const toTip = Math.min(...tips.map((spot) => Math.hypot(x - spot[0], y - spot[1], z - spot[2])));
      return toTip < 0.017 ? NAIL : darker(skinColor(x, y, z), 0.7 + Math.min(0.3, toTip * 3));
    },
  };
}

/* No shoe fits any more. */
function footOf({ joint, end }: LongLimb, side: 1 | -1): BodyShape {
  const ahead = Math.max(0.5, Math.min(1, (joint[1] - end[1]) * 3 + 1));
  const heel = plus(end, [0, -0.026, -0.022]);
  const ball = plus(end, [side * 0.012, 0.09 * ahead, Math.max(-0.028, 0.018 - end[2])]);
  const pieces = [limb(end, heel, 0.021, 0.021), limb(end, ball, 0.021, 0.0185), limb(heel, ball, 0.019, 0.02)];
  for (let toe = 0; toe < 5; toe++) {
    const x = side * (toe - 1.6) * 0.0125;
    const length = 0.056 - toe * 0.0068;
    pieces.push(limb(
      plus(ball, [x, 0.004, -0.002]),
      plus(ball, [x * 1.5, length, -0.007]),
      0.0082 - toe * 0.0006,
      0.0062,
    ));
  }
  return skinShape(together(pieces, 0.0055), [heel, ball, end], 0.07, 0.036);
}

/* ---------- the line ---------- */

/* Out of the back of its head, around the neck and the body, and then behind it over the floor. Nobody is on
   the other end. */
function lineOf({ belly, chest, neck, bend, head, hips, up, out }: LongBones): BodyShape[] {
  const points: Vector[] = [plus(head.at, [0.02, -0.075, 0.02]), plus(plus(bend, out, -0.05), [0.03, 0, 0.01])];
  const turnAround = (middle: Vector, radius: number, from: number, to: number, climb: number) => {
    const steps = 9;
    for (let step = 0; step <= steps; step++) {
      const angle = from + ((to - from) * step) / steps;
      const spot = plus(plus(middle, out, Math.cos(angle) * radius), up, climb * (step / steps - 0.5));
      points.push(plus(spot, [Math.sin(angle) * radius, 0, 0]));
    }
  };
  turnAround(between(neck, bend, 0.5), 0.036, Math.PI, Math.PI * 4.6, -0.05);
  points.push(plus(plus(chest, out, 0.07), [-0.05, 0, 0.05]));
  turnAround(between(belly, chest, 0.1), 0.05, Math.PI * 1.6, Math.PI * 4.9, -0.09);
  points.push(plus(hips, [0.02, -0.075, 0.02]), plus(hips, [0.05, -0.16, -0.3]), [0.07, hips[1] - 0.22, 0.012]);
  points.push([-0.03, hips[1] - 0.3, 0.01], [-0.07, hips[1] - 0.38, 0.01]);
  const end = points[points.length - 1];
  const pieces = points.slice(1).map((point, index) => limb(points[index], point, 0.0062));
  const cable: Distance = (x, y, z) => {
    let closest = Infinity;
    for (const piece of pieces) closest = Math.min(closest, piece(x, y, z));
    return closest;
  };
  return [
    {
      distance: cable,
      color: CABLE,
      colorAt: (x, y, z) => darker(CABLE, 0.62 + Math.max(0, Math.sin((x + y + z) * 60)) * 0.4),
      dye: null,
      shine: 0.24,
      thick: 0.012,
      around: ballAround(points, 0.02),
    },
    {
      distance: slab(plus(end, [-0.012, -0.012, 0.002]), [0.011, 0.015, 0.008], 0.002),
      color: PLUG,
      dye: null,
      shine: 0.5,
      thick: 0.016,
      around: { middle: end, radius: 0.04 },
    },
  ];
}

/* ---------- the head ---------- */

export const HEAD_SIZE = 1.12;

function headOf({ head, jaw }: LongBones): BodyShape[] {
  const posture: Posture = { ...head, size: HEAD_SIZE };
  const { colorAt, isInside } = modemLooks(posture, jaw, GREY);
  const around = { middle: head.at, radius: 0.235 };
  return [
    {
      distance: inPosture(posture, modemShape(jaw)),
      color: GREY,
      colorAt,
      dye: null,
      dyeAt: (x, y, z) => (isInside([x, y, z]) ? "lining" : null),
      shine: 0.16,
      thick: 0.05,
      around,
    },
    {
      distance: inPosture(posture, hoodShape),
      color: SKIN,
      colorAt: (x, y, z) => {
        /* It's thin at the edge, and red. */
        const { y: ahead } = intoPosture(posture)(x, y, z);
        const own = skinColor(x, y, z);
        const share = Math.max(0, Math.min(1, (ahead - 0.012) * 26));
        return [0, 1, 2].map((part) => own[part] + (PULLED[part] * 0.8 - own[part]) * share) as unknown as Color;
      },
      dye: null,
      shine: 0.24,
      thick: 0.09,
      around,
    },
  ];
}

/* ---------- all of it ---------- */

function shapesOf(id: DialUpPoseId): BodyShape[] {
  const bones = longBonesOf(dialUpStance(id));
  const { arms, legs, jaw } = bones;
  const isAfterSomebody = id.startsWith("come") || id === "struck" || id.startsWith("scream");
  const spread = isAfterSomebody ? 1 : 0.35;
  const curl = isAfterSomebody ? 0.42 : 0.2 + jaw * 0.1;
  const isLeft = (index: number): 1 | -1 => (index === 0 ? -1 : 1);
  return [
    trunkOf(bones),
    pulloverOf(bones),
    trousersOf(bones),
    ...arms.map((arm) => bareLimb(arm, [0.026, 0.0215, 0.0145], 0.0245)),
    ...legs.map((leg) => bareLimb(leg, [0.036, 0.029, 0.0185], 0.034)),
    ...arms.map((arm, index) => handOf(arm, isLeft(index), spread, curl)),
    ...legs.map((leg, index) => footOf(leg, isLeft(index))),
    ...headOf(bones),
    ...lineOf(bones),
  ];
}

export const numberOfDialUpPose = (id: DialUpPoseId): number => DIAL_UP_POSES.indexOf(id);

export const dialUpAlbum = new BodyAlbum(
  DIAL_UP_POSES.length,
  (pose) => shapesOf(DIAL_UP_POSES[pose]),
  pictureSize(0.66, 1.52, true),
);
