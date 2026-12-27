/* 3D models of what stands in the office, on the quiet floor, and in the ruins of the first floor. */

import { clockRows } from "./clockSprite";
import { ball, box, moved, tube, turned, type Model, type Painter, type Part, type Vector } from "./model";
import { WHITEBOARD } from "./propDrawings";
import type { Color } from "./screen";
import { hashTile } from "./walls";

const WHITE: Color = [214, 214, 206];
const BLACK: Color = [20, 20, 24];
const GREY: Color = [112, 116, 124];
const IRON: Color = [124, 130, 130];
const STEEL: Color = [182, 184, 180];
const WOOD: Color = [142, 96, 60];
const DARK_WOOD: Color = [104, 70, 46];
const PAPER: Color = [214, 210, 194];
const PINK: Color = [255, 130, 200];
const GREEN: Color = [74, 150, 84];
const AMBER: Color = [255, 186, 66];
const RED: Color = [176, 46, 40];
const CONCRETE: Color = [122, 118, 110];
const BRICK: Color = [126, 72, 54];
const ICE: Color = [186, 214, 236];
const PLASTIC: Color = [40, 42, 48];

/* Random, but the same every time. From 0 to 1. */
export const chance = (seed: number, index: number) => (hashTile(seed, index) % 1000) / 1000;
/* From -1 to 1. */
export const around = (seed: number, index: number) => chance(seed, index) * 2 - 1;

/* A line of tubes from point to point. */
export function line(points: Vector[], radius: number, color: Color): Part[] {
  return points.slice(1).map((point, index) => tube(points[index], point, radius, color));
}

/* ---------- on the desks ---------- */

/* Two eyes and a mouth, ten wide and six high. */
const isFace = (column: number, row: number) => {
  const isEye = (row === 1 || row === 2) && [1, 2, 7, 8].includes(column);
  return isEye || (row === 4 && column > 2 && column < 7);
};

const screenPainter = (isDead: boolean): Painter => (face, across, down) => {
  if (face !== "front" || across < 0.05 || across > 0.95 || down < 0.07 || down > 0.93) return null;
  if (isDead) return { color: BLACK, brightness: across - down > 0.1 && across - down < 0.22 ? 2.2 : 1 };
  const column = Math.floor(((across - 0.05) / 0.9) * 10);
  const row = Math.floor(((down - 0.07) / 0.86) * 6);
  return isFace(column, row)
    ? { color: WHITE, brightness: 0.62, glows: true }
    : { color: PINK, brightness: 0.92, glows: true };
};

const keys: Painter = (face, across, down) => {
  if (face !== "top" || across < 0.06 || across > 0.94 || down < 0.12 || down > 0.66) return null;
  const isGap = (across * 15) % 1 < 0.22 || (down * 9) % 1 < 0.25;
  return { color: isGap ? PLASTIC : BLACK, brightness: isGap ? 0.8 : 1.7 };
};

export function laptop(isDead: boolean, paintScreen = screenPainter(isDead)): Model {
  const color = isDead ? PLASTIC : GREY;
  const lid = box([0, 0, 0], [0.46, 0.018, 0.31], color, { paint: paintScreen });
  const parts = [
    box([0, 0.03, 0], [0.46, 0.3, 0.024], color, { paint: keys }),
    ...moved(turned([lid], { pitch: 0.24 }), [0, -0.11, 0.022]),
  ];
  return { parts, shadow: 0.3 };
}

export function cake(isOld: boolean): Model {
  const sponge: Color = isOld ? [104, 94, 74] : [226, 196, 146];
  const icing: Color = isOld ? [134, 124, 114] : [244, 138, 190];
  const layers = [
    tube([0, 0, 0.016], [0, 0, 0.078], 0.165, sponge),
    tube([0, 0, 0.076], [0, 0, 0.09], 0.172, icing),
  ];
  const upper = [
    tube([0, 0, 0.09], [0, 0, 0.148], 0.162, sponge),
    tube([0, 0, 0.146], [0, 0, 0.168], 0.172, icing),
    ...Array.from({ length: 8 }, (_, index) => {
      const angle = (index / 8) * Math.PI * 2;
      return ball([Math.cos(angle) * 0.13, Math.sin(angle) * 0.13, 0.172], 0.022, isOld ? sponge : WHITE);
    }),
  ];
  const plate = tube([0, 0, 0], [0, 0, 0.016], 0.215, WHITE, { endRadius: 0.225 });
  if (!isOld) {
    const candle = tube([0, 0, 0.166], [0, 0, 0.268], 0.011, WHITE);
    const flame = ball([0, 0, 0.292], [0.012, 0.012, 0.026], AMBER, { glow: 1.2 });
    return { parts: [plate, ...layers, ...upper, candle, flame], shadow: 0.26 };
  }
  /* The upper half has slid off, and something is growing on it. */
  const mould: Color = [96, 122, 100];
  const spots = [
    ball([0.07, 0.09, 0.165], [0.05, 0.04, 0.012], mould),
    ball([-0.06, 0.03, 0.17], [0.034, 0.045, 0.014], mould),
    ball([0.01, 0.165, 0.11], [0.045, 0.012, 0.03], mould),
  ];
  const slid = moved(turned([...upper, ...spots], { roll: 0.17, pitch: -0.1 }), [0.045, 0.03, -0.01]);
  const candle = tube([-0.03, 0.02, 0.16], [0.05, 0.04, 0.225], 0.011, WHITE);
  return { parts: [plate, ...layers, ...slid, candle, ball([0.056, 0.042, 0.23], 0.008, BLACK)], shadow: 0.26 };
}

const BLOSSOMS: { x: number; y: number; z: number; color: Color }[] = [
  { x: -0.09, y: 0.03, z: 0.31, color: [236, 120, 178] },
  { x: 0.02, y: -0.04, z: 0.36, color: [240, 180, 74] },
  { x: 0.1, y: 0.02, z: 0.29, color: [236, 120, 178] },
  { x: -0.02, y: 0.08, z: 0.26, color: [240, 180, 74] },
];

/* Plastic. */
export function flowers(): Model {
  const parts = [
    tube([0, 0, 0], [0, 0, 0.12], 0.058, WHITE, { endRadius: 0.084 }),
    tube([0, 0, 0.118], [0, 0, 0.123], 0.074, [58, 42, 32]),
  ];
  for (const { x, y, z, color } of BLOSSOMS) {
    parts.push(tube([x * 0.2, y * 0.2, 0.11], [x, y, z], 0.007, GREEN));
    parts.push(ball([x * 0.6, y * 0.6, z * 0.66], [0.034, 0.014, 0.01], GREEN));
    for (let petal = 0; petal < 5; petal++) {
      const angle = (petal / 5) * Math.PI * 2;
      const at: Vector = [x + Math.cos(angle) * 0.026, y + 0.004, z + Math.sin(angle) * 0.026];
      parts.push(ball(at, [0.021, 0.011, 0.021], color));
    }
    parts.push(ball([x, y + 0.012, z], 0.014, color === BLOSSOMS[1].color ? RED : AMBER));
  }
  return { parts, shadow: 0.13 };
}

/* An ear on the right side of a cup. */
function ear(radius: number, top: number, bottom: number, thickness: number, color: Color): Part[] {
  const out = radius + 0.032;
  return line(
    [
      [radius - 0.004, 0, top],
      [out, 0, top - 0.006],
      [out, 0, bottom + 0.012],
      [radius - 0.004, 0, bottom],
    ],
    thickness,
    color,
  );
}

export function mug(): Model {
  const parts = [
    tube([0, 0, 0], [0, 0, 0.1], 0.044, WHITE, { isOpen: true }),
    tube([0, 0, 0.076], [0, 0, 0.08], 0.041, [66, 42, 28]),
    ...ear(0.044, 0.08, 0.028, 0.008, WHITE),
  ];
  return { parts, shadow: 0.075 };
}

const TEA_COLOR: Color = [150, 62, 20];
const GLASS: Color = [170, 188, 190];
const HOLDER: Color = [172, 160, 128];

/* Black tea, in a glass, in a metal holder, with a spoon in it. Like on a train. NOT beer. */
export function tea(): Model {
  const glass: Painter = (face, across, down) => {
    if (face !== "side") return null;
    const isShine = across > 0.4 && across < 0.45;
    if (down < 0.26) return { color: GLASS, brightness: isShine ? 1.1 : 0.62 };
    return { color: TEA_COLOR, brightness: isShine ? 1.25 : 0.8 };
  };
  const filigree: Painter = (face, across, down) => {
    if (face !== "side") return null;
    const x = (across * 9) % 1;
    const isHole = Math.abs(x - 0.5) + Math.abs(down - 0.5) < 0.32;
    return { color: isHole ? TEA_COLOR : HOLDER, brightness: isHole ? 0.5 : 1 };
  };
  const parts = [
    tube([0, 0, 0.01], [0, 0, 0.142], 0.037, GLASS, { isOpen: true, paint: glass }),
    tube([0, 0, 0.104], [0, 0, 0.108], 0.035, TEA_COLOR),
    tube([0, 0, 0], [0, 0, 0.012], 0.049, HOLDER, { endRadius: 0.043 }),
    tube([0, 0, 0.012], [0, 0, 0.072], 0.042, HOLDER, { isOpen: true, paint: filigree }),
    tube([0, 0, 0.07], [0, 0, 0.076], 0.045, HOLDER, { isOpen: true }),
    ...ear(0.043, 0.068, 0.018, 0.007, HOLDER),
    tube([0.012, 0, 0.03], [-0.03, 0.012, 0.185], 0.0045, STEEL),
  ];
  return { parts, shadow: 0.08 };
}

export function clock(text: string): Model {
  const rows = clockRows(text);
  const paint: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const row = rows[Math.min(rows.length - 1, Math.floor(down * rows.length))];
    const letter = row[Math.min(row.length - 1, Math.floor(across * row.length))];
    if (letter === "r") return { color: [255, 58, 48], brightness: 1, glows: true };
    return letter === "k" ? { color: BLACK, brightness: 0.7 } : null;
  };
  return { parts: [box([0, 0, 0], [1.5, 0.12, 0.6], [62, 66, 74], { paint })] };
}

/* ---------- furniture ---------- */

export function chairParts(): Part[] {
  const legs = [
    [-0.12, -0.12],
    [0.12, -0.12],
    [-0.12, 0.12],
    [0.12, 0.12],
  ].map(([x, y]) => tube([x * 1.12, y * 1.12, 0], [x, y, 0.21], 0.013, DARK_WOOD));
  const posts = [-0.12, 0.12].map((x) => tube([x, -0.13, 0.22], [x, -0.165, 0.45], 0.013, DARK_WOOD));
  return [
    ...legs,
    box([0, 0, 0.205], [0.3, 0.3, 0.028], WOOD),
    ...posts,
    box([0, -0.157, 0.335], [0.3, 0.018, 0.1], WOOD),
  ];
}

export const chair = (): Model => ({ parts: chairParts(), shadow: 0.2 });

/* On its side. */
export function fallenChair(): Model {
  const lying = moved(turned(chairParts(), { roll: Math.PI / 2, around: [0, 0, 0.2] }), [0, 0, -0.05]);
  return { parts: lying, shadow: 0.24 };
}

const drawers: Painter = (face, across, down) => {
  if (face !== "front") return null;
  const inDrawer = (down * 3) % 1;
  const isGap = inDrawer < 0.06 || inDrawer > 0.96 || across < 0.05 || across > 0.95;
  if (isGap) return { color: BLACK, brightness: 0.8 };
  const isHandle = Math.abs(across - 0.5) < 0.16 && inDrawer > 0.36 && inDrawer < 0.52;
  return isHandle ? { color: STEEL, brightness: 1 } : null;
};

/* Sheets of paper on the floor. */
export function sheets(seed: number, count: number, spread: number): Part[] {
  return Array.from({ length: count }, (_, index) => {
    const at: Vector = [around(seed, index) * spread, around(seed, index + 20) * spread, 0.001 + index * 0.0015];
    const paint: Painter = (face, across, down) => {
      const isText = face === "top" && across > 0.14 && across < 0.86 && down > 0.1 && (down * 13) % 1 < 0.4;
      return isText ? { color: PAPER, brightness: 0.5 } : null;
    };
    const sheet = box(at, [0.12, 0.17, 0.002], PAPER, { paint });
    return turned([sheet], { yaw: chance(seed, index + 40) * 6, around: at })[0];
  });
}

/* It fell on its front. One drawer came out. */
export function fallenDesk(seed: number): Model {
  const desk = [
    box([0, 0, 0.42], [1, 0.52, 0.03], WOOD),
    box([-0.33, 0, 0], [0.28, 0.46, 0.42], DARK_WOOD, { paint: drawers }),
    box([0.33, 0, 0], [0.28, 0.46, 0.42], DARK_WOOD, { paint: drawers }),
    box([0, -0.2, 0.08], [0.38, 0.02, 0.34], DARK_WOOD),
  ];
  const lying = moved(turned(desk, { pitch: -Math.PI / 2 }), [0, -0.2, 0.26]);
  const drawer = [
    box([0, 0, 0], [0.26, 0.3, 0.012], WOOD),
    box([-0.125, 0, 0], [0.012, 0.3, 0.1], WOOD),
    box([0.125, 0, 0], [0.012, 0.3, 0.1], WOOD),
    box([0, 0.15, 0], [0.27, 0.014, 0.11], DARK_WOOD),
    box([0, -0.15, 0], [0.26, 0.012, 0.1], WOOD),
  ];
  const beside = moved(turned(drawer, { yaw: 0.7 }), [0.42 * (seed % 2 ? 1 : -1), 0.44, 0]);
  const leaning = turned(lying, { yaw: around(seed, 9) * 0.25 });
  return { parts: [...leaning, ...beside, ...sheets(seed, 6, 0.55)], shadow: 0.6 };
}

export function filingCabinet(seed: number): Model {
  const color: Color = [112, 124, 110];
  const paint: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const inDrawer = (down * 4) % 1;
    if (inDrawer < 0.04 || inDrawer > 0.97 || across < 0.04 || across > 0.96) return { color: BLACK, brightness: 0.8 };
    const isLabel = across > 0.34 && across < 0.66 && inDrawer > 0.18 && inDrawer < 0.36;
    if (isLabel) return { color: PAPER, brightness: 0.8 };
    const isHandle = across > 0.3 && across < 0.7 && inDrawer > 0.52 && inDrawer < 0.64;
    return isHandle ? { color: STEEL, brightness: 0.9 } : null;
  };
  const files: Painter = (face, across, down) => {
    if (face !== "top") return null;
    const isRim = across < 0.05 || across > 0.95 || down < 0.05 || down > 0.95;
    if (isRim) return null;
    return (down * 13) % 1 < 0.5 ? { color: PAPER, brightness: 0.85 } : { color: BLACK, brightness: 1 };
  };
  const open = 1 + (seed % 2);
  const parts = [
    box([0, 0, 0], [0.36, 0.42, 0.98], color, { paint }),
    box([0, 0.33, 0.98 - (open + 1) * 0.245 + 0.02], [0.33, 0.3, 0.2], color, { paint: files }),
  ];
  return { parts, shadow: 0.36 };
}

export function whiteboard(): Model {
  const colors: Record<string, Color> = { w: [222, 226, 226], k: [40, 44, 90], r: RED };
  const drawing = WHITEBOARD.slice(1, 13).map((row) => row.slice(1, -1));
  const paint: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const row = drawing[Math.min(drawing.length - 1, Math.floor(down * drawing.length))];
    const color = colors[row[Math.min(row.length - 1, Math.floor(across * row.length))]];
    return color ? { color, brightness: 0.95 } : null;
  };
  const legs = [-0.7, 0.7].flatMap((x) => [
    tube([x, 0, 0.03], [x, 0, 0.44], 0.02, IRON),
    tube([x, -0.2, 0.02], [x, 0.2, 0.02], 0.02, IRON),
  ]);
  const parts = [
    ...legs,
    box([0, -0.012, 0.4], [1.72, 0.03, 0.86], IRON),
    box([0, 0.012, 0.43], [1.64, 0.02, 0.8], WHITE, { paint }),
    box([0, 0.05, 0.4], [1.2, 0.07, 0.02], IRON),
    tube([-0.3, 0.05, 0.43], [-0.2, 0.05, 0.43], 0.01, [60, 80, 180]),
    tube([0.1, 0.05, 0.43], [0.2, 0.05, 0.43], 0.01, RED),
  ];
  return { parts, shadow: 0.5 };
}

export function ballotBox(): Model {
  const paint: Painter = (face, across, down) => {
    if (face === "top") {
      const isSlot = Math.abs(across - 0.5) < 0.24 && Math.abs(down - 0.5) < 0.06;
      return isSlot ? { color: BLACK, brightness: 1 } : null;
    }
    const isLabel = face === "front" && across > 0.22 && across < 0.78 && down > 0.32 && down < 0.72;
    if (!isLabel) return null;
    const isText = across > 0.3 && across < 0.7 && (down * 12) % 1 < 0.4;
    return { color: PAPER, brightness: isText ? 0.35 : 0.95 };
  };
  const vote = turned([box([0, 0, 0], [0.13, 0.004, 0.14], PAPER)], { roll: 0.12, pitch: 0.06 });
  return { parts: [box([0, 0, 0], [0.42, 0.3, 0.3], WOOD, { paint }), ...moved(vote, [0.02, 0, 0.25])], shadow: 0.3 };
}

/* ---------- on the floor ---------- */

/* It isn't in the wall any more. */
export function plug(): Model {
  const cable = line(
    [
      [-0.6, -0.1, 0.02],
      [-0.42, 0.06, 0.02],
      [-0.2, 0.09, 0.02],
      [-0.04, -0.04, 0.02],
      [0.12, 0, 0.03],
    ],
    0.018,
    [196, 196, 204],
  );
  const pins = [-0.03, 0.03].map((y) => tube([0.28, y, 0.045], [0.37, y, 0.045], 0.009, STEEL));
  return { parts: [...cable, box([0.2, 0, 0.01], [0.17, 0.12, 0.07], WHITE), ...pins], shadow: 0.22 };
}

export function badge(): Model {
  const cyan: Color = [90, 200, 214];
  const paint: Painter = (face, across, down) => {
    if (face !== "top") return null;
    const isPhoto = across > 0.12 && across < 0.46 && down > 0.2 && down < 0.7;
    if (isPhoto) return { color: BLACK, brightness: 1.2 };
    const isText = across > 0.56 && across < 0.9 && down > 0.2 && down < 0.7 && (down * 9) % 1 < 0.4;
    return isText ? { color: BLACK, brightness: 1.2 } : null;
  };
  const lanyard = line(
    [
      [0, -0.08, 0.012],
      [-0.12, -0.2, 0.012],
      [-0.06, -0.33, 0.012],
      [0.1, -0.3, 0.012],
      [0.13, -0.17, 0.012],
      [0, -0.08, 0.014],
    ],
    0.009,
    cyan,
  );
  const card = box([0, 0, 0], [0.22, 0.15, 0.012], WHITE, { paint });
  return { parts: [card, ...lanyard, ball([0.08, 0.05, 0.02], 0.014, cyan, { glow: 1 })] };
}

/* Warm cola, empty. */
export function can(): Model {
  const paint: Painter = (face, across, down) => {
    const isWave = face === "side" && Math.abs(across - 0.5 - Math.sin(down * 6) * 0.05) < 0.05;
    return isWave ? { color: WHITE, brightness: 0.95 } : null;
  };
  const parts = [
    tube([-0.055, 0, 0.036], [0.055, 0, 0.036], 0.036, RED, { paint }),
    tube([-0.064, 0, 0.036], [-0.054, 0, 0.036], 0.03, STEEL),
    tube([0.054, 0, 0.036], [0.064, 0, 0.036], 0.03, STEEL),
  ];
  return { parts: turned(parts, { yaw: 0.6 }), shadow: 0.08 };
}

export function rubble(seed: number): Model {
  const parts: Part[] = [];
  for (let index = 0; index < 13; index++) {
    const size = 0.05 + chance(seed, index) * 0.16;
    const fromMiddle = 0.44 - size;
    const angle = chance(seed, index + 30) * 6.3;
    const out = Math.sqrt(chance(seed, index + 60)) * fromMiddle;
    const at: Vector = [Math.cos(angle) * out, Math.sin(angle) * out * 0.7, (1 - out / 0.44) * 0.07];
    const color = index % 4 === 1 ? BRICK : CONCRETE;
    const piece = box(at, [size, size * 0.8, size * 0.6], color);
    const turn = {
      yaw: chance(seed, index + 90) * 3,
      pitch: around(seed, index + 120) * 0.6,
      roll: around(seed, index) * 0.5,
    };
    parts.push(...turned([piece], { ...turn, around: [at[0], at[1], at[2] + size * 0.3] }));
  }
  const rust: Color = [122, 74, 46];
  parts.push(tube([-0.1, 0, 0.05], [0.18, 0.1, 0.34], 0.009, rust));
  parts.push(tube([0.05, -0.05, 0.05], [-0.2, 0.08, 0.27], 0.009, rust));
  return { parts, shadow: 0.5 };
}

export function bucket(): Model {
  const color: Color = [150, 58, 44];
  const parts = [
    tube([0, 0, 0], [0, 0, 0.19], 0.082, color, { endRadius: 0.112, isOpen: true }),
    tube([0, 0, 0.12], [0, 0, 0.124], 0.098, [44, 60, 70]),
    tube([0, 0, 0.182], [0, 0, 0.194], 0.116, color, { isOpen: true }),
    ...line(
      [
        [-0.114, 0, 0.18],
        [-0.09, 0.08, 0.15],
        [0, 0.125, 0.13],
        [0.09, 0.08, 0.15],
        [0.114, 0, 0.18],
      ],
      0.006,
      STEEL,
    ),
  ];
  return { parts, shadow: 0.16 };
}

/* ---------- under the ceiling. 0 is their lowest point ---------- */

const CABLES_FROM = 1.15;

/* They move a bit. There is no wind down here. */
export function hangingCables(seed: number, time: number): Model {
  const parts: Part[] = [];
  for (let index = 0; index < 7; index++) {
    const x = around(seed, index) * 0.36;
    const y = around(seed, index + 10) * 0.16;
    const end = 0.04 + chance(seed, index + 20) * 0.6;
    const sway = Math.sin(time * (0.5 + chance(seed, index) * 0.3) + index * 1.7) * 0.035;
    const bend = around(seed, index + 30) * 0.12;
    const color: Color = index % 3 === 0 ? [74, 58, 50] : PLASTIC;
    const middle: Vector = [x + bend, y + sway * 0.4, (CABLES_FROM + end) / 2];
    const last: Vector = [x + bend * 0.4 + sway, y + sway, end];
    parts.push(...line([[x, y, CABLES_FROM], middle, last], 0.011 + (index % 2) * 0.005, color));
    const plugAt: Vector = [last[0], last[1], end - 0.035];
    parts.push(box(plugAt, [0.03, 0.024, 0.045], index % 2 ? [190, 150, 70] : STEEL));
  }
  return { parts };
}

/* A strip light on its last wire. */
export function hangingLamp(time: number): Model {
  const swing = Math.sin(time * 0.8) * 0.05;
  const fixture = turned(
    [
      box([0, 0, 0], [1.05, 0.15, 0.045], IRON),
      tube([-0.48, -0.04, -0.012], [0.48, -0.04, -0.012], 0.018, [196, 198, 188]),
      tube([-0.48, 0.04, -0.012], [0.16, 0.04, -0.012], 0.018, [196, 198, 188]),
    ],
    { roll: 0.52, yaw: swing },
  );
  const parts = [
    ...moved(fixture, [swing * 0.6, swing, 0.27]),
    tube([-0.44 + swing * 0.6, swing, 0.52], [-0.4, 0, 0.95], 0.006, BLACK),
    ...line(
      [
        [0.3, 0, 0.95],
        [0.33, 0.02, 0.78],
        [0.29, 0.03, 0.7],
      ],
      0.006,
      BLACK,
    ),
  ];
  return { parts };
}

const ICICLES_FROM = 0.52;

export function icicles(seed: number): Model {
  const parts: Part[] = [ball([0, 0, ICICLES_FROM + 0.01], [0.52, 0.2, 0.035], ICE)];
  for (let index = 0; index < 12; index++) {
    const x = ((index + 0.5) / 12 - 0.5) * 0.92 + around(seed, index) * 0.03;
    const y = around(seed, index + 20) * 0.11;
    const length = 0.1 + chance(seed, index + 40) ** 1.6 * 0.4;
    const radius = 0.016 + length * 0.05;
    parts.push(tube([x, y, ICICLES_FROM], [x, y, ICICLES_FROM - length], radius, ICE, { endRadius: 0.001 }));
  }
  return { parts };
}
