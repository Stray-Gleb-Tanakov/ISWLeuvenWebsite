/* The player's hands and arms, for everything they hold. In the space of the view: x goes to the right, y ahead, and
   z up, in metres. The eyes are at 0. */

import { baked } from "./bakedPaint";
import { ball, moved, plus, tube, turned, type Painter, type Part, type Turn, type Vector } from "./model";
import { CANVAS } from "./modelsSuit";
import type { Color } from "./screen";

const GLOVE: Color = [92, 82, 66];
const PALM: Color = [70, 62, 52];
const SEAM: Color = [46, 40, 34];
const JACKET: Color = [58, 70, 60];
const STRAP: Color = [104, 70, 46];
const STEEL: Color = [150, 158, 168];

const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const between = (a: Vector, b: Vector, share: number): Vector => {
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];
};

/* ---------- a fist ---------- */

const FINGERS = 4;
/* Around the thing it holds, in radians: from the palm, over the top, to the fingertips. */
const BENDS = [-0.5, 0.75, 1.9, 2.9];

/* A right hand around something that stands upright at 0 and is this thick. The back of the hand looks to the right,
   and the arm comes from behind. */
function fist(thickness: number, isLeft: boolean): Part[] {
  const mirror = isLeft ? -1 : 1;
  const around = (angle: number, distance: number, z: number): Vector => {
    return [Math.cos(angle) * distance * mirror, Math.sin(angle) * distance, z];
  };
  const parts: Part[] = [
    ball(around(-0.55, thickness + 0.02, 0.004), [0.03, 0.04, 0.05], GLOVE),
    ball(around(-1.1, thickness + 0.03, -0.002), [0.03, 0.036, 0.045], PALM),
  ];
  for (let finger = 0; finger < FINGERS; finger++) {
    const z = 0.036 - finger * 0.0235;
    const reach = finger === 3 ? 0.88 : 1;
    const knuckles = BENDS.map((bend, joint) => around(bend * reach, thickness + (joint === 1 ? 0.02 : 0.013), z));
    for (let joint = 1; joint < knuckles.length; joint++) {
      const radius = 0.0145 - joint * 0.001;
      parts.push(tube(knuckles[joint - 1], knuckles[joint], radius, joint === 1 ? GLOVE : PALM));
      parts.push(ball(knuckles[joint], radius * 1.06, joint === 1 ? GLOVE : PALM));
    }
    parts.push(ball(around(0.12, thickness + 0.03, z), [0.008, 0.012, 0.0095], SEAM));
  }
  const root = around(-1.5, thickness + 0.02, 0.022);
  const middle = around(-2.3, thickness + 0.02, 0.044);
  const tip = around(-3.05, thickness + 0.012, 0.046);
  parts.push(tube(root, middle, 0.0185, GLOVE), ball(middle, 0.0175, GLOVE), tube(middle, tip, 0.0165, PALM));
  parts.push(ball(tip, 0.0158, PALM));
  return parts;
}

/* Where the arm starts, in the space of the fist. */
const WRIST: Vector = [0.03, -0.075, -0.012];

export interface Grip {
  at: Vector;
  turn?: Turn;
  /* The radius of what it holds. */
  thickness: number;
  isLeft?: boolean;
}

/* ---------- an arm ---------- */

const CUFF = 0.053;

/* Cloth that somebody has worked in: folds that run around the arm and never close, seams, and dirt where it touches
   things. across goes around the arm, and down along it. */
const cloth = (color: Color, foldsPerArm: number, isDirtyAtEnd: boolean): Painter => (_, across, down) => {
  const around = across * Math.PI * 2;
  const warp = Math.sin(around * 2 + down * 7) * 1.1 + Math.sin(around * 3 - down * 13) * 0.7;
  const fold = 1 - Math.abs(Math.sin(down * foldsPerArm + warp));
  const small = 1 - Math.abs(Math.sin(down * foldsPerArm * 2.3 - around * 1.5 + warp * 1.7));
  const isSeam = Math.abs(across - 0.31) < 0.012;
  const weave = Math.sin(down * 420) * Math.sin(around * 38) * 0.035;
  const patch = Math.sin(around * 1.7 + down * 9) * Math.sin(down * 5.3 + around * 2.9);
  const dirt = Math.max(0, patch - 0.15) * 0.5 + (isDirtyAtEnd ? Math.max(0, 0.22 - down) * 1.7 : 0);
  const brightness = 0.86 - fold ** 5 * 0.34 + small ** 6 * 0.09 + weave - (isSeam ? 0.24 : 0);
  const mix = (part: number, dirty: number) => part + (dirty - part) * Math.min(0.6, dirt);
  return { color: [mix(color[0], 74), mix(color[1], 62), mix(color[2], 46)], brightness };
};

const CANVAS_CLOTH = baked(cloth([172, 162, 138], 13, true));
const JACKET_CLOTH = baked(cloth(JACKET, 11, true));
const LEATHER = baked(cloth(STRAP, 3, false));

/* From the wrist to an elbow that is mostly outside of the picture. In the suit the sleeve is too long: it goes
   over the back of the hand, and the strap at its end isn't done up. */
function arm(wrist: Vector, elbow: Vector, hasSuit: boolean): Part[] {
  const length = Math.hypot(...minus(elbow, wrist));
  const at = (metres: number): Vector => between(wrist, elbow, metres / length);
  if (!hasSuit) {
    return [
      tube(at(-0.02), at(0.04), 0.036, GLOVE, { endRadius: 0.042 }),
      tube(at(0.035), at(0.06), 0.05, SEAM),
      tube(at(0.05), elbow, 0.046, JACKET, { endRadius: 0.068, paint: JACKET_CLOTH }),
    ];
  }
  const buckle = plus(at(0.055), [0, 0, CUFF + 0.004]);
  return [
    tube(at(-0.012), at(0.035), 0.056, CANVAS, { endRadius: 0.051, isOpen: true, paint: CANVAS_CLOTH }),
    tube(at(0.025), elbow, 0.051, CANVAS, { endRadius: 0.074, paint: CANVAS_CLOTH }),
    tube(at(0.045), at(0.078), CUFF + 0.002, STRAP, { endRadius: CUFF + 0.004, paint: LEATHER }),
    ball(buckle, [0.013, 0.013, 0.006], STEEL),
    tube(at(-0.012), at(-0.006), 0.0575, SEAM),
  ];
}

/* Moves something from the space of the weapon to where the weapon is. */
export type Placing = (parts: Part[]) => Part[];

/* A hand around a part of the weapon, with its arm. */
export function handOn(grip: Grip, elbow: Vector, hasSuit: boolean, withWeapon: Placing): Part[] {
  const { at, turn = {}, thickness, isLeft = false } = grip;
  const mirror = isLeft ? -1 : 1;
  const place = (parts: Part[]) => withWeapon(moved(turned(parts, turn), at));
  const [wrist] = place([ball([WRIST[0] * mirror, WRIST[1], WRIST[2]], 0.001, GLOVE)]);
  return [...place(fist(thickness, isLeft)), ...arm(wrist.at, elbow, hasSuit)];
}
