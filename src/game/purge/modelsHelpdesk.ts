/* The furniture of the helpdesk: the counter with its window, benches that somebody has bought by the metre,
   phones on the wall, and a machine that still hands out numbers. */

import { baked } from "./bakedPaint";
import { HELPDESK } from "./helpdeskConfig";
import { DESK } from "./helpdeskPlan";
import { isOnLatin, shapeOfLatin } from "./latin";
import { ball, box, moved, tube, turned, type Model, type Painter, type Part, type Vector } from "./model";
import { isOnDigit } from "./pixelDigits";
import type { Color } from "./screen";

const WOOD: Color = [98, 66, 44];
const STEEL: Color = [104, 106, 108];
const GREEN: Color = [40, 62, 52];
const PAPER: Color = [226, 218, 196];
const INK: Color = [30, 28, 34];
const LED: Color = [255, 62, 40];
const LED_OFF: Color = [30, 10, 10];

/* A line of text on a sign: its middle, its top and its height as shares of the sign, which is this wide compared to
   how high it is. */
interface Line {
  text: string;
  x: number;
  top: number;
  high: number;
}

function isOnLine({ text, x, top, high }: Line, across: number, down: number, shape: number): boolean {
  const wide = Math.min(0.94, (shapeOfLatin(text) * high) / shape);
  return isOnLatin(text, (across - x) / wide + 0.5, (down - top) / high);
}

/* Three digits in a row, from 0 to 1. */
function isOnNumber(number: number, across: number, down: number): boolean {
  const place = Math.floor(across * 3);
  if (place < 0 || place > 2) return false;
  const digit = Number(String(number).padStart(3, "0")[place]);
  return isOnDigit(digit, ((across * 3) % 1) / 0.78 - 0.1, down);
}

/* ---------- the counter ---------- */

const WIDE = DESK.to - DESK.from;
const WINDOW = DESK.windowTo - DESK.windowFrom;
const SHUTTER = (WIDE - WINDOW) / 2;

const PANELS = baked((face, across, down) => {
  if (face !== "front") return null;
  const panel = (across * WIDE) % 1;
  const isGap = panel < 0.02 || Math.abs(panel - 0.5) < 0.008;
  const isScuffed = down > 0.7 && Math.sin(across * 310) * Math.sin(down * 60 + across * 90) > 0.45;
  return { color: isScuffed ? [62, 48, 40] : WOOD, brightness: isGap ? 0.4 : 0.8 + Math.sin(across * 900) * 0.03 };
});

const SLATS = baked((face, across, down) => {
  if (face !== "front") return null;
  const slat = (down * 13) % 1;
  const isRust = Math.sin(across * 17 + down * 3) * Math.sin(down * 21 + across * 7) > 0.62;
  return { color: isRust ? [116, 74, 50] : [120, 122, 118], brightness: slat < 0.16 ? 0.3 : 0.55 + slat * 0.25 };
});

const NOTE: Painter = (face, across, down) => {
  if (face !== "front") return null;
  const lines: Line[] = [
    { text: "BACK IN", x: 0.5, top: 0.1, high: 0.36 },
    { text: "5 MIN", x: 0.5, top: 0.55, high: 0.36 },
  ];
  const isText = lines.some((line) => isOnLine(line, across, down, 1.72));
  return { color: isText ? INK : PAPER, brightness: 0.95 };
};

const SIGN_HIGH = HELPDESK.ceiling - HELPDESK.deskCeiling + 0.12;

const SIGN: Painter = (face, across, down) => {
  if (face !== "front") return null;
  const isText = isOnLine({ text: "HELPDESK", x: 0.25, top: 0.2, high: 0.62 }, across, down, WIDE / SIGN_HIGH);
  if (isText) return { color: PAPER, brightness: 1 };
  return { color: GREEN, brightness: 0.8 + Math.sin(across * 40 + down * 9) * 0.05 };
};

const display = (serving: number): Painter => (face, across, down) => {
  if (face !== "front") return null;
  const isFrame = across < 0.04 || across > 0.96 || down < 0.08 || down > 0.92;
  if (isFrame) return { color: [54, 54, 58], brightness: 0.7 };
  const isOn = isOnNumber(serving, (across - 0.12) / 0.78, (down - 0.17) / 0.66);
  return { color: isOn ? LED : LED_OFF, brightness: isOn ? 1.15 : 0.5, glows: true };
};

/* Its middle is the middle of the window, and its front is where the people wait. */
export function helpDesk(serving: number): Model {
  const top = HELPDESK.deskCeiling;
  const parts: Part[] = [
    box([0, 0.02, 0], [WIDE, 0.4, 0.4], WOOD, { paint: PANELS }),
    box([0, 0.06, 0.4], [WIDE, 0.5, 0.03], [132, 96, 62]),
    box([0, 0.24, top - 0.06], [WIDE, 0.03, SIGN_HIGH], GREEN, { paint: SIGN }),
    box([1.75, 0.32, top - 0.12], [1.3, 0.12, 0.42], LED_OFF, { paint: display(serving) }),
  ];
  for (const side of [-1, 1]) {
    const middle = side * (WINDOW / 2 + SHUTTER / 2);
    parts.push(box([middle, 0.215, 0.43], [SHUTTER, 0.03, top - 0.49], STEEL, { paint: SLATS }));
    parts.push(box([side * (WINDOW / 2 + 0.05), 0.12, 0.43], [0.12, 0.24, top - 0.45], STEEL));
  }
  /* A pane that somebody has pushed to the side, with a note on it. */
  parts.push(box([1.02, 0.1, 0.43], [0.02, 0.03, top - 0.45], STEEL));
  parts.push(box([1.22, 0.125, 0.6], [0.5, 0.004, 0.3], PAPER, { paint: NOTE }));
  /* The bell that nobody hears. */
  parts.push(tube([-1.2, 0.2, 0.43], [-1.2, 0.2, 0.44], 0.05, [60, 50, 40]));
  parts.push(ball([-1.2, 0.2, 0.443], [0.044, 0.044, 0.032], [176, 150, 84]));
  /* It stands on the floor in front of the counter, because the counter itself is a part of the level. */
  return { parts: moved(parts, [0, -0.22, 0]) };
}

/* The inside: a button, and the word that everybody has been waiting for. */
export function nextButton(isPressed: boolean): Model {
  const plate: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isText = isOnLine({ text: "NEXT", x: 0.5, top: 0.1, high: 0.26 }, across, down, 0.86);
    return isText ? { color: PAPER, brightness: 1 } : null;
  };
  return {
    parts: [
      box([0, 0, 0], [0.19, 0.03, 0.22], [52, 54, 58], { paint: plate }),
      tube([0, 0.012, 0.075], [0, isPressed ? 0.022 : 0.045, 0.075], 0.045, LED, { glow: isPressed ? 0.3 : 0.75 }),
    ],
  };
}

/* ---------- behind it ---------- */

const MONITOR: Painter = (face, across, down) => {
  if (face !== "front") return null;
  const isEdge = across < 0.07 || across > 0.93 || down < 0.07 || down > 0.93;
  if (isEdge) return { color: [116, 110, 94], brightness: 0.7 };
  const line = Math.floor(down * 9);
  const isText = down > 0.12 && across > 0.12 && across < 0.3 + ((line * 37) % 50) / 100 && (down * 9) % 1 > 0.4;
  return { color: isText ? [110, 236, 140] : [16, 42, 26], brightness: isText ? 0.95 : 0.7, glows: true };
};

/* A desk with a monitor that shows a ticket. The coffee is from 2019. */
export function helpdeskShelf(): Model {
  const mug = tube([0.42, 0.06, 0.42], [0.42, 0.06, 0.52], 0.045, [170, 168, 158], { isOpen: true });
  return {
    parts: [
      box([0, 0, 0.39], [1.5, 0.6, 0.03], [132, 96, 62]),
      box([-0.66, 0, 0], [0.05, 0.54, 0.39], WOOD),
      box([0.66, 0, 0], [0.05, 0.54, 0.39], WOOD),
      box([-0.1, -0.04, 0.42], [0.42, 0.36, 0.34], [128, 122, 104], { paint: MONITOR }),
      box([-0.1, 0.24, 0.42], [0.4, 0.14, 0.025], [116, 110, 94]),
      mug,
      box([0.2, 0.18, 0.42], [0.16, 0.22, 0.012], PAPER),
    ],
    shadow: 0.5,
  };
}

/* ---------- where they sit ---------- */

const PLASTIC: Color[] = [
  [150, 86, 48],
  [138, 80, 46],
  [118, 76, 50],
];
const SEATS = 4;
const APART = 0.56;

const shellPaint = (color: Color, isCracked: boolean): Painter => {
  return baked((face, across, down) => {
    const isCrack = isCracked && face === "front" && Math.abs(across - 0.3 - Math.sin(down * 9) * 0.05) < 0.012;
    if (isCrack) return { color: [20, 16, 14], brightness: 0.6 };
    const isWorn = Math.hypot(across - 0.5, down - 0.5) < 0.32 && Math.sin(across * 60) * Math.sin(down * 47) > 0.2;
    if (!isWorn) return null;
    return { color: [color[0] * 1.12, color[1] * 1.15, color[2] * 1.2], brightness: 1 };
  });
};
const SHELLS = PLASTIC.map((color, index) => shellPaint(color, index === 1));

function shell(look: number): Part[] {
  const color = PLASTIC[look];
  const paint = SHELLS[look];
  const back = box([0, -0.135, 0.2], [0.42, 0.024, 0.215], color, { paint });
  const front = box([0, 0.19, 0.166], [0.42, 0.05, 0.022], color);
  return [
    box([0, 0.03, 0.18], [0.42, 0.32, 0.022], color, { paint }),
    ...turned([back], { pitch: 0.16, around: [0, -0.135, 0.2] }),
    ...turned([front], { pitch: -0.5, around: [0, 0.19, 0.177] }),
    box([-0.205, 0.03, 0.18], [0.02, 0.3, 0.05], color),
    box([0.205, 0.03, 0.18], [0.02, 0.3, 0.05], color),
  ];
}

export function bench(variant: number): Model {
  const half = ((SEATS - 1) * APART) / 2;
  const parts: Part[] = [box([0, -0.02, 0.135], [half * 2 + 0.3, 0.05, 0.035], STEEL)];
  for (const x of [-half * 0.72, half * 0.72]) {
    parts.push(box([x, -0.02, 0.02], [0.04, 0.05, 0.12], STEEL), box([x, 0, 0], [0.045, 0.42, 0.022], STEEL));
  }
  for (let seat = 0; seat < SEATS; seat++) {
    parts.push(...moved(shell((seat + variant) % PLASTIC.length), [seat * APART - half, 0, 0]));
  }
  return { parts, shadow: 0.5 };
}

/* ---------- phones ---------- */

const KEYPAD = baked((face, across, down) => {
  if (face !== "front") return null;
  const [x, y] = [(across - 0.3) / 0.4, (down - 0.5) / 0.38];
  const isInside = x > 0 && x < 1 && y > 0 && y < 1;
  const isKey = isInside && (x * 3) % 1 > 0.25 && (y * 4) % 1 > 0.3;
  return isKey ? { color: [168, 164, 150], brightness: 0.8 } : null;
});

/* The lamp says that somebody is on the line. */
export function wallPhone(isOnLine: boolean): Model {
  return {
    parts: [
      box([0, 0.04, 0.5], [0.17, 0.07, 0.25], [92, 88, 78], { paint: KEYPAD }),
      box([0, 0.09, 0.7], [0.1, 0.05, 0.02], [60, 58, 54]),
      box([0.05, 0.081, 0.665], [0.016, 0.006, 0.016], LED, { glow: isOnLine ? 0.95 : 0 }),
    ],
  };
}

const CORD: Color = [168, 156, 142];

/* Every place is one of the level, compared to where the cord starts. Then the model has to look along y. */
export function cordAlong(points: Vector[]): Model {
  return { parts: points.slice(1).map((point, index) => tube(points[index], point, 0.0105, CORD)) };
}

/* ---------- take a number ---------- */

const ticketMachinePaint: Painter = (face, across, down) => {
  if (face !== "front") return null;
  const lines: Line[] = [
    { text: "TAKE A", x: 0.5, top: 0.12, high: 0.15 },
    { text: "NUMBER", x: 0.5, top: 0.32, high: 0.15 },
  ];
  return lines.some((line) => isOnLine(line, across, down, 0.9)) ? { color: PAPER, brightness: 0.95 } : null;
};

const TONGUE: Painter = (face, across, down) => {
  if (face !== "front") return null;
  const isInk = isOnNumber(HELPDESK.yourNumber, (across - 0.08) / 0.84, (down - 0.4) / 0.45);
  return { color: isInk ? INK : PAPER, brightness: 0.92 };
};

export function ticketMachine(hasTicket: boolean): Model {
  const ticket = turned([box([0, 0.075, 0.385], [0.085, 0.003, 0.1], PAPER, { paint: TONGUE })], {
    pitch: 0.25,
    around: [0, 0.075, 0.48],
  });
  return {
    shadow: 0.16,
    parts: [
      tube([0, 0, 0], [0, 0, 0.03], 0.13, [60, 58, 56]),
      tube([0, 0, 0.03], [0, 0, 0.42], 0.022, STEEL),
      box([0, 0.01, 0.42], [0.2, 0.12, 0.22], [152, 40, 34], { paint: ticketMachinePaint }),
      tube([-0.1, 0.01, 0.6], [0.1, 0.01, 0.6], 0.062, [138, 36, 32]),
      ...(hasTicket ? ticket : []),
    ],
  };
}
