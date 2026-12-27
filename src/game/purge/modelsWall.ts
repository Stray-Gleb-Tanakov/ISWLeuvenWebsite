/* What hangs on the walls of the first floor: the punch clock, the lever in the switch room, the fuse boxes, and the
   radiators that somebody knocks on. */

import { ball, box, moved, tube, turned, type Model, type Painter, type Part, type Vector } from "./model";
import { isOnDigit } from "./pixelDigits";
import type { Color } from "./screen";

const ENAMEL: Color = [86, 112, 102];
const DARK: Color = [30, 32, 36];
const PAPER: Color = [218, 212, 192];
const STEEL: Color = [170, 176, 182];
const IRON: Color = [98, 104, 112];
const RED: Color = [214, 58, 46];
const GREEN: Color = [96, 240, 130];
const AMBER: Color = [255, 190, 92];
const WOOD: Color = [120, 82, 54];
const BRASS: Color = [186, 148, 74];
const PAINT: Color = [168, 164, 150];

/* ---------- the punch clock ---------- */

const RACK_SLOTS = 12;

/* A round clock that has stopped at one minute to twelve. */
const dial: Painter = (face, across, down) => {
  if (face !== "front") return null;
  const x = across - 0.5;
  const y = (down - 0.34) * 1.25;
  const fromMiddle = Math.hypot(x, y);
  if (fromMiddle < 0.34) {
    const isHand = Math.abs(x + 0.01 - y * 0.03) < 0.022 && y < 0.02 && y > -0.27;
    if (isHand || fromMiddle < 0.035) return { color: DARK, brightness: 1 };
    const angle = (Math.atan2(y, x) / (Math.PI * 2)) * 12;
    const isMark = fromMiddle > 0.27 && Math.abs(angle - Math.round(angle)) < 0.12;
    return isMark ? { color: DARK, brightness: 1 } : { color: PAPER, brightness: 1.05 };
  }
  if (fromMiddle < 0.38) return { color: BRASS, brightness: 1 };
  const isSlot = down > 0.8 && down < 0.86 && Math.abs(x) < 0.3;
  return isSlot ? { color: DARK, brightness: 1 } : null;
};

/* waiting: cards that the player has with them. done: cards that are back in the rack. */
export function punchClock(waiting: number, done: number): Model {
  const cards = Array.from({ length: RACK_SLOTS }, (_, slot): Part | null => {
    if (slot >= done) return null;
    const column = slot % 2;
    const row = Math.floor(slot / 2);
    return box([0.23 + column * 0.1, 0.028, 0.92 - row * 0.095], [0.066, 0.008, 0.085], PAPER);
  });
  const rack: Painter = (face, _across, down) => {
    if (face !== "front") return null;
    return (down * 6) % 1 > 0.72 ? { color: WOOD, brightness: 0.55 } : null;
  };
  const lamp = waiting > 0 ? AMBER : done > 0 ? GREEN : IRON;
  const parts = [
    box([-0.05, 0.05, 0.5], [0.3, 0.17, 0.42], ENAMEL, { paint: dial }),
    box([-0.05, 0.06, 0.48], [0.33, 0.2, 0.025], DARK),
    box([-0.05, 0.06, 0.915], [0.33, 0.2, 0.025], DARK),
    ball([0.075, 0.14, 0.545], 0.014, lamp, { glow: waiting > 0 ? 1.2 : 0.6 }),
    tube([-0.2, 0.05, 0.7], [-0.25, 0.08, 0.62], 0.012, STEEL),
    box([0.28, 0.0, 0.42], [0.24, 0.03, 0.62], WOOD, { paint: rack }),
    ...cards.filter((card) => card !== null),
  ];
  return { parts };
}

/* ---------- the switch room ---------- */

/* The letters А and Б, five wide and seven high. */
const LETTERS = {
  A: [".111.", "1...1", "1...1", "11111", "1...1", "1...1", "1...1"],
  B: ["11111", "1....", "1....", "1111.", "1...1", "1...1", "1111."],
};

const isOnLetter = (letter: "A" | "B", x: number, y: number) => {
  if (x < 0 || x >= 1 || y < 0 || y >= 1) return false;
  return LETTERS[letter][Math.floor(y * 7)][Math.floor(x * 5)] === "1";
};

/* up: how far the lever is on its way from wing A, 0, to wing B, 1. Half is the middle, where it has been for
   years. */
/* The two wings of the first floor, or one number. */
function isOnLeverSign(across: number, down: number, breaker: number | undefined): boolean {
  if (breaker !== undefined) return isOnDigit(breaker, (across - 0.42) / 0.16, (down - 0.08) / 0.24);
  const isFirst = isOnLetter("A", (across - 0.1) / 0.2, (down - 0.1) / 0.24);
  return isFirst || isOnLetter("B", (across - 0.7) / 0.2, (down - 0.1) / 0.24);
}

/* breaker is the number on it, if it's one of the four in the chamber of NEXUS. */
export function lever(up: number, wing: "A" | "B" | null, breaker?: number): Model {
  const plate: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isEdge = across < 0.03 || across > 0.97 || down < 0.03 || down > 0.97;
    if (isEdge) return { color: DARK, brightness: 1 };
    if (isOnLeverSign(across, down, breaker)) return { color: RED, brightness: 1 };
    const isStripe = down > 0.86 && Math.floor((across * 9 + down * 4) % 2) === 0;
    return isStripe ? { color: AMBER, brightness: 0.7 } : null;
  };
  const angle = (up - 0.5) * 2.1;
  const arm = turned(
    [
      box([0, 0, 0], [0.03, 0.02, 0.26], STEEL),
      tube([0, -0.01, 0.27], [0, 0.1, 0.27], 0.026, RED),
      tube([0, -0.02, 0.0], [0, 0.03, 0.0], 0.04, IRON),
    ],
    { roll: angle },
  );
  const lampAt = (side: -1 | 1): Vector => [side * 0.21, 0.06, 0.72];
  const parts = [
    box([0, 0, 0.36], [0.62, 0.08, 0.66], PAINT, { paint: plate }),
    box([0, 0.03, 0.44], [0.05, 0.05, 0.3], DARK),
    ...moved(arm, [0, 0.09, 0.56]),
    ball(lampAt(-1), 0.022, GREEN, { glow: wing === "A" ? 1.3 : 0.05 }),
    ball(lampAt(1), 0.022, GREEN, { glow: wing === "B" ? 1.3 : 0.05 }),
    ...[-0.24, -0.08, 0.08, 0.24].map((x) => tube([x, 0, 1.02], [x, 0, 2.2], 0.018, IRON)),
  ];
  return { parts };
}

/* With power its door is open, and there is a fuse in it. */
export function fuseBox(isOpen: boolean, isEmpty: boolean, wing: "A" | "B", time: number): Model {
  const front: Painter = (face, across, down) => {
    if (face !== "front") return null;
    if (isOnLetter(wing, (across - 0.36) / 0.28, (down - 0.2) / 0.36)) return { color: RED, brightness: 1 };
    const isEdge = across < 0.05 || across > 0.95 || down < 0.04 || down > 0.96;
    return isEdge ? { color: DARK, brightness: 1 } : null;
  };
  const door = box([0.17, 0, 0], [0.34, 0.014, 0.46], PAINT, { paint: front });
  const body = [
    box([0, -0.05, 0.42], [0.36, 0.02, 0.48], DARK),
    ...[-0.175, 0.175].map((x) => box([x, 0, 0.42], [0.012, 0.11, 0.48], PAINT)),
    ...[0.42, 0.89].map((z) => box([0, 0, z], [0.36, 0.11, 0.012], PAINT)),
    tube([0.1, -0.02, 0.9], [0.1, -0.02, 2.2], 0.016, IRON),
  ];
  if (!isOpen) return { parts: [...body, box([0, 0.055, 0.425], [0.34, 0.014, 0.46], PAINT, { paint: front })] };
  const hum = 0.85 + Math.sin(time * 6) * 0.08;
  const fuse = [
    tube([-0.04, 0.0, 0.5], [-0.04, 0.0, 0.53], 0.034, STEEL),
    tube([-0.04, 0.0, 0.53], [-0.04, 0.0, 0.69], 0.03, AMBER, {
      paint: () => ({ color: AMBER, brightness: hum, glows: true }),
    }),
    tube([-0.04, 0.0, 0.69], [-0.04, 0.0, 0.72], 0.034, STEEL),
  ];
  const parts = [
    ...body,
    ...moved(turned([door], { yaw: 1.9 }), [-0.17, 0.05, 0.43]),
    box([0, 0.0, 0.86], [0.2, 0.03, 0.014], AMBER, { glow: isEmpty ? 0.3 : 1.1 }),
    ...(isEmpty ? [] : fuse),
  ];
  return { parts };
}

/* ---------- radiators ---------- */

/* On a pipe that goes up through the ceiling, and down through the floor. */
export function riser(): Model {
  const ribs = Array.from({ length: 7 }, (_, index) => {
    return box([(index - 3) * 0.07 - 0.04, 0, 0.1], [0.05, 0.1, 0.32], PAINT);
  });
  const parts = [
    ...ribs,
    tube([-0.27, 0, 0.14], [0.27, 0, 0.14], 0.018, PAINT),
    tube([-0.27, 0, 0.38], [0.27, 0, 0.38], 0.018, PAINT),
    tube([0.27, -0.01, -0.1], [0.27, -0.01, 2.2], 0.03, PAINT),
    /* Where the paint has come off, because somebody always knocks in the same place. */
    tube([0.27, -0.01, 0.5], [0.27, -0.01, 0.62], 0.032, [150, 92, 60]),
  ];
  return { parts, shadow: 0.24 };
}

