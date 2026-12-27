/* The head of somebody who called the helpdesk in 2019. They put the phone between their ear and their
   shoulder, to have both hands free, and nobody has picked up since. The neck has grown that way, and the skin
   has grown over the phone.

   Everything here is in the space of the head (see bodyParts.ts), except for the hair: that hangs down, and for
   this head down is to the side. */

import { ballAround, darker, EYE, faceShape, hairShape, plus, type ColorAt } from "./bodyParts";
import {
  carve,
  blendShapes,
  egg,
  inPosture,
  intoPosture,
  limb,
  together,
  type Distance,
  type Posture,
} from "./bodyShapes";
import { UNDYED } from "./bodyPictureView";
import type { BodyShape } from "./bodyPictures";
import type { Vector } from "./model";
import type { Color } from "./screen";
import { hashTile } from "./walls";

export const FLESH: Color = [160, 142, 122];
export const PHONE: Color = [38, 36, 38];
const GREY: Color = [UNDYED, UNDYED, UNDYED];

/* ---------- the phone ---------- */

export const handset: Distance = together(
  [
    limb([0.0665, 0.004, -0.002], [0.06, 0.05, -0.05], 0.0088, 0.0088),
    limb([0.049, -0.002, 0.003], [0.062, -0.004, 0.005], 0.0165, 0.0135),
    limb([0.036, 0.0605, -0.052], [0.056, 0.0585, -0.06], 0.0145, 0.0125),
  ],
  0.006,
);

/* It started at the ear. */
const overgrown: Distance = together(
  [
    egg([0.052, -0.004, 0.004], [0.021, 0.024, 0.024]),
    limb([0.044, 0.02, -0.02], [0.061, 0.028, -0.026], 0.013, 0.006),
    limb([0.03, -0.012, 0.03], [0.06, -0.006, 0.014], 0.012, 0.006),
    limb([0.028, 0.034, -0.046], [0.05, 0.046, -0.05], 0.009, 0.004),
  ],
  0.012,
);

/* ---------- the face ---------- */

/* awake goes from 0, when nobody is at home, to 1, when it looks at the player. Then the jaw drops, to the side. */
const mouthOf = (awake: number) => ({
  x: 0.004 + awake * 0.007,
  z: -0.038 - awake * 0.006,
  wide: 0.0125 + awake * 0.004,
  high: 0.006 + awake * 0.0165,
});

export function headShape(awake: number): Distance {
  const mouth = mouthOf(awake);
  const hole = egg([mouth.x, 0.046, mouth.z], [mouth.wide, 0.022, mouth.high]);
  const chin = egg([0.006 * awake, 0.03, -0.062 - awake * 0.02], [0.019, 0.015, 0.012 + awake * 0.006]);
  return (x, y, z) => {
    let distance = blendShapes(faceShape(x, y, z), chin(x, y, z), 0.016);
    distance = blendShapes(distance, overgrown(x, y, z), 0.014);
    return carve(distance, hole(x, y, z), 0.004);
  };
}

const EYELID: Color = [104, 78, 70];
const BLOODSHOT: Color = [150, 92, 82];
const EYE_WHITE: Color = [226, 216, 194];
const LIP: Color = [122, 82, 74];
const THROAT: Color = [26, 12, 14];
const TOOTH: Color = [172, 156, 118];
const TIRED: Color = [112, 88, 84];
const HOLLOW: Color = [122, 104, 90];
const SPOTS: Color = [138, 118, 98];
const GROWN: Color[] = [
  [148, 104, 90],
  [132, 90, 78],
];

/* Eyes that haven't been closed for years. Null beside them. */
function eyeColor(x: number, y: number, z: number, awake: number): Color | null {
  const across = (Math.abs(x) - EYE.x) / EYE.radius;
  const up = (z - EYE.z) / EYE.radius;
  if (y <= 0.036 || Math.hypot(across, up * 1.35) >= 1.02) return null;
  const lid = 0.1 + awake * 0.62;
  if (up > lid || up < -0.72) return EYELID;
  const isGlint = awake > 0 && Math.hypot(across + 0.12, up - 0.14) < 0.15;
  if (isGlint) return [255, 255, 250];
  const fromPupil = Math.hypot(across - 0.02, up + (awake ? 0 : 0.18));
  if (fromPupil < 0.2) return [8, 8, 10];
  if (fromPupil < 0.47) return awake ? [150, 162, 160] : [118, 128, 126];
  return Math.abs(across) > 0.8 ? BLOODSHOT : EYE_WHITE;
}

function mouthColor(x: number, y: number, z: number, awake: number): Color | null {
  const mouth = mouthOf(awake);
  const fromMouth = (wider: number, higher: number) => {
    return Math.hypot((x - mouth.x) / (mouth.wide + wider), (z - mouth.z) / (mouth.high + higher));
  };
  if (y > 0.012 && fromMouth(0.0005, 0.0008) < 1) {
    const isUpperJaw = awake > 0.5 && y > 0.031 && z > -0.0345 && Math.abs(x) < 0.012;
    const isGap = Math.abs(((x * 190 + 9) % 1) - 0.5) >= 0.42;
    return isUpperJaw && !isGap ? TOOTH : THROAT;
  }
  return y > 0.03 && fromMouth(0.0045, 0.0045) < 1 ? LIP : null;
}

export function faceColor(posture: Posture, awake: number): ColorAt {
  const into = intoPosture(posture);
  return (worldX, worldY, worldZ) => {
    const { x, y, z } = into(worldX, worldY, worldZ);
    const special = eyeColor(x, y, z, awake) ?? mouthColor(x, y, z, awake);
    if (special) return special;
    const spot = Math.sin(x * 510 + Math.sin(z * 380) * 2.6) * Math.sin(z * 640 + x * 210 + y * 300);
    const isBrow = Math.abs(z - 0.0205) < 0.004 && Math.abs(Math.abs(x) - 0.019) < 0.0125 && y > 0.02;
    if (isBrow && spot > -0.35) return [64, 54, 46];
    if (y > 0.02 && Math.hypot((Math.abs(x) - EYE.x) / 0.0185, (z - 0.002) / 0.0155) < 1) return TIRED;
    /* Where it has grown together with the phone. */
    if (x > 0.044) return spot > 0.1 ? GROWN[0] : GROWN[1];
    const isHollow = z < -0.004 && Math.abs(Math.abs(x) - 0.027) < 0.0085 && y > 0.01;
    if (isHollow) return HOLLOW;
    return spot > 0.62 ? SPOTS : FLESH;
  };
}

/* ---------- seven years of hair ---------- */

const STRANDS = 13;

export function hairOf(head: Posture, length: number): BodyShape[] {
  const cap: BodyShape = {
    distance: inPosture(head, hairShape),
    color: GREY,
    dye: "hair",
    shine: 0.2,
    thick: 0.09,
    around: { middle: head.at, radius: 0.11 },
  };
  return length > 0 ? [cap, curtain(head.at, length)] : [cap];
}

function curtain([x, y, z]: Vector, length: number): BodyShape {
  const strands: Distance[] = [];
  const corners: Vector[] = [];
  for (let strand = 0; strand < STRANDS; strand++) {
    const share = strand / (STRANDS - 1);
    const wild = (hashTile(strand * 7 + 31, 3) % 100) / 100;
    const start: Vector = [x + 0.012 + share * 0.034, y + 0.012 - share * 0.062, z + 0.018 - share * 0.012];
    const over: Vector = [x + 0.056 + wild * 0.008, y + 0.031 - share * 0.09, z - 0.02];
    const middle: Vector = [x + 0.066 + (wild - 0.5) * 0.02, y + 0.034 - share * 0.096, z - length * 0.45];
    const end = plus(middle, [(wild - 0.5) * 0.03, (wild - 0.5) * 0.02, -length * (0.3 + wild * 0.4)]);
    strands.push(
      limb(start, over, 0.0095, 0.009),
      limb(over, middle, 0.009, 0.0075),
      limb(middle, end, 0.0075, 0.0035),
    );
    corners.push(start, over, middle, end);
  }
  const all = together(strands, 0.0035);
  const wave = (atX: number, atY: number, atZ: number) => (atY * 1.3 + atX) * 720 + Math.sin(atZ * 40) * 2;
  return {
    distance: (atX, atY, atZ) => all(atX, atY, atZ) - Math.sin(wave(atX, atY, atZ)) * 0.0011,
    color: GREY,
    colorAt: (atX, atY, atZ) => darker(GREY, 0.72 + 0.42 * Math.abs(Math.sin(wave(atX, atY, atZ) / 2))),
    dye: "hair",
    shine: 0.2,
    thick: 0.03,
    around: ballAround(corners, 0.02),
  };
}
