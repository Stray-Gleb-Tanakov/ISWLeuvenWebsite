/* What the Day Shift is wearing above the belt: a shirt that has been worn for seven years, and a tie. */

import { ballAround, between, crumpled, darker, minus, normalize, plus } from "./bodyParts";
import { UNDYED } from "./bodyPictureView";
import type { BodyShape, Dye } from "./bodyPictures";
import { blendShapes, egg, limb, together, type Distance } from "./bodyShapes";
import type { Bones } from "./dayShiftPoses";
import type { Vector } from "./model";
import type { Color } from "./screen";

const GREY: Color = [UNDYED, UNDYED, UNDYED];
const PAPER: Color = [206, 200, 180];

/* Which way the chest looks, and which way is up on it. */
export interface Frame {
  up: Vector;
  out: Vector;
}

export function frameOf({ hips, neck }: Bones): Frame {
  const up = normalize(minus(neck, hips));
  return { up, out: [0, up[2], -up[1]] };
}

const dot = (first: Vector, second: Vector): number => {
  return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
};

/* Seen from the knot of the tie: how far down, how far to the side, and how far in front of the spine. */
function onChest({ neck }: Bones, { up, out }: Frame, spot: Vector) {
  const offset = minus(spot, neck);
  return { down: -dot(offset, up), side: offset[0], front: dot(offset, out) };
}

function shirtShape(bones: Bones, { up, out }: Frame): Distance {
  const { hips, belly, chest, neck, arms } = bones;
  const [left, right] = arms;
  return together(
    [
      limb(plus(chest, [-0.055, 0, 0]), plus(chest, [0.055, 0, 0]), 0.066),
      limb(plus(chest, out, 0.008), belly, 0.068, 0.056),
      limb(plus(belly, [-0.026, 0, 0]), plus(belly, [0.026, 0, 0]), 0.058),
      limb(plus(belly, [-0.02, 0, 0]), plus(hips, [-0.028, 0, 0.012]), 0.058, 0.064),
      limb(plus(belly, [0.02, 0, 0]), plus(hips, [0.028, 0, 0.012]), 0.058, 0.064),
      /* On one side it hangs out of the trousers. */
      limb(plus(hips, [0.042, 0.012, 0.01]), plus(hips, [0.058, 0.03, -0.055]), 0.05, 0.04),
      limb(left.start, plus(neck, up, -0.012), 0.037, 0.034),
      limb(right.start, plus(neck, up, -0.012), 0.037, 0.034),
      limb(left.start, left.joint, 0.042, 0.032),
      limb(left.joint, between(left.joint, left.end, 0.94), 0.033, 0.029),
      limb(right.start, right.joint, 0.042, 0.034),
      /* The other sleeve has been rolled up since that afternoon. */
      limb(right.joint, between(right.joint, right.end, 0.16), 0.0375, 0.0355),
    ],
    0.022,
  );
}

function collarShape({ neck }: Bones, { up, out }: Frame): Distance {
  const front = plus(plus(neck, out, 0.036), up, -0.018);
  const back = plus(plus(neck, out, -0.03), up, 0.012);
  const wing = (side: number) => [
    limb(plus(back, [side * 0.012, 0, 0]), plus(neck, [side * 0.04, 0, 0.004]), 0.0105),
    limb(plus(neck, [side * 0.04, 0, 0.004]), plus(front, [side * 0.012, 0, 0]), 0.0105, 0.012),
    limb(plus(front, [side * 0.014, 0, 0]), plus(front, [side * 0.034, 0.004, -0.034]), 0.0125, 0.005),
  ];
  return together([...wing(-1), ...wing(1)], 0.006);
}

type Patch = "cloth" | "seam" | "button" | "stain" | "tag" | "stripe" | "pen";

/* Sweat, coffee, and something that ran down from the neck. */
function isStained(down: number, side: number, x: number, y: number, z: number): boolean {
  const wobble = Math.sin(x * 61 + Math.sin(z * 47) * 1.8) * 0.5 + Math.sin(z * 83 + y * 52) * 0.35;
  const isRun = Math.abs(side - 0.012 - Math.sin(down * 38) * 0.006) < 0.022 - down * 0.07 + wobble * 0.012;
  const isUnderArm = Math.hypot((Math.abs(side) - 0.105) / 0.05, (down - 0.085) / 0.075) < 0.8 + wobble * 0.3;
  const isCoffee = Math.abs(Math.hypot(side + 0.052, (down - 0.165) * 0.9) - 0.024) < 0.0045 + wobble * 0.002;
  const isSplash = wobble > 0.74 && down > 0.1;
  return (isRun && down < 0.2) || isUnderArm || isCoffee || isSplash;
}

function patchOf(bones: Bones, frame: Frame) {
  return (x: number, y: number, z: number): Patch => {
    const { down, side, front } = onChest(bones, frame, [x, y, z]);
    if (front > 0.02 && down > 0.02) {
      const isOnTag = Math.abs(side + 0.052) < 0.021 && Math.abs(down - 0.088) < 0.0145;
      if (isOnTag) return down < 0.081 ? "stripe" : "tag";
      const isPen = Math.abs(side - 0.055) < 0.0032 && down > 0.052 && down < 0.08;
      if (isPen) return "pen";
      const isHem = Math.abs(down - 0.08) < 0.0028 || Math.abs(down - 0.128) < 0.002;
      const isPocket = Math.abs(side - 0.053) < 0.026 && isHem;
      const isPlacket = Math.abs(Math.abs(side) - 0.011) < 0.0016;
      if (isPocket || isPlacket) return "seam";
      const isButton = Math.abs(side) < 0.0042 && Math.abs(((down * 21) % 1) - 0.5) < 0.09;
      if (isButton) return "button";
    }
    return isStained(down, side, x, y, z) ? "stain" : "cloth";
  };
}

const DYE_OF: Record<Patch, Dye> = {
  cloth: "jacket",
  seam: "jacket",
  stain: "stain",
  stripe: "hair",
  button: null,
  tag: null,
  pen: null,
};

export function shirtOf(bones: Bones, frame: Frame): BodyShape {
  const patchAt = patchOf(bones, frame);
  const body = crumpled(shirtShape(bones, frame), 0.0078, 17);
  const collar = collarShape(bones, frame);
  const { hips, neck, arms } = bones;
  return {
    distance: (x, y, z) => blendShapes(body(x, y, z), collar(x, y, z), 0.004),
    color: GREY,
    colorAt: (x, y, z) => {
      switch (patchAt(x, y, z)) {
        case "seam":
          return darker(GREY, 0.62);
        case "button":
          return [176, 170, 156];
        case "tag":
          return Math.sin(x * 900) * Math.sin(z * 700) > 0.35 ? [70, 68, 72] : PAPER;
        case "pen":
          return [36, 48, 92];
        default:
          return darker(GREY, 0.95 + Math.sin(x * 530 + y * 210) * Math.sin(z * 610) * 0.05);
      }
    },
    dye: "jacket",
    dyeAt: (x, y, z) => DYE_OF[patchAt(x, y, z)],
    shine: 0.03,
    thick: 0.12,
    around: ballAround([hips, neck, ...arms.flatMap(({ start, joint, end }) => [start, joint, end])], 0.08),
  };
}

/* Loose, and not quite straight any more. */
export function tieOf({ chest, belly, neck, hips }: Bones, { up, out }: Frame): BodyShape {
  const knot = plus(plus(neck, out, 0.045), up, -0.036);
  const middle = plus(plus(chest, out, 0.066), up, -0.026);
  const lower = plus(plus(belly, out, 0.056), [0.014, 0, 0.004]);
  const tip = plus(plus(hips, out, 0.066), [0.026, 0.006, 0.026]);
  const flat = together(
    [
      egg(knot, [0.0145, 0.0125, 0.014]),
      limb(knot, middle, 0.0095, 0.015),
      limb(middle, lower, 0.015, 0.0205),
      limb(lower, tip, 0.0205, 0.0135),
    ],
    0.006,
  );
  return {
    distance: crumpled(flat, 0.0022, 5),
    color: GREY,
    colorAt: (x, y, z) => (Math.sin((x + z) * 240) > 0.72 ? [228, 224, 214] : GREY),
    dye: "hair",
    shine: 0.1,
    thick: 0.022,
    around: ballAround([knot, middle, lower, tip], 0.03),
  };
}
