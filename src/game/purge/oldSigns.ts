/* The signs on the walls of the first floor: steel plates with enamel on them, and one lamp that still works. */

import { isOnText, shapeOfText } from "./cyrillic";
import type { SignKind } from "./level";
import type { Color } from "./screen";
import { plain, type Paint } from "./walls";
import { paintWindow } from "./paintWindow";

const ENAMEL: Color = [204, 202, 190];
const RED: Color = [170, 42, 36];
const GREEN: Color = [46, 112, 74];
const BLUE: Color = [48, 78, 122];
const BLACK: Color = [20, 20, 22];
const RUST: Color = [112, 62, 36];
const GLOWING_GREEN: Color = [128, 240, 168];

interface Line {
  text: string;
  /* The height of its middle and of its letters, in tiles above the floor. */
  middle: number;
  height: number;
}

interface Sign {
  /* In tiles above the floor, and from the middle of the wall. */
  top: number;
  bottom: number;
  halfWidth: number;
  plate: Color;
  ink: Color;
  lines: Line[];
  /* An arrow under the text that points to the right. */
  arrowAt?: number;
  /* It has its own battery. */
  isLamp?: boolean;
}

/* The window isn't a sign, see windowBelowView.ts. */
const SIGNS: Record<Exclude<SignKind, "window">, Sign> = {
  /* It points at a wall. */
  exit: {
    top: 1.5,
    bottom: 1.14,
    halfWidth: 0.42,
    plate: GREEN,
    ink: GLOWING_GREEN,
    lines: [{ text: "ВЫХОД", middle: 1.39, height: 0.15 }],
    arrowAt: 1.21,
    isLamp: true,
  },
  keepOut: {
    top: 1.32,
    bottom: 0.92,
    halfWidth: 0.4,
    plate: ENAMEL,
    ink: RED,
    lines: [
      { text: "НЕ", middle: 1.22, height: 0.12 },
      { text: "ВХОДИТЬ", middle: 1.04, height: 0.12 },
    ],
  },
  quiet: {
    top: 1.26,
    bottom: 1.02,
    halfWidth: 0.34,
    plate: ENAMEL,
    ink: BLUE,
    lines: [{ text: "ТИШЕ!", middle: 1.14, height: 0.15 }],
  },
  switchRoom: {
    top: 1.3,
    bottom: 1.06,
    halfWidth: 0.44,
    plate: ENAMEL,
    ink: BLACK,
    lines: [{ text: "ЩИТОВАЯ", middle: 1.18, height: 0.14 }],
  },
  floor: {
    top: 1.36,
    bottom: 1.06,
    halfWidth: 0.4,
    plate: BLUE,
    ink: ENAMEL,
    lines: [{ text: "ЭТАЖ 1", middle: 1.21, height: 0.17 }],
  },
  /* Next to the lift: nobody goes in without work clothes. */
  workClothes: {
    top: 1.46,
    bottom: 0.96,
    halfWidth: 0.47,
    plate: ENAMEL,
    ink: RED,
    lines: [
      { text: "БЕЗ", middle: 1.37, height: 0.11 },
      { text: "СПЕЦОДЕЖДЫ", middle: 1.21, height: 0.108 },
      { text: "НЕ ВХОДИТЬ", middle: 1.06, height: 0.108 },
    ],
  },
  secondFloor: {
    top: 1.36,
    bottom: 1.06,
    halfWidth: 0.4,
    plate: RED,
    ink: ENAMEL,
    lines: [{ text: "ЭТАЖ 2", middle: 1.21, height: 0.17 }],
  },
  canteen: {
    top: 1.4,
    bottom: 1.1,
    halfWidth: 0.47,
    plate: BLUE,
    ink: ENAMEL,
    lines: [{ text: "СТОЛОВАЯ", middle: 1.25, height: 0.15 }],
  },
  /* From one to two. Nobody has changed it since. */
  lunchBreak: {
    top: 1.4,
    bottom: 0.94,
    halfWidth: 0.36,
    plate: ENAMEL,
    ink: RED,
    lines: [
      { text: "ОБЕД", middle: 1.27, height: 0.17 },
      { text: "13-14", middle: 1.05, height: 0.12 },
    ],
  },
  dontTouch: {
    top: 1.32,
    bottom: 0.92,
    halfWidth: 0.4,
    plate: ENAMEL,
    ink: BLACK,
    lines: [
      { text: "НЕ", middle: 1.22, height: 0.12 },
      { text: "ТРОГАТЬ", middle: 1.04, height: 0.12 },
    ],
  },
  warm: {
    top: 1.24,
    bottom: 1,
    halfWidth: 0.36,
    plate: ENAMEL,
    ink: RED,
    lines: [{ text: "ТЕПЛО", middle: 1.12, height: 0.14 }],
  },
};

/* Letters on this many tiles of wall are this wide for their height. */
function isOnLine({ text, middle, height }: Line, fromMiddle: number, aboveFloor: number): boolean {
  const width = height * shapeOfText(text) * 0.92;
  return isOnText(text, fromMiddle / width + 0.5, (middle - aboveFloor) / height + 0.5);
}

function isOnArrow(arrowAt: number, fromMiddle: number, aboveFloor: number): boolean {
  const up = Math.abs(aboveFloor - arrowAt);
  const isShaft = up < 0.012 && fromMiddle > -0.2 && fromMiddle < 0.2;
  const isHead = fromMiddle > 0.12 && fromMiddle < 0.21 && Math.abs(up - (0.21 - fromMiddle) * 0.6) < 0.014;
  return isShaft || isHead;
}

/* Null beside the sign. across runs from 0 to 1 over the tile. */
export function paintSign(
  kind: SignKind,
  across: number,
  aboveFloor: number,
  wear: number,
  seed: number,
): Paint | null {
  if (kind === "window") return paintWindow(across, aboveFloor);
  const sign = SIGNS[kind];
  const { top, bottom, halfWidth, plate, ink, lines, arrowAt, isLamp } = sign;
  const fromMiddle = across - 0.5;
  if (Math.abs(fromMiddle) > halfWidth || aboveFloor > top || aboveFloor < bottom) return null;

  const isInk =
    lines.some((line) => isOnLine(line, fromMiddle, aboveFloor)) ||
    (arrowAt !== undefined && isOnArrow(arrowAt, fromMiddle, aboveFloor));
  if (isLamp) {
    if (isInk) return { glyph: "█", color: ink, brightness: 0.95, glows: true };
    return { glyph: "█", color: plate, brightness: 0.4, glows: true };
  }
  const fromEdge = Math.min(halfWidth - Math.abs(fromMiddle), top - aboveFloor, aboveFloor - bottom);
  /* The rust comes in from the edges and from the four screws. */
  const eaten = wear * (0.018 + ((seed >> 3) % 7) * 0.004 + Math.sin(across * 40 + aboveFloor * 31) * 0.01);
  if (fromEdge < eaten) return plain("█", RUST, 0.55);
  if (isInk) return plain("█", ink, 1);
  const isScrew = halfWidth - Math.abs(fromMiddle) < 0.035 && Math.min(top - aboveFloor, aboveFloor - bottom) < 0.03;
  return plain("█", isScrew ? BLACK : plate, 0.92 - wear * 0.14);
}
