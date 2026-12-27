/* What the club has left down here: posters, arrows to the room, labels on the servers, and the 3D printer. */

import type { Poster, PosterPicture } from "./clubConfig";
import { isOnLatin, shapeOfLatin } from "./latin";
import { box, moved, tube, turned, type Model, type Painter, type Part, type Skin } from "./model";
import type { Color } from "./screen";

const PAPER: Color = [202, 198, 182];
const SHADED_PAPER: Color = [146, 142, 128];
const INK: Color = [34, 32, 36];
const TAPE: Color = [176, 168, 128];
const COLORS: Record<Poster["color"], Color> = {
  red: [164, 48, 42],
  blue: [48, 84, 140],
  green: [46, 112, 74],
  yellow: [186, 138, 40],
};

const ink = (color: Color, brightness = 1): Skin => ({ color, brightness });

/* Nothing is ever wider than this share of the paper. */
const WIDEST = 0.9;

/* A line of text with its middle at x 0.5. top is where it starts and size is its height, as shares of the paper. */
function isOnLine(text: string, x: number, y: number, top: number, size: number, stretch: number): boolean {
  const width = Math.min(WIDEST, shapeOfLatin(text) * size * stretch);
  return isOnLatin(text, (x - 0.5) / width + 0.5, (y - top) / size);
}

/* ---------- posters ---------- */

const POSTER = { wide: 0.48, high: 0.66 };

/* x and y run from -1 to 1. */
const PICTURES: Record<PosterPicture, (x: number, y: number) => boolean> = {
  branches: (x, y) => {
    const isMain = Math.abs(x + 0.35) < 0.07;
    const isSide = x > -0.35 && x < 0.4 && Math.abs(y - (x > 0.1 ? 0 : 0.6 - (x + 0.35) * 1.3)) < 0.08;
    const isDot = [[-0.35, -0.75], [-0.35, 0.65], [0.45, 0]].some(([atX, atY]) => Math.hypot(x - atX, y - atY) < 0.2);
    return isMain || isSide || isDot;
  },
  dice: (x, y) => {
    const isEdge = Math.max(Math.abs(x), Math.abs(y)) < 0.8 && Math.max(Math.abs(x), Math.abs(y)) > 0.68;
    const isDot = [-0.35, 0, 0.35].some((place) => Math.hypot(x - place, y - place) < 0.13);
    return isEdge || isDot || Math.hypot(x - 0.35, y + 0.35) < 0.13 || Math.hypot(x + 0.35, y - 0.35) < 0.13;
  },
  film: (x, y) => {
    const isHole = Math.abs(Math.abs(y) - 0.62) < 0.1 && Math.abs(((x * 3 + 9) % 1) - 0.5) < 0.25;
    const isStrip = Math.abs(y) < 0.8 && Math.abs(x) < 0.95 && Math.abs(y) > 0.42;
    return (isStrip && !isHole) || (Math.abs(y) < 0.42 && Math.abs(((x * 1.5 + 9) % 1) - 0.5) > 0.44);
  },
  target: (x, y) => {
    const away = Math.hypot(x, y);
    const isCross = Math.min(Math.abs(x), Math.abs(y)) < 0.05 && away > 0.3 && away < 0.95;
    return Math.abs(away - 0.62) < 0.08 || away < 0.1 || isCross;
  },
  server: (x, y) => {
    if (Math.abs(x) > 0.85 || Math.abs(y) > 0.8) return false;
    const inUnit = ((y + 0.8) / 0.54) % 1;
    const isLamp = Math.abs(x - 0.6) < 0.08 && Math.abs(inUnit - 0.5) < 0.16;
    const isSlot = x < 0.3 && x > -0.7 && Math.abs(inUnit - 0.5) < 0.08;
    return inUnit < 0.84 && !isLamp && !isSlot;
  },
  question: (x, y) => isOnLatin("?", x * 0.8 + 0.5, y * 0.5 + 0.5),
};

const posterPainter = ({ title, below, picture, color }: Poster): Painter => (face, across, down) => {
  if (face !== "front") return null;
  const stretch = POSTER.high / POSTER.wide;
  const isBand = down < 0.36;
  /* It has hung there for a while. */
  const isFaded = (Math.sin(across * 9 + down * 4) + Math.sin(down * 23 - across * 5)) * 0.04;
  if (isBand) {
    const isTitle = title.some((text, line) => isOnLine(text, across, down, 0.045 + line * 0.155, 0.118, stretch));
    return isTitle ? ink(PAPER, 1 + isFaded) : ink(COLORS[color], 0.95 + isFaded);
  }
  if (isOnLine(below, across, down, 0.85, 0.105, stretch)) return ink(INK);
  const x = (across - 0.5) / 0.3;
  const y = (down - 0.595) / (0.3 / stretch);
  const isPicture = Math.abs(x) < 1 && Math.abs(y) < 1 && PICTURES[picture](x, y);
  return isPicture ? ink(COLORS[color], 0.9 + isFaded) : ink(PAPER, 0.94 + isFaded);
};

/* It's damp down here, so one of the lower corners has come off the wall. */
function curledCorner(x: number, isLeft: boolean, size: number): Part[] {
  const corner = box([0, 0, 0], [size, 0.004, size * 0.8], SHADED_PAPER);
  const side = isLeft ? 1 : -1;
  return moved(turned([corner], { yaw: side * 0.55, pitch: 0.35 }), [x + side * size * 0.4, 0.012, 0.002]);
}

/* A bit crooked, with tape on two corners. */
export function poster(which: Poster, variant: number): Model {
  const { wide, high } = POSTER;
  const paper = [
    box([0, 0, 0], [wide, 0.006, high], PAPER, { paint: posterPainter(which) }),
    box([-wide / 2 + 0.02, 0.005, high - 0.02], [0.07, 0.003, 0.026], TAPE),
    box([wide / 2 - 0.02, 0.005, high - 0.02], [0.07, 0.003, 0.026], TAPE),
  ];
  const isLeft = variant % 2 === 0;
  const parts = [...paper, ...curledCorner(isLeft ? -wide / 2 : wide / 2, isLeft, 0.07)];
  return { parts: turned(parts, { roll: (variant % 5 - 2) * 0.022, around: [0, 0, high] }) };
}

/* ---------- arrows to the room ---------- */

export type ArrowWay = "left" | "right" | "down";

const ARROW = { wide: 0.4, high: 0.17 };

/* x and y run from -1 to 1, and the arrow looks to the right. */
const isOnArrow = (x: number, y: number): boolean => {
  const isShaft = x > -0.9 && x < 0.2 && Math.abs(y) < 0.22;
  const isHead = x >= 0.1 && x < 0.9 && Math.abs(y) < (0.9 - x) * 0.95;
  return isShaft || isHead;
};

/* Printed on paper, and it always says the same. Whoever follows them ends up at the lift. */
export function arrowSign(way: ArrowWay, variant: number): Model {
  const paint: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isText = isOnLatin("ISW", (across - 0.07) / 0.42, (down - 0.24) / 0.54);
    const x = (across - 0.77) / 0.17;
    const y = (down - 0.5) / 0.36;
    const turnedX = { left: -x, right: x, down: y }[way];
    const turnedY = way === "down" ? x : y;
    const isArrow = isOnArrow(turnedX, turnedY);
    return isText || isArrow ? ink(COLORS.green, 0.95) : ink(PAPER, 0.95);
  };
  const paper = box([0, 0, 0], [ARROW.wide, 0.005, ARROW.high], PAPER, { paint });
  const isLeft = variant % 2 === 1;
  const corner = curledCorner(isLeft ? -ARROW.wide / 2 : ARROW.wide / 2, isLeft, 0.035);
  return { parts: turned([paper, ...corner], { roll: (variant % 5 - 2) * 0.03 }) };
}

/* ---------- a label on a server ---------- */

const LAMP: Color = [96, 226, 128];
const PLATE: Color = [28, 30, 34];

/* A strip from a label printer, a small display, and a lamp that blinks faster while it answers. */
export function serverLabel(host: string, time: number, isAnswering: boolean): Model {
  const text = host.toUpperCase().replace(/[^A-Z0-9 ]/g, " ");
  const paint: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const width = Math.min(0.95, (shapeOfLatin(text) * 0.76 * 0.09) / 0.48);
    const isText = isOnLatin(text, (across - 0.5) / width + 0.5, (down - 0.12) / 0.76);
    return isText ? ink(INK) : ink(PAPER, 0.95);
  };
  const screen: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const line = Math.floor(down * 4);
    const length = isAnswering ? ((time * 3 + line * 0.37) % 1) * 0.9 : 0.2 + ((line * 37) % 50) / 100;
    const isOn = across > 0.06 && across < length && (down * 4) % 1 > 0.35;
    return { color: isOn ? LAMP : PLATE, brightness: isOn ? 0.7 : 0.5, glows: true };
  };
  const isOn = Math.sin(time * (isAnswering ? 16 : 2.6)) > -0.3;
  const parts = [
    box([0, 0, 0], [0.54, 0.02, 0.26], PLATE),
    box([0, 0.011, 0.155], [0.48, 0.003, 0.09], PAPER, { paint }),
    box([-0.05, 0.011, 0.02], [0.36, 0.003, 0.115], PLATE, { paint: screen }),
    box([0.2, 0.011, 0.06], [0.028, 0.008, 0.028], LAMP, { glow: isOn ? 0.95 : 0.12 }),
  ];
  return { parts };
}

/* ---------- the 3D printer ---------- */

const FRAME: Color = [150, 152, 154];
const DARK: Color = [44, 46, 50];
const PLASTIC: Color = [24, 24, 27];
const STAND: Color = [96, 88, 74];
const SPOOLS: Color[] = [[24, 24, 27], [24, 24, 27], [150, 60, 48]];

/* progress runs from 0 to 1, and it's null when nothing is being printed. The bed slides, the head runs along
   the bar, and what comes out of it grows. */
export function printer(progress: number | null, time: number): Model {
  const isPrinting = progress !== null && progress < 1;
  const grown = progress ?? 0;
  const top = 0.46;
  const bar = top + 0.09 + grown * 0.12;
  const headX = isPrinting ? Math.sin(time * 7.3) * 0.09 : 0.15;
  const bedY = isPrinting ? Math.sin(time * 4.1) * 0.045 : 0;
  const drawers: Painter = (face, _, down) => {
    return face === "front" && (down * 3) % 1 < 0.08 ? { color: DARK, brightness: 0.7 } : null;
  };
  const parts: Part[] = [
    box([0, 0, 0], [0.52, 0.34, top], STAND, { paint: drawers }),
    box([0, 0, top], [0.42, 0.3, 0.035], DARK),
    box([0, bedY, top + 0.04], [0.28, 0.22, 0.012], [90, 84, 60]),
    box([-0.2, -0.03, top + 0.03], [0.03, 0.04, 0.4], FRAME),
    box([0.2, -0.03, top + 0.03], [0.03, 0.04, 0.4], FRAME),
    box([0, -0.03, top + 0.42], [0.43, 0.04, 0.025], FRAME),
    box([0, -0.03, bar], [0.4, 0.03, 0.026], FRAME),
    box([headX, 0.005, bar - 0.022], [0.055, 0.05, 0.075], [186, 188, 190]),
    tube([headX, 0.01, bar - 0.034], [headX, 0.01, bar - 0.022], 0.005, [190, 150, 90], { endRadius: 0.012 }),
    box([0.14, 0.145, top + 0.036], [0.09, 0.012, 0.05], [80, 170, 190], { glow: isPrinting ? 0.8 : 0.35 }),
  ];
  SPOOLS.forEach((color, index) => {
    const x = -0.12 + index * 0.12;
    parts.push(tube([x - 0.03, -0.12, top + 0.51], [x + 0.03, -0.12, top + 0.51], 0.062, color));
  });
  if (grown > 0.02) {
    const height = 0.012 + grown * 0.085;
    parts.push(...moved([box([0, 0, 0], [0.12, 0.09, height], PLASTIC)], [0, bedY + 0.01, top + 0.052]));
    parts.push(box([0.035, bedY + 0.01, top + 0.052 + height], [0.03, 0.05, 0.006], PLASTIC));
  }
  return { parts, shadow: 0.36 };
}
