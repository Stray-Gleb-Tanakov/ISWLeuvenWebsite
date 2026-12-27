/* Hands with fingers that are too long, with one joint too many, and a thumb that is as long as they are. */

import { across, ballAround, darker, minus, normalize, plus, type ColorAt } from "./bodyParts";
import type { BodyShape } from "./bodyPictures";
import { egg, limb, together, type Distance } from "./bodyShapes";
import type { Vector } from "./model";
import type { Color } from "./screen";

export interface HandPose {
  /* The elbow and the wrist. */
  joint: Vector;
  end: Vector;
  /* The hand: hanging down (less than 0), or bent back with the fingers up. */
  wrist: number;
  /* Which of the two it is, as seen by whoever stands in front of it. */
  side: 1 | -1;
  /* How far the fingers are apart, and how far they are bent, both from 0 to 1. */
  spread: number;
  curl: number;
}

export interface HandLook {
  skinColor: ColorAt;
  nail: Color;
  /* 1 fits somebody who was pulled long. */
  size: number;
  /* The fingers, compared to the palm. */
  long: number;
}

/* Of every finger. */
const JOINTS = [0.4, 0.34, 0.3];
const FINGERS = [-1.5, -0.5, 0.5, 1.5];

export function longHand({ joint, end, wrist, side, spread, curl }: HandPose, look: HandLook): BodyShape {
  const { size, long, nail, skinColor } = look;
  const arm = normalize(minus(end, joint));
  const [sin, cos] = [Math.sin(wrist), Math.cos(wrist)];
  const way: Vector = [arm[0], arm[1] * cos - arm[2] * sin, arm[2] * cos + arm[1] * sin];
  /* Fingers bend towards what's in front of it. */
  const bends: Vector = [0, -way[2], way[1]];
  const palm = plus(end, way, 0.062 * size);
  const pieces: Distance[] = [
    limb(end, palm, 0.0165 * size, 0.0255 * size),
    limb(across(palm, -0.014 * size), across(palm, 0.014 * size), 0.017 * size),
  ];
  const tips: Vector[] = [];
  const finger = (root: Vector, sideways: number, length: number, turn: number) => {
    let from = root;
    let angle = turn;
    JOINTS.forEach((share, bone) => {
      angle += curl * (0.35 + bone * 0.4);
      const direction = plus(plus([0, 0, 0], way, Math.cos(angle)), bends, Math.sin(angle));
      const to = plus(from, across(direction, sideways), length * share);
      pieces.push(limb(from, to, (0.0082 - bone * 0.0014) * size, (0.0068 - bone * 0.0014) * size));
      if (bone > 0) pieces.push(egg(from, [0.0084 * size, 0.0084 * size, 0.0084 * size]));
      from = to;
    });
    tips.push(from);
  };
  for (const place of FINGERS) {
    const length = (0.172 - Math.abs(place + 0.4) * 0.018) * size * long;
    finger(plus(across(palm, place * 0.0125 * size), way, 0.012 * size), place * spread * 0.16, length, 0);
  }
  const thumb = across(plus(end, way, 0.026 * size), -side * 0.02 * size);
  finger(thumb, -side * (0.42 + spread * 0.3), 0.13 * size * long, 0.3);
  return {
    distance: together(pieces, 0.0042),
    color: nail,
    colorAt: (x, y, z) => {
      const toTip = Math.min(...tips.map((spot) => Math.hypot(x - spot[0], y - spot[1], z - spot[2])));
      return toTip < 0.017 * size ? nail : darker(skinColor(x, y, z), 0.7 + Math.min(0.3, toTip * 3));
    },
    dye: null,
    shine: 0.2,
    thick: 0.026,
    around: ballAround([end, ...tips], 0.03),
  };
}
