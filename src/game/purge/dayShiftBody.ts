/* What the Day Shift looks like: somebody from the office who never went home. The shirt has been worn for
   seven years. Where the neck should go on there is the neck of a desk lamp, and by now the skin has crept up
   on it. */

import { BodyAlbum } from "./bodyAlbum";
import {
  ballAround,
  between,
  crumpled,
  darker,
  handShape,
  minus,
  normalize,
  plus,
  type ColorAt,
} from "./bodyParts";
import { UNDYED } from "./bodyPictureView";
import { pictureSize, type BodyShape } from "./bodyPictures";
import {
  egg,
  inPosture,
  intoPosture,
  limb,
  outOfPosture,
  together,
  type Distance,
  type Posture,
} from "./bodyShapes";
import {
  bonesOf,
  DAY_SHIFT_POSES,
  stanceOf,
  type Bones,
  type DayShiftPoseId,
  type Limb,
  type Stance,
} from "./dayShiftPoses";
import { frameOf, shirtOf, tieOf } from "./dayShiftShirt";
import type { Vector } from "./model";
import type { Color } from "./screen";

const GREY: Color = [UNDYED, UNDYED, UNDYED];
const SKIN: Color = [150, 138, 126];
const BRUISE: Color = [104, 74, 84];
const VEIN: Color = [112, 112, 122];
const NAIL: Color = [70, 58, 52];
const STEEL: Color = [148, 152, 156];
const RUST: Color = [106, 66, 42];
const GLASS: Color = [120, 114, 98];
const LEATHER: Color = [34, 27, 24];
const OLD_LEATHER: Color = [48, 38, 33];
const SCRATCH: Color = [92, 86, 78];
const SOLE: Color = [20, 17, 16];
const CABLE: Color = [26, 25, 28];

/* ---------- below the belt ---------- */

function trousersOf({ hips, legs }: Bones): BodyShape {
  const parts: Distance[] = [limb(plus(hips, [-0.034, 0, 0]), plus(hips, [0.034, 0, 0]), 0.062)];
  for (const { start, joint, end } of legs) {
    parts.push(limb(start, joint, 0.056, 0.042), limb(joint, plus(end, [0, -0.004, 0.012]), 0.043, 0.037));
  }
  return {
    distance: crumpled(together(parts, 0.016), 0.0062, 29),
    color: GREY,
    colorAt: (x, y, z) => {
      const isBelt = Math.abs(z - hips[2] - 0.03) < 0.0125;
      if (isBelt) return Math.abs(x) < 0.014 && y > 0.04 ? STEEL : LEATHER;
      return darker(GREY, 0.9 + Math.sin((x + y) * 420) * 0.06);
    },
    dye: "trousers",
    dyeAt: (_x, _y, z) => (Math.abs(z - hips[2] - 0.03) < 0.0125 ? null : "trousers"),
    shine: 0.02,
    isDusty: true,
    thick: 0.09,
    around: ballAround([hips, ...legs.flatMap(({ joint, end }) => [joint, end])], 0.08),
  };
}

function shoesOf({ legs, toes }: Bones): BodyShape[] {
  return legs.map(({ end }, leg): BodyShape => {
    const heel = plus(end, [0, -0.022, -0.012]);
    const shoe = together(
      [limb(heel, toes[leg], 0.0335, 0.0265), egg(plus(end, [0, 0, 0.002]), [0.034, 0.04, 0.034])],
      0.014,
    );
    return {
      distance: shoe,
      color: LEATHER,
      colorAt: (x, y, z) => {
        if (z < 0.012) return SOLE;
        return Math.sin(x * 150 + y * 210) > 0.86 ? SCRATCH : OLD_LEATHER;
      },
      dye: null,
      shine: 0.26,
      isDusty: true,
      thick: 0.06,
      around: ballAround([heel, toes[leg]], 0.06),
    };
  });
}

/* ---------- skin ---------- */

const skinColor: ColorAt = (x, y, z) => {
  const vein = Math.abs(Math.sin(x * 58 + Math.sin(z * 37 + y * 24) * 1.7) + Math.sin(z * 31 - x * 19 + y * 36) * 0.6);
  if (vein < 0.08) return VEIN;
  const patch = Math.sin(x * 47 + Math.sin(z * 29) * 2) * Math.sin(z * 53 + y * 41);
  return patch > 0.76 ? BRUISE : darker(SKIN, 0.92 + patch * 0.09);
};

/* The way the fingers have to point, from the elbow on. */
function handPosture({ joint, end }: Limb, droop: number): Omit<Posture, "size"> {
  const way = normalize(minus(end, joint));
  return { at: end, pitch: Math.atan2(-way[1], way[2]) - droop };
}

function handsOf({ arms }: Bones, { reach, raised }: Stance): BodyShape[] {
  return arms.map((arm, index): BodyShape => {
    const isRight = index === 1;
    const claw = isRight ? Math.max(reach, raised) : reach;
    const posture = { ...handPosture(arm, 0.12 - claw * 0.3), size: 1.34 };
    const into = intoPosture(posture);
    return {
      distance: inPosture(posture, handShape(isRight ? -1 : 1, 0.34 + claw * 0.3)),
      color: SKIN,
      colorAt: (x, y, z) => {
        const place = into(x, y, z);
        /* Seven years of toner. */
        const inked = Math.max(0, Math.min(1, (place.z - 0.05) * 26));
        const own = skinColor(x, y, z);
        return [0, 1, 2].map((part) => own[part] + (NAIL[part] - own[part]) * inked) as unknown as Color;
      },
      dye: null,
      shine: 0.16,
      thick: 0.03,
      around: { middle: plus(arm.end, minus(arm.end, arm.joint), 0.3), radius: 0.17 },
    };
  });
}

function forearmOf({ arms: [, right] }: Bones): BodyShape {
  return {
    distance: limb(right.joint, right.end, 0.0255, 0.0165),
    color: SKIN,
    colorAt: skinColor,
    dye: null,
    shine: 0.16,
    thick: 0.036,
    around: ballAround([right.joint, right.end], 0.04),
  };
}

/* ---------- the lamp ---------- */

function lampPosture({ lamp }: Bones, { head, headTurn, headTilt, lean }: Stance): Posture {
  return { at: lamp, pitch: -1.12 * (1 - head) + lean * 0.12, yaw: -headTurn, roll: headTilt };
}

/* From the back of the shade to its edge, in its own space. */
const SHADE = { from: 0.012, to: 0.158, narrow: 0.044, wide: 0.104 };
const BULB_AT = 0.108;

/* Somebody has walked into a lot of door frames with it. */
const dent = (x: number, z: number): number => {
  const angle = Math.atan2(z, x);
  return Math.sin(angle * 3 + 0.7) * 0.0035 + Math.max(0, Math.sin(angle * 2 - 1.1)) ** 6 * -0.011;
};

function shadeShape(x: number, y: number, z: number): number {
  const { from, to, narrow, wide } = SHADE;
  const share = Math.max(0, Math.min(1, (y - from) / (to - from)));
  const around = Math.sqrt(x * x + z * z);
  const radius = narrow + (wide - narrow) * share ** 0.8 + dent(x, z) * share;
  const wall = Math.abs(around - radius) * 0.9 - 0.0056;
  const cone = Math.max(wall, from - y, y - to);
  const rim = Math.hypot(around - radius, y - to) - 0.0088;
  const back = Math.hypot(x, y - 0.012, z) - 0.046;
  return Math.min(cone, rim, Math.max(back, y - 0.03));
}

const bulbShape = (x: number, y: number, z: number): number => Math.hypot(x, y - BULB_AT + 0.012, z) - 0.034;

function lampOf(bones: Bones, stance: Stance): BodyShape {
  const posture = lampPosture(bones, stance);
  const into = intoPosture(posture);
  const isInside = (x: number, y: number, z: number) => {
    const share = Math.max(0, Math.min(1, (y - SHADE.from) / (SHADE.to - SHADE.from)));
    const radius = SHADE.narrow + (SHADE.wide - SHADE.narrow) * share ** 0.8 + dent(x, z) * share;
    return y > 0.026 && Math.hypot(x, z) < radius;
  };
  const chip = (x: number, y: number, z: number) => {
    /* It has run down from the edge and from the screws. */
    const angle = Math.atan2(z, x);
    const isStreak = Math.sin(angle * 11 + Math.sin(angle * 5) * 2.1 + y * 6) > 0.86 - Math.max(0, y - 0.1) * 5;
    const isEdge = y > SHADE.to - 0.008 && Math.sin(angle * 7) + Math.sin(angle * 3 + 1) > 0.7;
    return (isStreak && Math.sin(angle * 7 + 1) * 0.06 + 0.075 < y) || isEdge;
  };
  return {
    distance: inPosture(posture, (x, y, z) => Math.min(shadeShape(x, y, z), bulbShape(x, y, z))),
    color: GREY,
    colorAt: (worldX, worldY, worldZ) => {
      const { x, y, z } = into(worldX, worldY, worldZ);
      if (bulbShape(x, y, z) < 0.004) return GLASS;
      /* Brown from the heat, further down. */
      if (isInside(x, y, z)) return darker(GREY, 0.55 + Math.min(0.45, y * 4));
      return darker(GREY, chip(x, y, z) ? 0.8 : 0.94);
    },
    dye: "shade",
    dyeAt: (worldX, worldY, worldZ) => {
      const { x, y, z } = into(worldX, worldY, worldZ);
      if (bulbShape(x, y, z) < 0.004) return null;
      if (isInside(x, y, z)) return "lining";
      return chip(x, y, z) ? "rust" : "shade";
    },
    shine: 0.42,
    thick: 0.014,
    leastThick: 0.05,
    around: { middle: bones.lamp, radius: 0.215 },
  };
}

/* Up from between the collar bones, over the back, and down again to the lamp. */
function neckOf(bones: Bones, stance: Stance): BodyShape[] {
  const { neck, lamp, chest } = bones;
  const { up, out } = frameOf(bones);
  const into = lampPosture(bones, stance);
  const [sin, cos] = [Math.sin(into.pitch ?? 0), Math.cos(into.pitch ?? 0)];
  const socket = plus(lamp, [0, -cos * 0.03, -sin * 0.03]);
  const low = plus(neck, up, -0.02);
  const bend = plus(plus(neck, up, 0.052), out, -0.03);
  const top = plus(between(bend, socket, 0.55), [0, -0.012, 0.03]);
  const points = [low, bend, top, socket];
  const pipe = together(points.slice(1).map((point, index) => limb(points[index], point, 0.0128)), 0.012);
  /* The skin has been climbing, and it isn't done yet. */
  const strands = [-1, 0, 1].map((side) => {
    return limb(
      plus(low, [side * 0.024, 0.006, 0.02]),
      plus(between(bend, top, 0.45 + side * 0.22), [side * 0.007, 0.004, 0]),
      0.0135,
      0.0045,
    );
  });
  const stump = together([limb(plus(low, up, -0.02), plus(neck, up, 0.03), 0.04, 0.022), ...strands], 0.016);
  const cable = [
    plus(socket, [0.022, -0.012, 0]),
    plus(bend, [0.03, -0.034, 0.012]),
    plus(plus(chest, out, -0.072), [0.02, 0, 0.03]),
  ];
  return [
    {
      distance: (x, y, z) => pipe(x, y, z) - Math.max(0, Math.sin((z - y * 0.7) * 620)) * 0.0022,
      color: STEEL,
      colorAt: (x, y, z) => (Math.sin(z * 90 + x * 130) * Math.sin(y * 110) > 0.45 ? RUST : STEEL),
      dye: null,
      shine: 0.55,
      thick: 0.024,
      around: ballAround(points, 0.03),
    },
    {
      distance: (x, y, z) => stump(x, y, z) - Math.sin(z * 210 + x * 90) * 0.0011,
      color: SKIN,
      colorAt: (x, y, z) => {
        const near = Math.max(0, Math.min(1, (pipe(x, y, z) - 0.003) * 80));
        const own = skinColor(x, y, z);
        return [0, 1, 2].map((part) => BRUISE[part] + (own[part] - BRUISE[part]) * near) as unknown as Color;
      },
      dye: null,
      shine: 0.3,
      thick: 0.05,
      around: ballAround([low, neck, bend, top], 0.06),
    },
    {
      distance: together([limb(cable[0], cable[1], 0.0062), limb(cable[1], cable[2], 0.0062)], 0.01),
      color: CABLE,
      dye: null,
      shine: 0.3,
      thick: 0.012,
      around: ballAround(cable, 0.03),
    },
  ];
}

/* ---------- all of it ---------- */

function shapesOf(stance: Stance): BodyShape[] {
  const bones = bonesOf(stance);
  const frame = frameOf(bones);
  return [
    shirtOf(bones, frame),
    tieOf(bones, frame),
    trousersOf(bones),
    ...shoesOf(bones),
    forearmOf(bones),
    ...handsOf(bones, stance),
    ...neckOf(bones, stance),
    lampOf(bones, stance),
  ];
}

export const numberOfDayShiftPose = (id: DayShiftPoseId): number => DAY_SHIFT_POSES.indexOf(id);

const bulbs = new Map<DayShiftPoseId, Vector>();

/* Where the bulb is. */
export function bulbIn(id: DayShiftPoseId): Vector {
  let bulb = bulbs.get(id);
  if (!bulb) {
    const stance = stanceOf(id);
    bulb = outOfPosture(lampPosture(bonesOf(stance), stance), [0, BULB_AT, 0]);
    bulbs.set(id, bulb);
  }
  return bulb;
}

/* The shade is thin, and there is somebody behind it. */
const SIZE = pictureSize(0.6, 1.2, true);

export const dayShiftAlbum = new BodyAlbum(
  DAY_SHIFT_POSES.length,
  (pose) => shapesOf(stanceOf(DAY_SHIFT_POSES[pose])),
  SIZE,
);
