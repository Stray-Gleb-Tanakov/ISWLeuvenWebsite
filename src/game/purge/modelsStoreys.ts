/* Things on the fourth floor: the cabin around somebody who rides over the top, and whoever has been doing that for
   much longer. */

import {
  ball,
  box,
  moved,
  plus,
  resized,
  tube,
  turned,
  type Model,
  type Painter,
  type Part,
  type Vector,
} from "./model";
import { chance } from "./modelsOffice";
import type { Color } from "./screen";

const WOOD: Color = [142, 88, 48];
const RAIL: Color = [204, 164, 84];
const COAT: Color = [86, 82, 76];
const HAT: Color = [62, 58, 54];
const DUST: Color = [146, 142, 132];
const SKIN: Color = [168, 160, 146];
const SHADOW: Color = [34, 28, 28];
const SHOE: Color = [38, 34, 32];
const CHALK: Color = [226, 226, 216];
const FUSE: Color = [255, 176, 46];

/* ---------- the cabin ---------- */

/* Without its front and its back, so that there is something to see. */
export function cabinFrame(): Model {
  const post = (x: number, y: number) => box([x, y, 0], [0.05, 0.05, 1.75], WOOD);
  const parts = [
    post(-0.47, -0.45),
    post(0.47, -0.45),
    post(-0.47, 0.45),
    post(0.47, 0.45),
    box([0, 0, 1.75], [1, 0.96, 0.05], WOOD),
    box([0, -0.46, 0.005], [1, 0.05, 0.03], RAIL),
    box([0, 0.46, 0.005], [1, 0.05, 0.03], RAIL),
    tube([-0.47, -0.45, 0.4], [-0.47, 0.45, 0.4], 0.014, RAIL),
    tube([0.47, -0.45, 0.4], [0.47, 0.45, 0.4], 0.014, RAIL),
  ];
  return { parts };
}

/* ---------- the one who never got out ---------- */

export interface RiderPose {
  /* 0 has its face to the wall, 1 looks over its own back. */
  looks: number;
  /* Where the player is, compared to straight behind it. In radians. */
  follows: number;
  /* How far its hand comes out. */
  offers: number;
  hasFuse: boolean;
  time: number;
}

const HIPS = 0.4;
const SHOULDERS = 0.74;
const NECK = 0.8;
/* Still a head taller than the player. */
const SIZE = 0.86;

/* Years of it, on everything that faces up. */
const dusty = (color: Color): Painter => (face, across, down) => {
  const lies = face === "top" || chance(Math.floor(across * 9), Math.floor(down * 12)) < 0.3 - down * 0.34;
  return lies ? { color: DUST, brightness: 0.95 } : { color, brightness: 0.9 };
};

const HAIR: Color = [70, 66, 62];

/* How far a spot is from the middle of something round on its face. 1 is the edge. */
const fromSpot = (across: number, down: number, spot: { x: number; y: number; wide: number; high: number }): number => {
  return Math.hypot((across - spot.x) / spot.wide, (down - spot.y) / spot.high);
};

const LEFT_EYE = { x: 0.28, y: 0.44, wide: 0.16, high: 0.115 };
const RIGHT_EYE = { ...LEFT_EYE, x: 0.72 };
const MOUTH = { x: 0.5, y: 0.8, wide: 0.13, high: 0.075 };

/* Two eyes that have only seen bricks. */
const facePainter: Painter = (face, across, down) => {
  if (face === "back") return { color: HAIR, brightness: down > 0.82 ? 0.6 : 0.9 };
  if (face !== "front") {
    const isHair = down < 0.5;
    return isHair ? { color: HAIR, brightness: 0.8 } : null;
  }
  const eye = Math.min(fromSpot(across, down, LEFT_EYE), fromSpot(across, down, RIGHT_EYE));
  if (eye < 0.2) return { color: CHALK, brightness: 0.42, glows: true };
  if (eye < 1 || fromSpot(across, down, MOUTH) < 1) return { color: SHADOW, brightness: 0.55 };
  const isHollow = down > 0.56 && Math.abs(across - 0.5) > 0.3;
  const isNose = Math.abs(across - 0.5) < 0.06 && down > 0.42 && down < 0.66;
  if (isHollow) return { color: SKIN, brightness: 0.52 };
  return { color: SKIN, brightness: isNose ? 1 : 0.84 };
};

function drawHead({ looks, follows, time }: RiderPose): Part[] {
  const head = [
    box([0, 0, 0.02], [0.125, 0.14, 0.17], SKIN, { paint: facePainter }),
    tube([0, 0, 0.15], [0, 0, 0.165], 0.15, HAT),
    tube([0, 0, 0.16], [0, 0, 0.26], 0.088, HAT, { endRadius: 0.076 }),
    box([0, -0.01, 0.262], [0.13, 0.13, 0.012], DUST),
  ];
  /* In little jerks, like something that has rusted. */
  const jerk = Math.floor(looks * 9) / 9;
  const shiver = looks > 0 && looks < 1 ? Math.sin(time * 40) * 0.03 : 0;
  return moved(turned(head, { yaw: jerk * (Math.PI + follows) + shiver, roll: jerk * 0.24 }), [0, 0.02, NECK]);
}

/* One hand is still on the wall, with the chalk. The other one comes out backwards. */
function drawArms({ offers, hasFuse }: RiderPose): Part[] {
  const writes: Vector = [0.1, 0.25, 0.86];
  const shoulder: Vector = [-0.15, 0, SHOULDERS - 0.02];
  const elbow: Vector = [-0.21, 0.03 - offers * 0.17, SHOULDERS - 0.17 + offers * 0.03];
  const hand: Vector = plus(elbow, [offers * 0.05, -offers * 0.27, -0.17 + offers * 0.2]);
  const parts = [
    tube([0.15, 0, SHOULDERS - 0.02], [0.2, 0.13, 0.72], 0.04, COAT, { endRadius: 0.034 }),
    tube([0.2, 0.13, 0.72], writes, 0.034, COAT, { endRadius: 0.026 }),
    ball(writes, 0.028, SKIN),
    tube(plus(writes, [0, 0.02, 0.01]), plus(writes, [0, 0.05, 0.03]), 0.008, CHALK),
    tube(shoulder, elbow, 0.04, COAT, { endRadius: 0.034 }),
    tube(elbow, hand, 0.034, COAT, { endRadius: 0.026 }),
    ball(hand, [0.03, 0.04, 0.02], SKIN),
  ];
  for (let finger = 0; finger < 4; finger++) {
    const root = plus(hand, [(finger - 1.5) * 0.016, -0.02, 0]);
    parts.push(tube(root, plus(root, [0, -0.055, hasFuse ? 0.03 : -0.012]), 0.008, SKIN));
  }
  if (hasFuse) {
    const [left, right] = [-0.05, 0.05].map((x) => plus(hand, [x, -0.04, 0.035]));
    parts.push(tube(left, right, 0.022, FUSE, { glow: 0.85 }));
  }
  return parts;
}

/* Its front is the side with the wall. */
export function rider(pose: RiderPose): Model {
  const parts = [
    box([-0.06, 0.01, 0], [0.07, 0.15, 0.05], SHOE),
    box([0.06, 0.01, 0], [0.07, 0.15, 0.05], SHOE),
    tube([-0.06, 0, 0.04], [-0.05, 0, HIPS], 0.04, SHADOW),
    tube([0.06, 0, 0.04], [0.05, 0, HIPS], 0.04, SHADOW),
    /* A coat that got longer over the years. */
    tube([0, 0, 0.14], [0, 0, HIPS + 0.06], 0.17, COAT, { endRadius: 0.12, paint: dusty(COAT) }),
    box([0, 0, HIPS], [0.29, 0.17, SHOULDERS - HIPS], COAT, { paint: dusty(COAT) }),
    box([0, 0, SHOULDERS - 0.01], [0.33, 0.18, 0.03], DUST),
    tube([0, 0.01, SHOULDERS], [0, 0.02, NECK + 0.04], 0.036, SKIN),
    ...drawArms(pose),
    ...drawHead(pose),
  ];
  return { parts: resized(parts, SIZE), shadow: 0.2 };
}
