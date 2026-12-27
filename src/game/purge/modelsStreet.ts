/* 3D models of the street: the bus stop, line 2, the cars, and what hangs beside a front door. */

import { ball, box, moved, tube, type Model, type Painter, type Part, type Vector } from "./model";
import { chance } from "./modelsOffice";
import { isOnDigit } from "./pixelDigits";
import type { Color } from "./screen";

const SNOW: Color = [214, 224, 240];
const BLACK: Color = [20, 20, 24];
const IRON: Color = [112, 120, 130];
const STEEL: Color = [170, 178, 186];
const WOOD: Color = [138, 98, 64];
const PAPER: Color = [214, 212, 200];
const AMBER: Color = [255, 186, 66];
const LAMP_RED: Color = [255, 58, 48];
const LAMP_WHITE: Color = [240, 240, 226];

/* ---------- waiting for line 2 ---------- */

const lineNumber: Painter = (face, across, down) => {
  if (face !== "front" && face !== "back") return null;
  const isTwo = isOnDigit(2, (across - 0.28) / 0.44, (down - 0.14) / 0.72);
  return { color: isTwo ? BLACK : AMBER, brightness: isTwo ? 1 : 0.95, glows: !isTwo };
};
const timetable: Painter = (face, across, down) => {
  if (face !== "front" || across < 0.1 || across > 0.9 || down < 0.08) return null;
  const isInk = (down * 9) % 1 < 0.4 && (across * 5) % 1 < 0.7;
  return isInk ? { color: BLACK, brightness: 1 } : null;
};

/* Small lamps behind glass. They show how many minutes it still takes. */
const minutesPainter = (minutes: number): Painter => (face, across, down) => {
  if (face !== "front") return null;
  const digits = [...String(minutes).padStart(3, " ")];
  const place = (across - 0.08) / 0.28;
  const digit = digits[Math.floor(place)];
  const isDigit = digit !== undefined && digit !== " ";
  const isLit = isDigit && isOnDigit(Number(digit), (place % 1) * 1.25, (down - 0.2) / 0.6);
  return { color: isLit ? AMBER : BLACK, brightness: isLit ? 1.1 : 0.9, glows: isLit };
};

/* The bus comes in this many minutes, and that's true. See busTimes.ts. */
export function busStop(minutes: number): Model {
  const glass: Color = [96, 118, 130];
  const posts = [-1.5, 0.45].flatMap((x) => [-0.4, 0.4].map((y) => tube([x, y, 0], [x, y, 1.52], 0.032, IRON)));
  const slats = [-0.36, -0.28, -0.2].map((y) => box([-0.52, y, 0.34], [1.5, 0.06, 0.025], WOOD));
  const parts = [
    ...posts,
    box([-0.52, 0, 1.52], [2.16, 1.02, 0.06], [92, 104, 118]),
    box([-0.52, 0, 1.58], [2.12, 0.98, 0.09], SNOW),
    box([-0.52, -0.42, 0.2], [1.9, 0.02, 1.2], glass),
    box([-1.5, -0.1, 0.2], [0.02, 0.6, 1.2], glass),
    ...slats,
    ...[-1.1, 0.06].map((x) => box([x, -0.28, 0], [0.05, 0.22, 0.34], IRON)),
    box([-0.9, -0.4, 0.7], [0.42, 0.02, 0.5], PAPER, { paint: timetable }),
    tube([1.2, 0, 0], [1.2, 0, 1.72], 0.03, IRON),
    box([1.2, 0.045, 1.22], [0.46, 0.04, 0.46], AMBER, { paint: lineNumber }),
    box([1.2, 0.045, 0.7], [0.34, 0.03, 0.26], PAPER, { paint: timetable }),
    box([1.2, 0.055, 0.99], [0.44, 0.06, 0.2], BLACK, { paint: minutesPainter(minutes) }),
  ];
  return { parts, shadow: 1 };
}

const BODY = { bottom: 9.25, width: 2.5, length: 8, height: 2.75 };
const STRIDE = 1.375;
/* How far each hip is from the middle, on which side, and which part of the step it's in. */
const HIPS = [
  { along: 3.45, beside: -0.95, phase: 0.5 },
  { along: -3.45, beside: -0.95, phase: 0 },
  { along: 3.45, beside: 0.95, phase: 0 },
  { along: -3.45, beside: 0.95, phase: 0.5 },
];
/* Windows with somebody behind them. */
const TAKEN_SEATS = [1, 2, 4, 6];

const busEnds: Painter = (face, across, down) => {
  const isLamp = down > 0.68 && down < 0.8 && (across < 0.17 || across > 0.83);
  if (face === "back") return isLamp ? { color: LAMP_RED, brightness: 1.1, glows: true } : null;
  if (isLamp) return { color: LAMP_WHITE, brightness: 1.3, glows: true };
  const isWindow = down > 0.2 && down < 0.56 && across > 0.08 && across < 0.92;
  return isWindow ? { color: BLACK, brightness: 1 } : null;
};

const busWindows: Painter = (face, across, down) => {
  if (face === "front" || face === "back") return busEnds(face, across, down);
  if (face !== "left" && face !== "right") return null;
  if (down > 0.62 && down < 0.67) return { color: SNOW, brightness: 0.9 };
  if (down < 0.22 || down > 0.58) return null;
  const inSeat = (across * 9) % 1;
  if (inSeat < 0.12) return null;
  const inWindow = (down - 0.22) / 0.36;
  const isHead = Math.hypot((inSeat - 0.55) / 0.2, (inWindow - 0.45) / 0.28) < 1;
  const isShoulder = inWindow > 0.7 && Math.abs(inSeat - 0.55) < 0.32;
  const isSomebody = TAKEN_SEATS.includes(Math.floor(across * 9)) && (isHead || isShoulder);
  return isSomebody ? { color: BLACK, brightness: 1 } : { color: AMBER, brightness: 0.95, glows: true };
};

/* How high its floor is above the ground. kneels: from 0, on its long legs, to 1. */
const ON_THE_GROUND = 0.3;
export const heightOfBus = (kneels: number): number => BODY.bottom + (ON_THE_GROUND - BODY.bottom) * kneels;

/* Half of its leg is as long as the other half. Standing it's nearly straight, and kneeling the knee is high up
   in the air beside the roof, like on a grasshopper. */
const HALF_LEG = 4.85;

function kneeBetween(hip: Vector, foot: Vector, along: number, beside: number): Vector {
  const [x, y, z] = [0, 1, 2].map((axis) => (hip[axis] + foot[axis]) / 2);
  const half = Math.hypot(foot[0] - hip[0], foot[1] - hip[1], foot[2] - hip[2]) / 2;
  const out = Math.sqrt(Math.max(0, HALF_LEG * HALF_LEG - half * half));
  /* Out to the side, to the end, and up. The more it's folded, the more it points up. */
  const up = Math.max(0, 1 - half / HALF_LEG);
  const way = [Math.sign(beside) * (0.22 + up * 0.3), Math.sign(along) * 0.95 * (1 - up * 0.55), up * 1.15];
  const length = Math.hypot(...way);
  return [x + (way[0] / length) * out, y + (way[1] / length) * out, z + (way[2] / length) * out];
}

/* Half of the time a foot stands still and the bus moves over it. The other half it swings forward. */
function footAt(hip: number, phase: number): { along: number; up: number } {
  if (phase < 0.5) return { along: hip + STRIDE - phase * 4 * STRIDE, up: 0 };
  const swing = (phase - 0.5) * 2;
  return { along: hip - STRIDE + swing * 2 * STRIDE, up: Math.sin(swing * Math.PI) * 1.9 };
}

/* The two halves of the door, and the light behind it. */
function busDoor(isOpen: boolean): Part[] {
  const [y, z] = [2.6, 0.12];
  /* On its right. For somebody in front of it that's on the left. */
  const side = -BODY.width / 2;
  const light = box([side - 0.005, y, z], [0.02, 0.92, 2.1], AMBER, { glow: isOpen ? 1.15 : 0.5 });
  const leaves = [-1, 1].map((half) => {
    const leaf = [side - 0.02, y + half * (isOpen ? 0.44 : 0.23), z] as const;
    return box(leaf, [isOpen ? 0.3 : 0.03, isOpen ? 0.05 : 0.45, 2.1], [84, 92, 108]);
  });
  return [light, ...leaves];
}

const BUS_BLUE: Color = [66, 76, 96];

/* strides counts pairs of steps. */
export function busLegs(strides: number, kneels: number): Part[] {
  const height = heightOfBus(kneels);
  return HIPS.flatMap(({ along, beside, phase }): Part[] => {
    const walking = footAt(along, (phase + strides) % 1);
    /* On its knees the feet stand further apart. */
    const step = walking.along + (Math.sign(along) * 2.2 + along - walking.along) * kneels;
    const foot: Vector = [beside * (1.1 + kneels * 1.5), step, walking.up * (1 - kneels)];
    const hip: Vector = [beside, along, height + 0.1];
    const knee = kneeBetween(hip, [foot[0], foot[1], foot[2] + 0.12], along, beside);
    return [
      tube(hip, knee, 0.26, IRON, { endRadius: 0.2 }),
      ball(knee, 0.27, BUS_BLUE),
      tube(knee, [foot[0], foot[1], foot[2] + 0.12], 0.18, IRON, { endRadius: 0.13 }),
      box(foot, [0.5, 0.8, 0.14], BUS_BLUE),
    ];
  });
}

/* Line 2, on its four long legs. */
export function walkingBus(strides: number, kneels = 0, isOpen = false): Model {
  const body = [
    box([0, 0, 0], [BODY.width, BODY.length, BODY.height], BUS_BLUE, { paint: busWindows }),
    box([0, 0, BODY.height], [BODY.width * 0.94, BODY.length * 0.97, 0.16], SNOW),
    ...busDoor(isOpen),
  ];
  return { parts: [...busLegs(strides, kneels), ...moved(body, [0, 0, heightOfBus(kneels)])] };
}

/* ---------- cars ---------- */

const CAR_COLORS: Color[] = [
  [168, 54, 48],
  [110, 148, 176],
  [206, 170, 82],
  [204, 206, 200],
  [84, 122, 92],
];

const carWindows: Painter = (face, across, down) => {
  if (face === "top" || face === "bottom") return null;
  const isAtSide = face === "left" || face === "right";
  const isPillar = across < 0.07 || across > 0.93 || (isAtSide && Math.abs(across - 0.5) < 0.03);
  if (isPillar || down < 0.1) return null;
  const shine = across - down * 0.3;
  return { color: BLACK, brightness: shine > 0.3 && shine < 0.4 ? 2 : 1.1 };
};

/* Without anybody behind the wheel. */
export function car(color: number): Model {
  const paint = CAR_COLORS[color];
  const wheels = [-0.56, 0.56].flatMap((y) =>
    [-1, 1].flatMap((side) => [
      tube([side * 0.26, y, 0.11], [side * 0.385, y, 0.11], 0.11, BLACK),
      tube([side * 0.386, y, 0.11], [side * 0.392, y, 0.11], 0.055, STEEL),
    ]),
  );
  const lights = [-0.27, 0.27].flatMap((x) => [
    box([x, 0.88, 0.2], [0.15, 0.02, 0.07], LAMP_WHITE, { glow: 1.4 }),
    box([x, -0.88, 0.2], [0.13, 0.02, 0.06], LAMP_RED, { glow: 1 }),
  ]);
  const parts = [
    box([0, 0, 0.09], [0.76, 1.74, 0.2], paint),
    box([0, 0.02, 0.05], [0.7, 1.78, 0.06], [52, 54, 58]),
    box([0, -0.08, 0.29], [0.66, 0.96, 0.2], paint, { paint: carWindows }),
    box([0, -0.08, 0.49], [0.64, 0.92, 0.025], SNOW),
    box([0, 0.875, 0.17], [0.3, 0.02, 0.06], BLACK),
    ...wheels,
    ...lights,
  ];
  return { parts, shadow: 0.7 };
}

/* ---------- in front of a house ---------- */

/* Nine floors of names. The light is on at the third, unless nobody is home. */
export function doorbell(isDark: boolean): Model {
  const names: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const floor = 9 - Math.floor(down * 10);
    const inRow = (down * 10) % 1;
    if (floor < 1 || inRow < 0.25 || inRow > 0.75) return null;
    const isButton = across > 0.1 && across < 0.24;
    const isName = across > 0.34 && across < 0.5 + chance(9, floor) * 0.36;
    if (!isButton && !isName) return null;
    if (floor === 3 && !isDark) return { color: AMBER, brightness: 1.1, glows: true };
    return { color: isButton ? BLACK : PAPER, brightness: 0.9 };
  };
  const parts = [
    tube([0, 0, 0], [0, 0, 0.3], 0.03, IRON),
    box([0, 0, 0.26], [0.46, 0.07, 0.78], [128, 134, 142], { paint: names }),
  ];
  return { parts, shadow: 0.24 };
}

export function frontDoor(): Model {
  const panes: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isPane = down > 0.14 && down < 0.46 && Math.abs(Math.abs(across - 0.5) - 0.23) < 0.17;
    if (isPane) return { color: AMBER, brightness: 0.8, glows: true };
    return Math.abs(across - 0.5) < 0.012 ? { color: BLACK, brightness: 1 } : null;
  };
  const parts = [
    box([0, 0, 0], [1.1, 0.12, 1.2], [112, 88, 70], { paint: panes }),
    box([0, 0.02, 1.2], [1.3, 0.3, 0.08], [128, 126, 122]),
    box([0, 0.1, 1.3], [0.4, 0.06, 0.07], AMBER, { glow: 1 }),
  ];
  return { parts, shadow: 0.6 };
}
