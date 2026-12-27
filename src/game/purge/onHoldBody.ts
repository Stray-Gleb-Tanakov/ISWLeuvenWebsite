/* The rest of somebody who is on hold: a knitted jacket with years of dust on it, a ticket, and the cord of the
   phone, which has been around the neck a few times by now. */

import {
  ballAround,
  between,
  cross,
  crumpled,
  darker,
  handShape,
  minus,
  normalize,
  plus,
  type ColorAt,
} from "./bodyParts";
import type { BodyShape } from "./bodyPictures";
import { UNDYED } from "./bodyPictureView";
import {
  blendShapes,
  inPosture,
  intoPosture,
  limb,
  slab,
  together,
  type Distance,
  type Posture,
} from "./bodyShapes";
import type { Vector } from "./model";
import { faceColor, FLESH, hairOf, handset, headShape, PHONE } from "./onHoldHead";
import type { Color } from "./screen";

const SIZE = 0.88;
const GREY: Color = [UNDYED, UNDYED, UNDYED];
const SHIRT: Color = [152, 146, 132];
const BUTTON: Color = [54, 46, 40];
const NAIL: Color = [176, 164, 128];
const HAND: Color = [146, 124, 104];
const SHOE: Color = [36, 30, 28];
const PAPER: Color = [206, 200, 184];
const INK: Color = [44, 42, 46];

interface Arm {
  elbow: Vector;
  wrist: Vector;
  hand: Omit<Posture, "at" | "size">;
  curl: number;
}

interface Leg {
  knee: Vector;
  ankle: Vector;
  toes: Vector;
}

export interface CallerPose {
  neck: Vector;
  belly: Vector;
  hips: Vector;
  /* From the middle to the shoulder that isn't holding the phone, as seen from in front. */
  across: Vector;
  head: Omit<Posture, "size">;
  left: Arm;
  right: Arm;
  leftLeg: Leg;
  rightLeg: Leg;
  /* See onHoldHead.ts. */
  awake: number;
  cord: Vector[];
  holdsTicket: boolean;
}

export interface CallerBuild {
  hairLength: number;
  isWide: boolean;
}

/* ---------- the body ---------- */

interface Frame {
  across: Vector;
  spine: Vector;
  out: Vector;
}

function frameOf({ neck, belly, across: side }: CallerPose): Frame {
  const across = normalize(side);
  const spine = normalize(minus(neck, belly));
  return { across, spine, out: normalize(cross(spine, across)) };
}

const beside = (point: Vector, { across }: Frame, by: number): Vector => plus(point, across, by * SIZE);

function torsoOf(pose: CallerPose, frame: Frame, { isWide }: CallerBuild): Distance {
  const { neck, belly, hips, left, right } = pose;
  const { spine, out } = frame;
  const fat = isWide ? 1.22 : 1;
  const chest = between(belly, neck, 0.62);
  const hem = plus(hips, spine, -0.004);
  const shoulder = (side: 1 | -1) => plus(beside(neck, frame, side * 0.1), spine, -0.028 * SIZE);
  const [first, second] = [shoulder(-1), shoulder(1)];
  const flank = (side: 1 | -1) => {
    return limb(
      beside(belly, frame, side * 0.036),
      beside(hem, frame, side * 0.05),
      0.058 * SIZE * fat,
      0.066 * SIZE * fat,
    );
  };
  return together(
    [
      limb(beside(chest, frame, -0.045), beside(chest, frame, 0.045), 0.066 * SIZE),
      limb(plus(chest, out, 0.012 * SIZE), plus(belly, out, isWide ? 0.022 : 0), 0.066 * SIZE, 0.06 * SIZE * fat),
      limb(beside(belly, frame, -0.042 * fat), beside(belly, frame, 0.042 * fat), 0.064 * SIZE * fat),
      flank(-1),
      flank(1),
      limb(first, neck, 0.036 * SIZE, 0.03 * SIZE),
      limb(second, neck, 0.036 * SIZE, 0.03 * SIZE),
      limb(first, left.elbow, 0.037 * SIZE, 0.029 * SIZE),
      limb(left.elbow, left.wrist, 0.03 * SIZE, 0.023 * SIZE),
      limb(second, right.elbow, 0.037 * SIZE, 0.029 * SIZE),
      limb(right.elbow, right.wrist, 0.03 * SIZE, 0.023 * SIZE),
    ],
    0.026 * SIZE,
  );
}

function legsOf(pose: CallerPose, frame: Frame, { isWide }: CallerBuild): Distance {
  const { hips, leftLeg, rightLeg } = pose;
  const fat = isWide ? 1.22 : 1;
  const leg = ({ knee, ankle }: Leg, side: 1 | -1) => [
    limb(beside(hips, frame, side * 0.05), knee, 0.058 * SIZE, 0.041 * SIZE),
    limb(knee, ankle, 0.041 * SIZE, 0.031 * SIZE),
  ];
  const seat = limb(beside(hips, frame, -0.03), beside(hips, frame, 0.03), 0.066 * SIZE * fat);
  return together([seat, ...leg(leftLeg, -1), ...leg(rightLeg, 1)], 0.018 * SIZE);
}

/* What is where on the front of the jacket. */
type Patch = "shirt" | "edge" | "button" | "wool";

function patchAt({ neck }: CallerPose, { across, spine, out }: Frame, spot: Vector): Patch {
  const offset = minus(spot, neck);
  const along = -(offset[0] * spine[0] + offset[1] * spine[1] + offset[2] * spine[2]);
  const side = offset[0] * across[0] + offset[1] * across[1] + offset[2] * across[2];
  const isInFront = offset[0] * out[0] + offset[1] * out[1] + offset[2] * out[2] > 0;
  if (!isInFront || along < -0.03) return "wool";
  const opening = 0.03 - along * 0.2;
  if (along < 0.13 && Math.abs(side) < opening) return "shirt";
  if (Math.abs(Math.abs(side) - Math.max(0.002, opening) - 0.003) < 0.0035) return "edge";
  const isButton = along > 0.13 && Math.abs(side - 0.012) < 0.0055 && Math.abs(((along * 17) % 1) - 0.5) < 0.1;
  return isButton ? "button" : "wool";
}

const isDyed = (patch: Patch): boolean => patch === "wool" || patch === "edge";

function woolColor(pose: CallerPose, frame: Frame): ColorAt {
  return (x, y, z) => {
    const patch = patchAt(pose, frame, [x, y, z]);
    if (patch === "shirt") return SHIRT;
    if (patch === "button") return BUTTON;
    if (patch === "edge") return darker(GREY, 0.45);
    const row = (z + Math.abs(Math.sin((x + y) * 310)) * 0.004) * 700;
    return darker(GREY, 0.92 + Math.sin((x * 0.9 + y * 0.6) * 620) * Math.sin(row) * 0.12);
  };
}

/* ---------- a neck that had to become longer ---------- */

function throatOf({ neck }: CallerPose, { spine, out }: Frame, head: Posture): Distance {
  const into = intoPosture({ ...head, at: [0, 0, 0], size: 1 });
  const upOfHead = normalize([{ ...into(1, 0, 0) }.z, { ...into(0, 1, 0) }.z, { ...into(0, 0, 1) }.z]);
  const base = plus(head.at, upOfHead, -0.03 * SIZE);
  const low = plus(neck, spine, -0.015 * SIZE);
  const bend: Vector = [
    low[0] * 0.55 + base[0] * 0.45 - 0.012,
    (low[1] + base[1]) / 2,
    Math.max(low[2], base[2]) - 0.004,
  ];
  const tubes = [limb(low, bend, 0.034 * SIZE, 0.029 * SIZE), limb(bend, base, 0.029 * SIZE, 0.031 * SIZE)];
  const throat = together(tubes, 0.02);
  /* Two cords of muscle that have to hold all of it. */
  const muscles = together(
    [
      limb(plus(low, out, 0.024), plus(base, out, 0.022), 0.0062),
      limb(plus(low, spine, 0.022), plus(base, [0, 0, 0.022]), 0.0062),
    ],
    0.004,
  );
  return (x, y, z) => blendShapes(throat(x, y, z), muscles(x, y, z), 0.008);
}

/* ---------- small things ---------- */

/* A curly cord looks like a string of beads from here. */
function cordOf(points: Vector[]): BodyShape {
  const radius = 0.0068;
  const pieces = points.slice(1).map((point, index) => limb(points[index], point, radius));
  const wave = (x: number, y: number, z: number) => Math.sin((x * 0.8 + y * 0.9 + z) * 520);
  return {
    distance: (x, y, z) => {
      let closest = Infinity;
      for (const piece of pieces) closest = Math.min(closest, piece(x, y, z));
      return closest - wave(x, y, z) * radius * 0.22;
    },
    color: PHONE,
    colorAt: (x, y, z) => (wave(x, y, z) > -0.1 ? [92, 88, 88] : [24, 23, 24]),
    dye: null,
    shine: 0.12,
    thick: 0.014,
    around: ballAround(points, 0.03),
  };
}

function handsOf({ left, right }: CallerPose): BodyShape[] {
  return ([[left, 1], [right, -1]] as [Arm, 1 | -1][]).map(([arm, thumbSide]) => {
    const posture = { at: arm.wrist, ...arm.hand, size: SIZE * 1.1 };
    const into = intoPosture(posture);
    return {
      distance: inPosture(posture, handShape(thumbSide, arm.curl)),
      color: FLESH,
      colorAt: (x, y, z) => {
        const place = into(x, y, z);
        return place.z > 0.082 && place.y < 0.004 ? NAIL : HAND;
      },
      dye: null,
      shine: 0.14,
      thick: 0.03,
      around: { middle: arm.wrist, radius: 0.16 },
    };
  });
}

/* The number can't be read from any distance. It's somewhere between 38 and 411. */
function ticketIn({ left }: CallerPose): BodyShape {
  const at = plus(left.wrist, [0.015, 0.045, 0.045]);
  const posture: Posture = { at, pitch: 0.5, roll: 0.1, size: 1.2 };
  const into = intoPosture(posture);
  return {
    distance: inPosture(posture, slab([0, 0, 0], [0.026, 0.0016, 0.036], 0.001)),
    color: PAPER,
    colorAt: (x, y, z) => {
      const spot = into(x, y, z);
      const isInField = Math.abs(spot.z) < 0.013 && Math.abs(spot.x) < 0.018;
      const isInk = isInField && Math.sin(spot.x * 560) * Math.cos(spot.z * 260) > 0.1;
      return isInk ? INK : PAPER;
    },
    dye: null,
    shine: 0.05,
    thick: 0.012,
    around: { middle: at, radius: 0.06 },
  };
}

/* ---------- all of it ---------- */

export function callerShapes(pose: CallerPose, build: CallerBuild): BodyShape[] {
  const { neck, belly, hips, left, right, leftLeg, rightLeg, awake } = pose;
  const frame = frameOf(pose);
  const head: Posture = { ...pose.head, size: SIZE };
  const face = inPosture(head, headShape(awake));
  const throat = throatOf(pose, frame, head);
  const shapes: BodyShape[] = [
    {
      distance: crumpled(torsoOf(pose, frame, build), 0.0062, 38),
      color: GREY,
      colorAt: woolColor(pose, frame),
      dye: "jacket",
      dyeAt: (x, y, z) => (isDyed(patchAt(pose, frame, [x, y, z])) ? "jacket" : null),
      shine: 0.02,
      isDusty: true,
      thick: 0.13,
      around: ballAround([neck, belly, hips, left.elbow, left.wrist, right.elbow, right.wrist], 0.14),
    },
    {
      distance: crumpled(legsOf(pose, frame, build), 0.0058, 43),
      color: GREY,
      dye: "trousers",
      shine: 0.02,
      isDusty: true,
      thick: 0.09,
      around: ballAround([hips, leftLeg.knee, leftLeg.ankle, rightLeg.knee, rightLeg.ankle], 0.1),
    },
    {
      distance: (x, y, z) => blendShapes(face(x, y, z), throat(x, y, z), 0.016),
      color: FLESH,
      colorAt: faceColor(head, awake),
      dye: null,
      shine: 0.2,
      thick: 0.085,
      around: { middle: between(head.at, neck, 0.3), radius: 0.16 },
    },
    {
      distance: inPosture(head, handset),
      color: PHONE,
      dye: null,
      shine: 0.5,
      thick: 0.025,
      around: { middle: head.at, radius: 0.12 },
    },
    ...hairOf(head, build.hairLength),
    cordOf(pose.cord),
    ...handsOf(pose),
    ...[leftLeg, rightLeg].map(({ ankle, toes }): BodyShape => ({
      distance: limb(ankle, toes, 0.034 * SIZE, 0.028 * SIZE),
      color: SHOE,
      dye: null,
      shine: 0.16,
      isDusty: true,
      thick: 0.06,
      around: ballAround([ankle, toes], 0.06),
    })),
  ];
  if (pose.holdsTicket) shapes.push(ticketIn(pose));
  return shapes;
}
