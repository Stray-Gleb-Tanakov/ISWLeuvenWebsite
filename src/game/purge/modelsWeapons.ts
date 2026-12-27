/* What the player fights with, as big as it really is. In metres: x to the right, y ahead, z up, and 0 is where the
   right hand holds it. */

import { baked } from "./bakedPaint";
import { box, moved, tube, turned, ball, type Painter, type Part } from "./model";
import type { Color } from "./screen";

const STEEL: Color = [138, 144, 150];
const BRIGHT: Color = [206, 212, 218];
const DARK: Color = [44, 46, 50];
const RUBBER: Color = [26, 26, 29];
const WOOD: Color = [112, 74, 44];
const RED: Color = [142, 36, 30];
const RUST: Color = [106, 62, 40];
const TAPE: Color = [178, 142, 42];
const LAMP_GREEN: Color = [96, 240, 130];
const LAMP_RED: Color = [255, 60, 50];

/* A number from 0 to 1 that is always the same for the same spot. */
const grain = (across: number, down: number, size: number): number => {
  const value = Math.sin(Math.floor(across * size) * 12.99 + Math.floor(down * size) * 78.23) * 43758.5;
  return value - Math.floor(value);
};

/* Paint that has come off at the edges, and scratches. */
const wear = (paint: Color, below: Color, amount: number): Painter => (_, across, down) => {
  const edge = Math.min(across, 1 - across, down, 1 - down);
  const isOff = grain(across, down, 17) < amount * (edge < 0.07 ? 5 : 0.6);
  const isScratch = Math.abs(Math.sin(across * 9 + down * 31)) < 0.018;
  const color = isOff || isScratch ? below : paint;
  return { color, brightness: 0.92 + grain(across, down, 29) * 0.16 };
};

const everyWear = new Map<string, Painter>();

/* Everything with the same wear shares one picture. */
function worn(paint: Color, below: Color, amount: number): Painter {
  const name = `${paint} ${below} ${amount}`;
  const known = everyWear.get(name) ?? baked(wear(paint, below, amount));
  everyWear.set(name, known);
  return known;
}

/* ---------- the paper cutter ---------- */

const BLADE_LENGTH = 0.66;

const RULER: Painter = baked((face, across, down) => {
  if (face !== "left" && face !== "right") return null;
  const mark = (down * 34) % 1;
  const isMark = mark < 0.24 && across > (Math.floor(down * 34) % 5 === 0 ? 0.62 : 0.8);
  const isStain = Math.sin(down * 7 + 1) * Math.sin(across * 5 + down * 23) > 0.72;
  if (isMark) return { color: DARK, brightness: 0.7 };
  if (isStain) return { color: RUST, brightness: 0.75 };
  return { color: STEEL, brightness: 0.86 + Math.sin(down * 190) * 0.05 };
});

/* The arm of an office guillotine. There's still a ruler on it, and the hinge it was torn off with. */
export function cutter(): Part[] {
  return [
    tube([0, 0, -0.095], [0, 0, 0.085], 0.0215, WOOD, { endRadius: 0.019, paint: worn(WOOD, [64, 42, 28], 0.1) }),
    tube([0, 0, -0.105], [0, 0, -0.09], 0.026, DARK),
    box([0, 0, 0.08], [0.036, 0.07, 0.06], DARK, { paint: worn(DARK, STEEL, 0.12) }),
    tube([-0.022, 0, 0.11], [0.022, 0, 0.11], 0.011, BRIGHT),
    /* The spine is on the near side, and the edge looks away. */
    box([0, -0.012, 0.13], [0.021, 0.036, BLADE_LENGTH], [88, 92, 98], { paint: worn([88, 92, 98], RUST, 0.1) }),
    box([0, 0.045, 0.135], [0.008, 0.09, BLADE_LENGTH - 0.02], STEEL, { paint: RULER }),
    box([0, 0.0935, 0.14], [0.004, 0.012, BLADE_LENGTH - 0.03], BRIGHT),
    /* That's what makes it so heavy at the far end. */
    box([0, 0, 0.12 + BLADE_LENGTH], [0.052, 0.1, 0.085], [70, 74, 80], { paint: worn([70, 74, 80], RUST, 0.16) }),
    tube([-0.045, 0.004, 0.165 + BLADE_LENGTH], [0.045, 0.004, 0.165 + BLADE_LENGTH], 0.021, STEEL),
    tube([-0.052, 0.004, 0.165 + BLADE_LENGTH], [0.052, 0.004, 0.165 + BLADE_LENGTH], 0.011, BRIGHT),
  ];
}

/* ---------- the stapler ---------- */

export interface StaplerState {
  /* How far the lever is pulled up, and how far the rail with the staples is out. From 0 to 1. */
  lever: number;
  rail: number;
  loaded: number;
}

/* For carpets and cables. Cast iron, and somebody has painted it red twice. */
export function stapler({ lever, rail, loaded }: StaplerState): Part[] {
  const enamel = worn(RED, [84, 84, 88], 0.09);
  const slots: Painter = (face, across, down) => {
    if (face !== "left" && face !== "right") return null;
    /* A slit in the side shows what's left in it. */
    const isSlit = down > 0.3 && down < 0.62 && across > 0.12 && across < 0.8;
    if (!isSlit) return null;
    const place = Math.floor(((face === "right" ? 1 - across : across) - 0.2) / 0.1);
    const isStaple = place >= 0 && place < loaded && (across * 10) % 1 > 0.25;
    return { color: isStaple ? BRIGHT : [14, 14, 16], brightness: isStaple ? 1.05 : 0.5 };
  };
  const slide = rail * -0.17;
  const arm = turned(
    [
      box([0, 0.12, 0.112], [0.036, 0.29, 0.022], STEEL, { paint: worn(STEEL, DARK, 0.07) }),
      tube([-0.034, 0.262, 0.125], [0.034, 0.262, 0.125], 0.0155, RUBBER),
    ],
    { pitch: lever * 0.95, around: [0, -0.02, 0.11] },
  );
  return [
    /* The grip. */
    ...turned(
      [box([0, 0, -0.1], [0.036, 0.052, 0.125], RUBBER, { paint: worn(RUBBER, [48, 48, 52], 0.12) })],
      { pitch: 0.2 },
    ),
    tube([0, 0.045, -0.055], [0, 0.085, -0.03], 0.0065, STEEL),
    tube([0, 0.085, -0.03], [0, 0.085, 0.02], 0.0065, STEEL),
    /* The body, and the heavy nose. */
    box([0, 0.12, 0.012], [0.058, 0.36, 0.075], RED, { paint: enamel }),
    box([0, -0.055, 0.02], [0.05, 0.06, 0.085], RED, { paint: enamel }),
    box([0, 0.325, -0.045], [0.066, 0.075, 0.15], [74, 78, 84], { paint: worn([74, 78, 84], RUST, 0.1) }),
    box([0, 0.366, -0.035], [0.05, 0.012, 0.03], [14, 14, 16]),
    tube([-0.04, 0.325, 0.045], [0.04, 0.325, 0.045], 0.013, BRIGHT),
    /* The rail. */
    box([0, 0.12 + slide, -0.032], [0.042, 0.34, 0.044], STEEL, { paint: slots }),
    box([0, -0.058 + slide, -0.03], [0.05, 0.022, 0.052], DARK),
    /* The spring, and the lever that has to be pulled every time. */
    tube([0, 0.05, 0.085], [0, 0.05, 0.11], 0.02, DARK),
    tube([-0.03, -0.02, 0.11], [0.03, -0.02, 0.11], 0.012, BRIGHT),
    ...arm,
  ];
}

/* ---------- the shredder ---------- */

export interface ShredderState {
  loaded: number;
  /* How far the lid is open, how far the cord is out, and how fast the rollers still turn. */
  lid: number;
  cord: number;
  spin: number;
  isLit: boolean;
}

export function shredder({ loaded, lid, cord, spin, isLit }: ShredderState): Part[] {
  const housing: Color = [86, 90, 96];
  const label: Painter = (face, across, down) => {
    const base = worn(housing, [54, 56, 60], 0.05)(face, across, down);
    if (face !== "back") return base;
    /* Towards the player: a switch, a warning, and slits. */
    const isSlit = down > 0.64 && across > 0.1 && across < 0.62 && (down * 17) % 1 < 0.4;
    if (isSlit) return { color: [16, 16, 18], brightness: 0.5 };
    const isSticker = across > 0.08 && across < 0.5 && down > 0.2 && down < 0.5;
    if (!isSticker) return base;
    const isHand = Math.hypot((across - 0.29) * 1.5, down - 0.35) < 0.1 && Math.sin(across * 150) > -0.2;
    return { color: isHand ? [30, 26, 24] : TAPE, brightness: 0.95 };
  };
  const stripes: Painter = (_, across, down) => {
    return { color: Math.floor(across * 9 + down * 1.4) % 2 === 0 ? TAPE : RUBBER, brightness: 0.85 };
  };
  const teeth = Array.from({ length: 9 }, (_, index) => {
    const x = -0.15 + index * 0.0375;
    const turn = spin * 9 + index * 0.7;
    return tube(
      [x, 0.31, 0.13],
      [x + 0.02, 0.31, 0.13],
      0.03 + (Math.sin(turn * 6) > 0 ? 0.004 : 0),
      index % 2 ? STEEL : [98, 102, 108],
    );
  });
  const cartridges = Array.from({ length: loaded }, (_, index) => {
    const x = -0.062 + index * 0.124;
    return [
      box([x, 0.1, 0.17], [0.1, 0.2, 0.05], RUBBER, { paint: worn(RUBBER, [66, 66, 70], 0.06) }),
      box([x, 0.0, 0.18], [0.05, 0.012, 0.03], [60, 120, 170]),
    ];
  }).flat();
  const cover = turned(
    [box([0, 0.1, 0.222], [0.36, 0.26, 0.016], [104, 108, 114], { paint: worn([104, 108, 114], [54, 56, 60], 0.06) })],
    { pitch: lid * -1.35, around: [0, 0.235, 0.22] },
  );
  const cordEnd = -0.03 - cord * 0.3;
  return [
    ...turned([box([0, 0, -0.1], [0.042, 0.056, 0.13], RUBBER)], { pitch: 0.18 }),
    box([0, 0.13, 0.02], [0.4, 0.34, 0.15], housing, { paint: label }),
    box([0, 0.13, 0.165], [0.38, 0.33, 0.012], [40, 42, 46]),
    box([0, 0.312, 0.05], [0.36, 0.03, 0.1], [14, 14, 16]),
    ...teeth,
    box([0, 0.3, 0.018], [0.41, 0.05, 0.03], TAPE, { paint: stripes }),
    ...cartridges,
    ...cover,
    /* The bar for the other hand, across the front. */
    tube([-0.2, 0.25, 0.26], [0.02, 0.25, 0.26], 0.0165, RUBBER),
    tube([-0.2, 0.25, 0.17], [-0.2, 0.25, 0.26], 0.013, STEEL),
    tube([0.02, 0.25, 0.17], [0.02, 0.25, 0.26], 0.013, STEEL),
    /* A cord, like on a chainsaw. */
    tube([0.215, 0.1, 0.09], [0.24, 0.1, 0.09], 0.05, DARK),
    tube([0.24, 0.1, 0.09], [0.24, 0.1 + cordEnd, 0.1], 0.004, BRIGHT),
    tube([0.24, 0.08 + cordEnd, 0.065], [0.24, 0.08 + cordEnd, 0.135], 0.012, RED),
    ball([-0.15, -0.045, 0.14], [0.012, 0.008, 0.012], loaded > 0 && isLit ? LAMP_GREEN : LAMP_RED, { glow: 0.95 }),
  ];
}

/* ---------- the ping cannon ---------- */

export interface CannonState {
  /* From 0 to 1: how much of the charge is there, and how far the can is unscrewed. */
  charge: number;
  open: number;
  isLoaded: boolean;
  time: number;
}

/* A tin can makes a very good antenna. Somebody has taken that idea much too far. */
export function pingCannon({ charge, open, isLoaded, time }: CannonState): Part[] {
  const can: Painter = (_, across, down) => {
    const isRidge = (down * 12) % 1 < 0.28;
    const isLabel = down > 0.2 && down < 0.72;
    if (!isLabel) return { color: BRIGHT, brightness: isRidge ? 0.62 : 0.9 };
    const isText = down > 0.36 && down < 0.56 && (across * 14) % 1 > 0.4 && Math.sin(across * 60) > -0.3;
    return { color: isText ? [214, 204, 180] : [150, 44, 36], brightness: isRidge ? 0.72 : 0.92 };
  };
  const router: Painter = (face, across, down) => {
    if (face !== "back") return worn([52, 66, 78], [30, 36, 42], 0.05)(face, across, down);
    const lamp = Math.floor(across * 7) - 1;
    const isLamp = lamp >= 0 && lamp < 5 && down > 0.3 && down < 0.62 && Math.abs(((across * 7) % 1) - 0.5) < 0.24;
    if (!isLamp) return { color: [52, 66, 78], brightness: 0.8 };
    const isFlickering = isLoaded && (lamp === 0 || Math.sin(time * 6 + lamp * 4) > 0.6);
    const isOn = charge > 0 ? lamp < Math.ceil(charge * 5) : isFlickering;
    return { color: isOn ? [90, 226, 240] : [22, 34, 40], brightness: isOn ? 1.1 : 0.6, glows: isOn };
  };
  const loose = open * 0.16;
  const glow = charge > 0 ? 0.35 + charge * 0.75 : 0.1;
  return [
    ...turned(
      [box([0, 0, -0.1], [0.042, 0.056, 0.13], WOOD, { paint: worn(WOOD, [64, 42, 28], 0.1) })],
      { pitch: 0.18 },
    ),
    box([0, -0.05, -0.005], [0.07, 0.3, 0.05], WOOD, { paint: worn(WOOD, [64, 42, 28], 0.08) }),
    /* The barrel, and the can at the end of it. */
    tube([0, 0.02, 0.085], [0, 0.32, 0.085], 0.062, [70, 74, 80], { paint: worn([70, 74, 80], RUST, 0.08) }),
    ...moved(
      [
        tube([0, 0.3, 0.085], [0, 0.58, 0.085], 0.094, BRIGHT, { isOpen: true, paint: can }),
        tube([0, 0.33, 0.085], [0, 0.36, 0.085], 0.07, [90, 226, 240], { glow }),
        tube([0, 0.42, 0.175], [0, 0.42, 0.215], 0.013, BRIGHT),
      ],
      [0, loose, 0],
    ),
    tube([0, 0.17, 0.085], [0, 0.2, 0.085], 0.069, BRIGHT),
    tube([0, 0.05, 0.085], [0, 0.08, 0.085], 0.069, BRIGHT),
    /* The router on top of it, with everything that belongs to it. */
    box([0, 0.06, 0.15], [0.26, 0.17, 0.05], [52, 66, 78], { paint: router }),
    ...[-0.115, 0.115].map((x) => tube([x, 0.13, 0.2], [x * 1.35, 0.17, 0.39], 0.0095, RUBBER, { endRadius: 0.0075 })),
    /* A car battery, and two cables. */
    box([0, 0.19, -0.055], [0.15, 0.16, 0.1], RUBBER, { paint: worn(RUBBER, [58, 58, 62], 0.07) }),
    tube([-0.045, 0.11, 0.0], [-0.1, 0.05, 0.13], 0.009, LAMP_RED),
    tube([0.045, 0.11, 0.0], [0.1, 0.05, 0.13], 0.009, [40, 40, 46]),
  ];
}

/* ---------- ISWlibur ---------- */

const GOLD: Color = [226, 176, 74];

/* Somebody has put a whole row of blade servers into one sword. */
export function sword(time: number, glow: number): Part[] {
  const units = 7;
  const lights = Array.from({ length: units }, (_, index) => {
    const isBright = Math.sin(time * 3 - index * 0.8) > -0.2;
    const color: Color = isBright ? [255, 130, 210] : [150, 70, 214];
    return box([0, 0, 0.21 + index * 0.095], [0.026, 0.03, 0.075], color, { glow: (isBright ? 0.95 : 0.5) + glow });
  });
  return [
    tube([0, 0, -0.17], [0, 0, 0.11], 0.02, RUBBER),
    ball([0, 0, -0.185], 0.034, GOLD),
    box([0, 0, 0.11], [0.05, 0.36, 0.045], GOLD, { paint: worn(GOLD, [150, 110, 44], 0.08) }),
    box([0, 0, 0.155], [0.02, 0.12, 0.72], STEEL, { paint: worn(STEEL, [100, 106, 112], 0.05) }),
    box([0, 0.066, 0.16], [0.007, 0.018, 0.69], BRIGHT),
    box([0, -0.066, 0.16], [0.007, 0.018, 0.69], BRIGHT),
    ...turned([box([0, 0, 0.862], [0.018, 0.085, 0.085], STEEL)], { pitch: Math.PI / 4, around: [0, 0, 0.875] }),
    ...lights,
    ...[-0.15, 0.15].map((y) => ball([-0.026, y, 0.132], 0.012, LAMP_GREEN, { glow: 0.95 })),
  ];
}
