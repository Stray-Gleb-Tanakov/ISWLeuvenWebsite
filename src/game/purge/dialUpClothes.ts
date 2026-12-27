/* What Dial-Up is wearing. When somebody pulled it long, its clothes were pulled along. */

import { across, ballAround, between, crumpled, darker, minus, normalize, plus } from "./bodyParts";
import type { BodyShape } from "./bodyPictures";
import { limb, together, type Distance } from "./bodyShapes";
import type { LongBones } from "./dialUpPoses";
import type { Color } from "./screen";

const WOOL: Color = [70, 61, 55];
const TROUSERS: Color = [44, 44, 50];
/* Long folds, all in the direction that somebody pulled. */
function stretched(shape: Distance, strength: number, seed: number): Distance {
  const cloth = crumpled(shape, strength * 0.6, seed);
  return (x, y, z) => {
    const distance = cloth(x, y, z);
    if (distance > 0.03) return distance;
    const fold = Math.sin(x * 168 + y * 121 + Math.sin(z * 11 + seed) * 2.6);
    const crossing = Math.sin(y * 143 - x * 61 + Math.sin(z * 8) * 2);
    return distance - fold * crossing * strength * 0.5;
  };
}

/* Torn off along a line that isn't straight, with threads. Less than 0 is where there still is cloth. */
const frayed = (past: number, x: number, y: number): number => {
  const thread = Math.max(0, Math.sin(x * 310 - y * 250)) ** 4 * 0.034;
  return past + Math.sin(x * 93 + y * 57) * 0.014 - thread;
};

/* Where the wool has given up, there are holes that are longer than wide. */
function worn(distance: number, x: number, y: number, z: number, amount: number): number {
  const spot = Math.sin(x * 67 + Math.sin(z * 9) * 2.4) * Math.sin(z * 23 + y * 41 + 1.3);
  const edge = Math.sin(x * 121 - y * 97) * 0.3;
  return Math.max(distance, (spot + edge - 1.12 + amount) * 0.022);
}

export function pulloverOf({ hips, belly, chest, neck, arms, up, out }: LongBones): BodyShape {
  const sleeves = arms.flatMap(({ start, joint, end }) => [
    limb(start, joint, 0.036, 0.0285),
    limb(joint, between(joint, end, 0.72), 0.0285, 0.0255),
  ]);
  const hem = plus(hips, up, -0.075);
  const body = together(
    [
      limb(across(chest, -0.044), across(chest, 0.044), 0.069),
      limb(plus(belly, up, 0.01), plus(chest, out, 0.008), 0.047, 0.073),
      limb(plus(belly, up, 0.01), plus(hips, up, -0.02), 0.047, 0.067),
      limb(plus(hips, up, -0.02), plus(hips, up, -0.1), 0.067, 0.072),
      limb(arms[0].start, plus(neck, up, -0.018), 0.035, 0.035),
      limb(arms[1].start, plus(neck, up, -0.018), 0.035, 0.035),
      limb(plus(neck, up, -0.016), plus(neck, up, 0.022), 0.04, 0.037),
      ...sleeves,
    ],
    0.022,
  );
  const cloth = stretched(body, 0.0078, 61);
  const cuffs = arms.map(({ joint, end }) => between(joint, end, 0.62));
  return {
    distance: (x, y, z) => {
      const distance = cloth(x, y, z);
      if (distance > 0.03) return distance;
      const below = (hem[1] - y) * up[1] + (hem[2] - z) * up[2];
      const isSleeve = Math.abs(x) > 0.105;
      if (!isSleeve) return worn(Math.max(distance, frayed(below, x, y) * 0.6), x, y, z, 0.1);
      const arm = x < 0 ? 0 : 1;
      const way = normalize(minus(arms[arm].end, arms[arm].joint));
      const beyond = minus([x, y, z], cuffs[arm]);
      const past = beyond[0] * way[0] + beyond[1] * way[1] + beyond[2] * way[2];
      return worn(Math.max(distance, frayed(past, x, y) * 0.6), x, y, z, 0.04);
    },
    color: WOOL,
    colorAt: (x, y, z) => {
      const knit = 0.84 + Math.sin((x + y * 0.7) * 520) * Math.sin(z * 260 + Math.abs(Math.sin(x * 260)) * 2) * 0.2;
      return darker(WOOL, knit + Math.sin(z * 19 + x * 31) * 0.12);
    },
    dye: null,
    shine: 0.03,
    thick: 0.11,
    around: ballAround(
      [hem, belly, chest, neck, ...arms.flatMap(({ start, joint }) => [start, joint]), ...cuffs],
      0.12,
    ),
  };
}

export function trousersOf({ hips, legs }: LongBones): BodyShape {
  const parts: Distance[] = [limb(across(hips, -0.034), across(hips, 0.034), 0.058)];
  for (const { start, joint, end } of legs) {
    parts.push(limb(start, joint, 0.05, 0.038), limb(joint, between(joint, end, 0.84), 0.038, 0.031));
  }
  const cloth = stretched(together(parts, 0.016), 0.0074, 83);
  const hems = legs.map(({ joint, end }) => between(joint, end, 0.74));
  return {
    distance: (x, y, z) => {
      const distance = cloth(x, y, z);
      if (distance > 0.03) return distance;
      const leg = x < hips[0] ? 0 : 1;
      const knee = legs[leg].joint;
      /* It has been on its knees. */
      const hole = 0.036 + Math.sin(x * 170 + z * 130) * 0.008 - Math.hypot(
        x - knee[0],
        (y - knee[1] - 0.03) * 0.8,
        z - knee[2],
      );
      return Math.max(distance, frayed(hems[leg][2] - z, x, y) * 0.6, hole * 0.7);
    },
    color: TROUSERS,
    colorAt: (x, y, z) => darker(TROUSERS, 0.86 + Math.sin((x - y) * 420) * 0.08 + Math.sin(z * 26 + x * 40) * 0.12),
    dye: null,
    shine: 0.05,
    isDusty: true,
    thick: 0.09,
    around: ballAround([hips, ...legs.flatMap(({ joint, end }) => [joint, end])], 0.08),
  };
}
