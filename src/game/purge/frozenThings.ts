/* What else is in the ICE: a leg, somebody's card, a page, cables, and what the player had in their pockets. */

import { ballAround, between, crumpled, SKIN, type FrozenShape } from "./bodyParts";
import { inPosture, limb, slab, together, withinBall, type Distance } from "./bodyShapes";
import type { Vector } from "./model";
import type { Color } from "./screen";

/* Nobody has found out whose leg it is. */
export const LEG: FrozenShape[] = [
  {
    stuff: "trousers",
    color: [50, 54, 66],
    distance: crumpled(limb([0.12, -0.16, 1.32], [0.3, 0.06, 1.1], 0.052, 0.033), 0.004, 3),
    thick: 0.07,
    around: { middle: [0.21, -0.05, 1.21], radius: 0.26 },
  },
  {
    stuff: "skin",
    color: SKIN,
    distance: limb([0.29, 0.045, 1.115], [0.32, 0.095, 1.075], 0.022),
    thick: 0.04,
    around: { middle: [0.31, 0.07, 1.09], radius: 0.08 },
  },
  {
    stuff: "shoe",
    color: [52, 36, 28],
    distance: together(
      [
        limb([0.325, 0.1, 1.068], [0.36, 0.2, 1.11], 0.031, 0.027),
        limb([0.33, 0.115, 1.04], [0.375, 0.21, 1.08], 0.018, 0.02),
      ],
      0.01,
    ),
    thick: 0.06,
    around: { middle: [0.345, 0.15, 1.08], radius: 0.13 },
  },
];

/* What else froze: somebody's card, a cable, a page. */
const CARD: Color = [206, 202, 190];
const CABLE: Color = [26, 26, 30];

function thing(color: Color, distance: Distance, middle: Vector, radius: number): FrozenShape {
  const around = { middle, radius };
  return { stuff: "thing", color, distance: withinBall(middle, radius, distance), thick: 0.012, around };
}

/* Cuts off every corner, twice, until there are none left. */
function rounded(points: Vector[], times = 2): Vector[] {
  if (times === 0) return points;
  const cut = points.slice(1).flatMap((point, index) => {
    return [between(points[index], point, 0.25), between(points[index], point, 0.75)];
  });
  return rounded([points[0], ...cut, points[points.length - 1]], times - 1);
}

function cableThrough(corners: Vector[]): FrozenShape {
  const points = rounded(corners);
  const pieces = points.slice(1).map((point, index) => limb(points[index], point, 0.0075));
  const { middle, radius } = ballAround(points, 0.02);
  return thing(CABLE, together(pieces, 0.012), middle, radius);
}

const CARD_AT: Vector = [0.085, 0.178, 0.385];
const PAGE_AT: Vector = [-0.2, 0.05, 0.83];
const card = inPosture({ at: CARD_AT, yaw: 0.3, roll: 0.5 }, slab([0, 0, 0], [0.021, 0.0025, 0.031], 0.002));
const page = inPosture(
  { at: PAGE_AT, yaw: -0.5, pitch: 0.4, roll: -0.35 },
  slab([0, 0, 0], [0.075, 0.003, 0.1], 0.002),
);

export const THINGS: FrozenShape[] = [
  thing(CARD, card, CARD_AT, 0.05),
  thing(CARD, page, PAGE_AT, 0.14),
  cableThrough([
    [-0.95, -0.05, 0.2],
    [-0.5, 0.0, 0.14],
    [-0.2, 0.09, 0.06],
    [0.15, 0.03, 0.2],
    [0.36, 0.1, 0.33],
    [0.5, 0.12, 0.2],
    [0.9, 0.02, 0.3],
  ]),
  cableThrough([
    [-0.3, -0.1, 1.3],
    [-0.12, 0.08, 1.05],
    [0.03, 0.1, 0.86],
    [0.2, 0.02, 0.8],
    [0.42, 0.06, 0.92],
    [0.5, -0.1, 1.2],
  ]),
];

/* ---------- the player's ---------- */

const BUCKLE: Color = [60, 52, 44];
const CUTTER: Color = [176, 34, 30];

export const YOUR_THINGS: FrozenShape[] = [
  thing(CUTTER, limb([-0.3, 0.165, 0.32], [-0.262, 0.185, 0.45], 0.0125), [-0.28, 0.17, 0.385], 0.09),
  thing([188, 194, 200], limb([-0.262, 0.185, 0.45], [-0.215, 0.2, 0.61], 0.011, 0.004), [-0.24, 0.19, 0.53], 0.1),
  thing(BUCKLE, limb([-0.12, 0.165, 0.36], [0.1, 0.165, 0.4], 0.011), [-0.01, 0.165, 0.38], 0.13),
  thing(BUCKLE, limb([-0.115, 0.16, 0.445], [0.11, 0.165, 0.465], 0.01), [0, 0.165, 0.455], 0.13),
];
