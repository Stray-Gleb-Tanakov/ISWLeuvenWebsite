/* The other things on the second floor: copiers, the people they print, and cables. */

import { ball, box, moved, tube, turned, type Model, type Painter, type Part, type Vector } from "./model";
import { chance } from "./modelsOffice";
import type { Color } from "./screen";

const PLASTIC: Color = [176, 172, 158];
const DARK: Color = [26, 26, 30];
const PAPER: Color = [224, 220, 206];
const TONER: Color = [18, 18, 22];
const SCANNER: Color = [150, 255, 210];
const STANDBY: Color = [255, 176, 70];
const CABLES: Color[] = [
  [30, 30, 34],
  [52, 60, 74],
  [112, 38, 34],
];

/* ---------- people of paper ---------- */

/* A face that somebody has pressed on the glass. across and down run from 0 to 1. Returns how black it is. */
export function copiedFace(across: number, down: number, look: number): number {
  const x = (across - 0.5) / 0.4;
  const y = (down - 0.5) / 0.46;
  const isOutside = Math.hypot(x, y) > 1;
  if (isOutside) return 0.94;
  const lopsided = (chance(look, 1) - 0.5) * 0.24;
  const eye = (side: number) => Math.hypot((x - side * 0.4) / 0.24, (y + 0.24 + side * lopsided) / 0.13);
  const isEye = eye(-1) < 1 || eye(1) < 1;
  const mouth = Math.hypot((x - lopsided) / 0.36, (y - 0.46) / (0.13 + chance(look, 2) * 0.2));
  if (isEye || mouth < 1) return 0.9;
  const isNose = Math.abs(x + y * 0.08) < 0.07 && y > -0.2 && y < 0.2;
  const isStreak = chance(look, Math.floor(across * 23) + 40) < 0.1;
  const shade = 0.16 + Math.hypot(x, y) * 0.3 + (isNose ? 0.16 : 0);
  return isStreak ? Math.min(0.9, shade + 0.4) : shade;
}

function ink(blackness: number) {
  const mix = (index: 0 | 1 | 2) => PAPER[index] + (TONER[index] - PAPER[index]) * blackness;
  const color: Color = [mix(0), mix(1), mix(2)];
  return { color, brightness: 1 };
}

const facePainter = (look: number): Painter => (face, across, down) => {
  return face === "front" || face === "back" ? ink(copiedFace(across, down, look)) : null;
};

/* A shirt with a tie, or a leg, and always a few black lines from top to bottom. */
const clothesPainter = (look: number, part: "shirt" | "trousers" | "sleeve"): Painter => (face, across, down) => {
  if (face !== "front" && face !== "back") return null;
  const isStreak = chance(look + 5, Math.floor(across * 9) + part.length) < 0.12;
  if (isStreak) return ink(0.75);
  if (part === "trousers") return ink(0.62 + chance(look, Math.floor(down * 9)) * 0.12);
  const isTie = part === "shirt" && Math.abs(across - 0.5) < 0.05 + down * 0.05;
  if (isTie) return ink(0.85);
  const isEdge = across < 0.07 || across > 0.93;
  return ink(isEdge ? 0.6 : 0.08 + down * 0.1);
};

export interface CopyPose {
  look: number;
  age: number;
  walking: number;
  /* The arms, 0 at its sides and 1 around somebody's head. */
  reach: number;
  /* How much of it has come out of the machine. */
  printed: number;
  isPinned: boolean;
}

/* A bit more than paper, or nobody would ever see the line. */
const THIN = 0.016;
const TALL = 0.765;
/* How it hangs over the edge of the tray, and where the slot is. */
const HANGS = -2;
const SLOT: Vector = [0, 0.18, 0.43];

export function paperPerson({ look, age, walking, reach, printed, isPinned }: CopyPose): Model {
  /* It has no bones, so it bends in the air that it moves. */
  const wave = (height: number) => Math.sin(age * 5 + height * 7) * 0.05 * (0.3 + walking) * height;
  const sheet = (x: number, bottom: number, width: number, height: number, paint: Painter): Part => {
    return box([x, wave(bottom), bottom], [width, THIN, height], PAPER, { paint });
  };
  const legs = [-1, 1].map((side) => {
    const step = isPinned ? 0 : Math.sin(age * 6.5) * 0.4 * walking * side;
    const leg = sheet(side * 0.05, 0, 0.075, 0.34, clothesPainter(look, "trousers"));
    return turned([leg], { pitch: step, around: [0, 0, 0.34] });
  });
  const arms = [-1, 1].map((side) => {
    const shoulder: Vector = [side * 0.125, 0, 0.56];
    const arm = sheet(side * 0.15, 0.3, 0.045, 0.27, clothesPainter(look, "sleeve"));
    const flutter = Math.sin(age * 7 + side) * 0.12;
    return turned([arm], { pitch: reach * 1.7 + flutter, roll: side * (-0.12 - reach * 0.5), around: shoulder });
  });
  const parts = [
    ...legs.flat(),
    sheet(0, 0.33, 0.21, 0.25, clothesPainter(look, "shirt")),
    ...arms.flat(),
    sheet(0, 0.575, 0.165, 0.19, facePainter(look)),
  ];
  if (printed >= 1) return { parts, shadow: 0.1 };
  /* Out of the slot, head first. The rest of it is still in there. */
  const inside = (1 - printed) * TALL;
  const isOut = ({ at, size }: Part) => at[2] - size[2] >= inside - 0.02;
  return { parts: moved(turned(moved(parts.filter(isOut), [0, 0, -inside]), { pitch: HANGS }), SLOT) };
}

/* What's left of one. */
export function paperPile(look: number): Model {
  const scraps = Array.from({ length: 9 }, (_, index) => {
    const x = (chance(look, index * 3) - 0.5) * 0.46;
    const y = (chance(look, index * 3 + 1) - 0.5) * 0.4;
    const size = 0.07 + chance(look, index * 3 + 2) * 0.09;
    const paint = index === 0 ? facePainter(look) : clothesPainter(look + index, "shirt");
    const lying = box([0, 0, 0], [size, THIN, size * 1.3], PAPER, { paint });
    const flat = turned([lying], { pitch: -1.45 + chance(look, index) * 0.5, yaw: index * 1.7 });
    return moved(flat, [x, y, 0.012 + index * 0.004]);
  });
  return { parts: scraps.flat(), shadow: 0.2 };
}

/* ---------- the copier ---------- */

export interface CopierState {
  isPluggedIn: boolean;
  /* 0 to 1, or null while it's waiting. */
  progress: number | null;
  look: number;
  time: number;
}

const PANEL: Vector = [0.13, 0.17, 0.57];

export function copier({ isPluggedIn, progress, look, time }: CopierState): Model {
  const isPrinting = progress !== null;
  const shake = isPrinting ? Math.sin(time * 46) * 0.003 : 0;
  const frontPainter: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isSlot = down > 0.1 && down < 0.2 && across > 0.1 && across < 0.9;
    if (isSlot) return isPrinting ? { color: SCANNER, brightness: 0.55, glows: true } : { color: DARK, brightness: 1 };
    const isDrawer = (down * 4) % 1 < 0.05 && down > 0.3;
    if (isDrawer) return { color: DARK, brightness: 0.8 };
    const isWorn = chance(8, Math.floor(across * 9) + Math.floor(down * 9) * 11) < 0.12;
    return isWorn ? { color: PLASTIC, brightness: 0.6 } : null;
  };
  /* The lamp under the lid goes from one side to the other. */
  const lidPainter: Painter = (face, across) => {
    if (!isPrinting || face === "top" || face === "bottom") return null;
    const lamp = Math.abs(((time * 0.7) % 2) - 1);
    const isClose = Math.abs(across - lamp) < 0.16;
    return isClose ? { color: SCANNER, brightness: 1, glows: true } : { color: SCANNER, brightness: 0.25, glows: true };
  };
  const lamp = isPluggedIn ? 0.6 + Math.sin(time * 2.4) * 0.3 : 0;
  const parts = [
    box([shake, 0, 0], [0.46, 0.34, 0.5], PLASTIC, { paint: frontPainter }),
    box([shake, -0.01, 0.5], [0.44, 0.31, 0.018], DARK, { paint: lidPainter }),
    box([shake, -0.01, 0.518], [0.46, 0.33, 0.05], PLASTIC),
    box([shake, 0.24, 0.36], [0.3, 0.16, 0.012], PLASTIC),
    ball(PANEL, 0.009, isPluggedIn ? STANDBY : DARK, { glow: lamp }),
  ];
  if (progress === null) return { parts, shadow: 0.34 };
  const person = paperPerson({ look, age: time, walking: 0, reach: 0, printed: progress, isPinned: true });
  return { parts: [...parts, ...person.parts], shadow: 0.34 };
}

/* ---------- cables ---------- */

const CABLE = 0.014;

/* Three of them next to each other, from one side of the tile to another. The front is where they go. */
export function floorCable(bend: "straight" | "left" | "right" | "end"): Model {
  const parts = CABLES.flatMap((color, index) => {
    const beside = (index - 1) * 0.045;
    const from: Vector = [beside, bend === "end" ? 0 : -0.5, CABLE];
    const middle: Vector = [beside + (chance(4, index) - 0.5) * 0.07, 0, CABLE];
    const isStraight = bend === "straight" || bend === "end";
    const side = bend === "right" ? 1 : -1;
    const to: Vector = isStraight ? [beside, 0.5, CABLE] : [side * 0.5, -beside * side, CABLE];
    const last = isStraight ? middle : ([beside, -beside * side, CABLE] as Vector);
    if (bend === "end") return [tube(from, to, CABLE, color)];
    return [tube(from, last, CABLE, color), tube(last, to, CABLE, color)];
  });
  return { parts };
}

/* Out of the top of the servers, down on every side, and away. */
export function stackCables(): Model {
  const parts = Array.from({ length: 12 }, (_, index) => {
    const side = Math.floor(index / 3) * (Math.PI / 2);
    const beside = ((index % 3) - 1) * 0.42 + (chance(7, index) - 0.5) * 0.2;
    const place = (out: number, height: number): Vector => {
      return [Math.cos(side) * out - Math.sin(side) * beside, Math.sin(side) * out + Math.cos(side) * beside, height];
    };
    const color = CABLES[index % CABLES.length];
    const top = 1.9 + chance(7, index + 20) * 0.6;
    const knee = 0.5 + chance(7, index + 40) * 0.5;
    return [
      tube(place(1.02, top), place(1.1, knee), 0.022, color),
      tube(place(1.1, knee), place(1.16, 0.02), 0.022, color),
      tube(place(1.16, 0.02), place(1.55, 0.02), 0.022, color),
    ];
  });
  return { parts: parts.flat() };
}
