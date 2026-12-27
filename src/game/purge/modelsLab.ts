/* What stands and grows on the fourth floor: benches with seedlings under violet lamps, vines, roots that have found
   the holes in the floor, and what was on the tables when everybody left. */

import { ball, box, moved, plus, tube, turned, type Model, type Part, type Vector } from "./model";
import { around, chance } from "./modelsOffice";
import type { Color } from "./screen";

const STEEL: Color = [112, 118, 116];
const DARK_STEEL: Color = [58, 62, 62];
const SOIL: Color = [44, 34, 26];
const TRAY: Color = [36, 40, 38];
const GROW_LIGHT: Color = [232, 96, 214];
const GLASS: Color = [150, 176, 166];
const LEAVES: Color[] = [
  [62, 92, 40],
  [48, 76, 38],
  [84, 104, 46],
];
const DEAD_LEAF: Color = [112, 86, 48];
const STEM: Color = [74, 88, 44];
const ROOT: Color = [128, 108, 80];
const DARK_ROOT: Color = [86, 70, 52];

/* Thin, and never quite flat. */
function leaf(at: Vector, size: number, seed: number, index: number): Part {
  const isDead = chance(seed + 40, index) < 0.18;
  const color = isDead ? DEAD_LEAF : LEAVES[Math.floor(chance(seed + 41, index) * LEAVES.length)];
  const flat = ball([0, 0, 0], [size, size * 0.52, size * 0.1], color);
  const pitch = around(seed + 43, index) * 0.8;
  const turn = { yaw: chance(seed + 42, index) * 6.3, pitch, roll: isDead ? 0.9 : 0.35 };
  return moved(turned([flat], turn), at)[0];
}

/* A line that bends: from its start, every piece goes a bit another way. */
function growing(from: Vector, step: Vector, pieces: number, bend: number, seed: number): Vector[] {
  const points: Vector[] = [from];
  for (let piece = 1; piece <= pieces; piece++) {
    const last = points[piece - 1];
    const side: Vector = [around(seed, piece) * bend, around(seed + 7, piece) * bend, 0];
    points.push(plus(plus(last, step), side));
  }
  return points;
}

/* Thinner towards its end. */
function branch(points: Vector[], radius: number, endRadius: number, color: Color): Part[] {
  const pieces = points.length - 1;
  const radiusAt = (index: number) => radius + (endRadius - radius) * (index / pieces);
  return points.slice(1).map((point, index) => {
    return tube(points[index], point, radiusAt(index), color, { endRadius: radiusAt(index + 1) });
  });
}

/* ---------- the greenhouse ---------- */

/* Everything that stands under a violet lamp is a bit violet, most of all what's close to it. */
function underLamp(part: Part): Part {
  if (part.glow > 0) return part;
  const share = 0.32 + Math.min(0.3, part.at[2] * 0.5);
  const light = (part.color[0] + part.color[1] + part.color[2]) / 330;
  const mix = (index: 0 | 1 | 2) => part.color[index] + (GROW_LIGHT[index] * light - part.color[index]) * share;
  return { ...part, color: [mix(0), mix(1), mix(2)] };
}

const BENCH = { wide: 1.86, deep: 0.8, high: 0.62 };

/* Stands on a table that is two tiles wide. The lamp still works. Nobody has told it to stop. */
export function growBench(variant: number, isBroken: boolean): Model {
  const { wide, deep, high } = BENCH;
  const parts: Part[] = [];
  for (const x of [-wide / 2 + 0.03, wide / 2 - 0.03]) {
    parts.push(tube([x, -deep / 2 + 0.04, 0], [x, -deep / 2 + 0.04, high], 0.014, STEEL));
    parts.push(tube([x, -deep / 2 + 0.04, high], [x, 0, high + 0.02], 0.012, STEEL));
  }
  const lamp = { glow: isBroken ? 0 : 0.95 };
  parts.push(
    box([0, 0, high], [wide * 0.96, 0.13, 0.045], DARK_STEEL),
    box([0, 0, high - 0.014], [wide * 0.9, 0.07, 0.014], isBroken ? DARK_STEEL : GROW_LIGHT, lamp),
  );
  for (const x of [-0.46, 0.46]) {
    parts.push(box([x, 0, 0], [0.84, 0.62, 0.085], TRAY), box([x, 0, 0.082], [0.78, 0.56, 0.012], SOIL));
  }
  for (let plant = 0; plant < 7; plant++) {
    const x = ((plant + 0.5) / 7 - 0.5) * wide * 0.86;
    const y = around(variant + 11, plant) * 0.2;
    const height = 0.12 + chance(variant + 12, plant) * 0.27;
    /* Towards the light, and those at the edge want to get out. */
    const lean: Vector = [around(variant + 13, plant) * 0.03, 0.02 + chance(variant + 14, plant) * 0.05, height / 3];
    const stem = growing([x, y, 0.09], lean, 3, 0.02, variant * 9 + plant);
    parts.push(...branch(stem, 0.008, 0.004, STEM));
    stem.slice(1).forEach((point, index) => {
      parts.push(leaf(point, 0.05 + chance(variant + 15, plant * 3 + index) * 0.045, variant * 5 + plant, index));
    });
  }
  /* One has grown over the edge. */
  const over = growing([wide * 0.36, deep / 2 - 0.06, 0.08], [0.02, 0.05, -0.02], 2, 0.02, variant + 60);
  const end = growing(over[2], [0.01, 0.012, -0.12], 3, 0.03, variant + 61);
  parts.push(...branch([...over, ...end.slice(1)], 0.01, 0.005, STEM));
  end.forEach((point, index) => parts.push(leaf(point, 0.055, variant + 62, index)));
  return { parts: isBroken ? parts : parts.map(underLamp) };
}

const CABLES: Color[] = [
  [38, 84, 158],
  [186, 150, 44],
  [150, 52, 48],
];
const PLUG: Color = [176, 184, 186];

/* A network cable that has come out of its rack. It bends less than a plant does, and at its end is a plug. */
function patchCable([x, y, z]: Vector, long: number, seed: number): Part[] {
  const points = Array.from({ length: 7 }, (_, index): Vector => {
    const down = index / 6;
    const swing = Math.sin(down * 3 + seed) * 0.05 * down;
    return [x + swing, y + Math.sin(down * Math.PI) * 0.035, z - down * long];
  });
  const [endX, endY, endZ] = points[points.length - 1];
  return [
    ...branch(points, 0.009, 0.009, CABLES[seed % CABLES.length]),
    box([endX, endY, endZ - 0.035], [0.024, 0.018, 0.038], PLUG),
  ];
}

/* Down from the ceiling, along a wall. Its top is at 0. */
export function vines(variant: number): Model {
  const parts: Part[] = [];
  for (let strand = 0; strand < 4; strand++) {
    const seed = variant * 17 + strand;
    const pieces = 3 + Math.floor(chance(seed, 1) * 4);
    const x = ((strand + chance(seed, 2)) / 4 - 0.5) * 0.95;
    const points = growing([x, 0.02 + chance(seed, 3) * 0.05, 0.02], [0, 0.004, -0.2], pieces, 0.045, seed);
    parts.push(...branch(points, 0.011, 0.004, STEM));
    points.slice(1).forEach((point, index) => {
      const beside: Vector = [point[0] + around(seed + 5, index) * 0.04, point[1] + 0.02, point[2] + 0.04];
      parts.push(leaf(beside, 0.045 + chance(seed + 6, index) * 0.04, seed, index));
      if (index % 2 === 0) parts.push(leaf(point, 0.05, seed + 3, index));
    });
  }
  parts.push(...patchCable([around(variant, 7) * 0.4, 0.045, 0.02], 0.45 + chance(variant, 8) * 0.4, variant));
  return { parts };
}

/* Through a hole in the floor, looking for water. The top is at 0. */
export function roots(variant: number): Model {
  const parts: Part[] = [];
  for (let strand = 0; strand < 5; strand++) {
    const seed = variant * 23 + strand;
    const long = 0.13 + chance(seed, 1) * 0.24;
    const pieces = 4 + Math.floor(chance(seed, 2) * 3);
    const x = around(seed, 3) * 0.4;
    const points = growing([x, -0.06, 0.05], [around(seed, 4) * 0.02, 0.016, -long], pieces, 0.06, seed);
    const color = strand % 2 === 0 ? ROOT : DARK_ROOT;
    parts.push(...branch(points, 0.013 + chance(seed, 5) * 0.016, 0.003, color));
    /* Hairs. */
    points.slice(2).forEach((point, index) => {
      const away: Vector = [around(seed + 8, index) * 0.13, around(seed + 9, index) * 0.13, -0.1];
      parts.push(tube(point, plus(point, away), 0.004, color, { endRadius: 0.001 }));
    });
  }
  for (const side of [-1, 1]) {
    const long = 0.5 + chance(variant, side + 12) * 0.45;
    parts.push(...patchCable([side * 0.26, -0.04, 0.05], long, variant + side + 1));
  }
  return { parts };
}

/* ---------- the laboratories ---------- */

export function microscope(): Model {
  const tilted = turned(
    [
      tube([0, 0, 0.1], [0, 0, 0.2], 0.02, DARK_STEEL),
      tube([0, 0, 0.2], [0, 0, 0.235], 0.014, [24, 26, 26]),
      tube([0, 0, 0.06], [0, 0, 0.1], 0.012, STEEL),
    ],
    { pitch: 0.42, around: [0, 0, 0.1] },
  );
  const parts = [
    box([0, 0, 0], [0.1, 0.14, 0.022], DARK_STEEL),
    box([0, -0.05, 0.02], [0.03, 0.03, 0.16], [172, 174, 164]),
    box([0, 0.01, 0.06], [0.075, 0.075, 0.008], DARK_STEEL),
    ball([0, 0.01, 0.036], [0.016, 0.016, 0.008], [214, 210, 180]),
    ...tilted,
  ];
  return { parts, shadow: 0.1 };
}

/* What's left in them has a skin on it by now. */
export function glassware(variant: number): Model {
  const liquids: Color[] = [
    [92, 116, 40],
    [120, 84, 30],
    [58, 92, 74],
  ];
  const liquid = (index: number) => liquids[(variant + index) % liquids.length];
  const flask: Part[] = [
    tube([0, 0, 0], [0, 0, 0.055], 0.052, liquid(0), { endRadius: 0.034 }),
    tube([0, 0, 0.055], [0, 0, 0.09], 0.034, GLASS, { endRadius: 0.014 }),
    tube([0, 0, 0.09], [0, 0, 0.13], 0.014, GLASS, { isOpen: true }),
  ];
  const beaker: Part[] = [
    tube([0, 0, 0], [0, 0, 0.045], 0.034, liquid(1)),
    tube([0, 0, 0.045], [0, 0, 0.085], 0.035, GLASS, { isOpen: true }),
  ];
  const parts = [...moved(flask, [-0.16, 0.03, 0]), ...moved(beaker, [0.03, -0.06, 0])];
  /* A rack with test tubes. One is missing. */
  for (const z of [0.012, 0.055]) parts.push(box([0.2, 0.02, z], [0.2, 0.05, 0.007], DARK_STEEL));
  for (let glass = 0; glass < 5; glass++) {
    if (glass === variant % 5) continue;
    const x = 0.12 + glass * 0.04;
    parts.push(tube([x, 0.02, 0.008], [x, 0.02, 0.05], 0.009, liquid(glass)));
    parts.push(tube([x, 0.02, 0.05], [x, 0.02, 0.095], 0.009, GLASS, { isOpen: true }));
  }
  if (variant % 2 === 0) {
    const lying = turned(beaker, { roll: 1.5 });
    parts.push(...moved(lying, [-0.02, 0.16, 0.034]), ball([0.06, 0.17, 0.001], [0.11, 0.07, 0.002], liquid(2)));
  }
  return { parts };
}

/* Round, and too high for everybody. Some have fallen over. */
export function stool(variant: number): Model {
  const parts: Part[] = [
    tube([0, 0, 0.27], [0, 0, 0.3], 0.088, [96, 66, 44]),
    tube([0, 0, 0.02], [0, 0, 0.27], 0.014, STEEL),
    ...[0, 1, 2, 3].map((leg) => {
      const angle = (leg / 4) * Math.PI * 2 + 0.4;
      return tube([0, 0, 0.05], [Math.cos(angle) * 0.1, Math.sin(angle) * 0.1, 0.008], 0.009, STEEL);
    }),
  ];
  const isLying = variant % 3 === 0;
  return { parts: isLying ? moved(turned(parts, { pitch: 1.52 }), [0, 0.1, 0.09]) : parts, shadow: 0.13 };
}
