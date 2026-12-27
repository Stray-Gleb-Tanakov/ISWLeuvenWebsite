/* The locker beside the lift on the first floor, and what hangs in it. */

import { ball, box, tube, type Model, type Painter, type Part } from "./model";
import { lockerParts } from "./modelsUse";
import type { Color } from "./screen";
import type { SuitLockerState } from "./suit";

export const CANVAS: Color = [196, 186, 160];
const LEATHER: Color = [104, 70, 46];
const STEEL: Color = [188, 194, 200];
const BLACK: Color = [18, 19, 22];
const RED: Color = [255, 58, 48];
const NETWORK_CABLE: Color = [64, 122, 190];
const WARM: Color = [255, 206, 130];

const STRAPS = [0.2, 0.42, 0.64, 0.86];

/* It hangs with its back to the room, because that's where somebody gets in. */
const back: Painter = (face, across, down) => {
  if (face !== "front") return null;
  const isStrap = STRAPS.some((strap) => Math.abs(down - strap) < 0.045);
  const fromMiddle = Math.abs(across - 0.5);
  if (isStrap) {
    const isBuckle = fromMiddle < 0.12 && fromMiddle > 0.05;
    return isBuckle ? { color: STEEL, brightness: 1.1 } : { color: LEATHER, brightness: 0.9 };
  }
  /* It's open all the way down. */
  if (fromMiddle < 0.035) return { color: BLACK, brightness: 1 };
  return fromMiddle < 0.07 ? { color: CANVAS, brightness: 0.7 } : null;
};

const blades: Painter = (face, across, down) => {
  if (face !== "top") return null;
  const angle = Math.atan2(down - 0.5, across - 0.5);
  const fromMiddle = Math.hypot(across - 0.5, down - 0.5);
  if (fromMiddle < 0.13) return { color: STEEL, brightness: 0.8 };
  const isBlade = Math.sin(angle * 5 + fromMiddle * 5) > 0;
  return fromMiddle < 0.43 ? { color: BLACK, brightness: isBlade ? 2.6 : 0.8 } : null;
};

/* A reel with a network cable, on the belt under the fans. The end with the plug hangs out. */
function cableReel(): Part[] {
  const [x, z] = [0.066, 0.395];
  const end = [
    tube([x + 0.034, 0.075, z - 0.02], [x + 0.046, 0.078, z - 0.12], 0.0065, NETWORK_CABLE),
    tube([x + 0.046, 0.078, z - 0.12], [x + 0.036, 0.076, z - 0.17], 0.0065, NETWORK_CABLE),
  ];
  return [
    tube([x, 0.05, z], [x, 0.056, z], 0.052, [70, 74, 82]),
    tube([x, 0.056, z], [x, 0.086, z], 0.043, NETWORK_CABLE),
    tube([x, 0.086, z], [x, 0.092, z], 0.027, [70, 74, 82]),
    tube([x, 0.092, z], [x, 0.1, z], 0.012, STEEL),
    ...end,
    box([x + 0.036, 0.076, z - 0.2], [0.017, 0.013, 0.032], STEEL),
  ];
}

/* The sleeves are longer than any arm. */
function suit(): Part[] {
  const sleeves = [-1, 1].flatMap((side) => [
    tube([side * 0.115, 0, 0.72], [side * 0.15, 0.01, 0.13], 0.042, CANVAS, { endRadius: 0.034 }),
    tube([side * 0.147, 0.01, 0.17], [side * 0.149, 0.01, 0.145], 0.04, LEATHER),
  ]);
  const fans = [-0.062, 0.062].map((x) => {
    return tube([x, 0.05, 0.61], [x, 0.085, 0.61], 0.052, [70, 74, 82], { paint: blades });
  });
  return [
    tube([0, -0.02, 0.86], [0, -0.02, 0.76], 0.006, STEEL),
    box([0, 0, 0.7], [0.27, 0.075, 0.05], CANVAS),
    box([0, 0, 0.2], [0.22, 0.1, 0.51], CANVAS, { paint: back }),
    tube([0, 0, 0.74], [0, 0, 0.785], 0.05, CANVAS, { isOpen: true }),
    ...sleeves,
    ...fans,
    ...cableReel(),
  ];
}

const HANGER = [
  tube([0, -0.02, 0.86], [0, -0.02, 0.76], 0.006, STEEL),
  tube([-0.12, -0.02, 0.72], [0, -0.02, 0.76], 0.006, STEEL),
  tube([0.12, -0.02, 0.72], [0, -0.02, 0.76], 0.006, STEEL),
];

export function suitLocker(state: SuitLockerState, hasHingeOnRight = false): Model {
  if (state === "locked") {
    const lamp = ball([0.13, 0.175, 0.76], 0.014, RED, { glow: 0.9 });
    return { parts: [...lockerParts(false), lamp], shadow: 0.36 };
  }
  const lamp = box([0, 0.06, 0.845], [0.16, 0.05, 0.014], WARM, { glow: 1.3 });
  const inside = state === "full" ? suit() : HANGER;
  return { parts: [...lockerParts(true, hasHingeOnRight), lamp, ...inside], shadow: 0.4 };
}
