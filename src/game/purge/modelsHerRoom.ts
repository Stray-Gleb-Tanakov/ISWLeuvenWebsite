/* 3D models of what stands in ISW-Chan's room: her laptop and its plug, fairy lights, a beanbag nobody sits in, and
   somebody else's cat. */

import { portraitAt, type Mood } from "./chanScreen";
import { clock, laptop, line } from "./modelsOffice";
import { handOn } from "./gloves";
import { isOnLatin, shapeOfLatin } from "./latin";
import { ball, box, moved, resized, tube, turned, type Model, type Painter, type Part, type Vector } from "./model";
import type { Color } from "./screen";

const TABLE: Color = [196, 190, 176];
const IRON: Color = [124, 130, 130];
const STEEL: Color = [182, 184, 180];
const WHITE: Color = [224, 222, 214];
const CABLE: Color = [58, 58, 64];
const PAPER: Color = [214, 210, 194];
const INK: Color = [74, 72, 76];
const FRAME: Color = [120, 84, 52];
const PINK: Color = [214, 120, 168];
const DEEP_PINK: Color = [168, 82, 126];

/* ---------- the table ---------- */

export const TABLE_HEIGHT = 0.36;

/* The kind that folds, from the storage room. One afternoon was the plan. */
export function foldingTable(): Model {
  const legs = [-0.46, 0.46].flatMap((x) => [
    tube([x, -0.13, 0], [x, 0.12, 0.33], 0.009, IRON),
    tube([x, 0.13, 0], [x, -0.12, 0.33], 0.009, IRON),
    tube([x, -0.13, 0.008], [x, 0.13, 0.008], 0.007, IRON),
  ]);
  const parts = [
    ...legs,
    tube([-0.46, 0, 0.165], [0.46, 0, 0.165], 0.007, IRON),
    box([0, 0, 0.332], [1.15, 0.34, 0.012], IRON),
    box([0, 0, 0.342], [1.17, 0.36, 0.018], TABLE),
  ];
  return { parts, shadow: 0.42 };
}

/* 412 answers, and a string around them. The ones on the floor didn't fit any more. */
export function pileOfAnswers(): Model {
  const sheets: Painter = (face, across, down) => {
    if (face === "top") {
      const isLine = (down * 11) % 1 < 0.3 && across > 0.12 && across < 0.3 + ((Math.floor(down * 11) * 7) % 6) / 10;
      return isLine ? { color: INK, brightness: 0.8 } : null;
    }
    return (down * 26) % 1 < 0.3 ? { color: PAPER, brightness: 0.62 } : null;
  };
  const parts = [
    box([0, 0, 0], [0.17, 0.23, 0.13], PAPER, { paint: sheets }),
    ...turned([box([0, 0, 0.13], [0.17, 0.23, 0.09], PAPER, { paint: sheets })], { yaw: 0.14 }),
    box([0, 0, 0], [0.176, 0.008, 0.222], PINK),
  ];
  return { parts, shadow: 0.16 };
}

/* ---------- the laptop ---------- */

/* her: ISW-Chan. off: no power. starting and helper: the program it was in 2019. */
export type LaptopScreen =
  | { shows: "her"; mood: Mood }
  | { shows: "off" | "starting" }
  | { shows: "helper"; answers: number };

const EDGE = 0.05;
const PAGE: Color = [206, 214, 224];
const BAR: Color = [44, 86, 156];
const TEXT: Color = [34, 42, 60];

function isWritten(text: string, across: number, down: number, left: number, top: number, high: number): boolean {
  /* The screen is half as wide again as it's high. */
  const wide = (shapeOfLatin(text) * high) / 1.5;
  return isOnLatin(text, (across - left) / wide, (down - top) / high);
}

function helperPage(across: number, down: number, answers: number): Color {
  if (down < 0.2) return BAR;
  /* Only as much as can be read from the other end of the table. */
  const isText =
    isWritten("HELLO", across, down, 0.1, 0.3, 0.28) || isWritten(`${answers}`, across, down, 0.1, 0.66, 0.28);
  return isText ? TEXT : PAGE;
}

const screenOf = (screen: LaptopScreen): Painter => (face, across, down) => {
  const x = (across - EDGE) / (1 - EDGE * 2);
  const y = (down - EDGE) / (1 - EDGE * 2);
  if (face !== "front" || x < 0 || x >= 1 || y < 0 || y >= 1) return null;
  if (screen.shows === "her") return { color: portraitAt(screen.mood, x, y), brightness: 0.86, glows: true };
  if (screen.shows === "helper") return { color: helperPage(x, y, screen.answers), brightness: 0.72, glows: true };
  /* A cursor, and nothing else yet. */
  const isCursor = screen.shows === "starting" && x > 0.06 && x < 0.12 && y > 0.08 && y < 0.17;
  return isCursor ? { color: PAGE, brightness: 0.7, glows: true } : { color: [12, 12, 15], brightness: 1 };
};

export const herLaptop = (screen: LaptopScreen): Model => laptop(false, screenOf(screen));

/* ---------- the plug ---------- */

const GRIP = 0.034;

/* A socket on the wall with the plug in it. out goes from 0 to 1, and at 1 it lies on the floor. Its foot is the
   middle of the socket. */
export function plugInWall(out: number, isOnFloor: boolean): Model {
  const plate = [
    box([0, 0.006, -0.06], [0.13, 0.012, 0.12], WHITE),
    tube([0, 0.012, 0], [0, 0.004, 0], 0.038, [150, 148, 142]),
    ...[-0.014, 0.014].map((x) => tube([x, 0.0125, 0], [x, 0.01, 0], 0.005, [24, 24, 28])),
  ];
  if (isOnFloor) {
    const end: Vector = [-0.1, 0.26, -0.13];
    const cable = line([end, [-0.2, 0.2, -0.148], [-0.26, 0.07, -0.148], [-0.4, 0.03, -0.148]], 0.009, CABLE);
    return { parts: [...plate, ...cable, ...moved(turned(plug(), { yaw: 0.7, pitch: 0.1 }), end)] };
  }
  const at: Vector = [0, 0.014 + out * 0.045, 0];
  const cable = line(
    [
      [at[0], at[1] + 0.075, 0],
      [-0.03, 0.13 + out * 0.03, -0.05],
      [-0.12, 0.1, -0.135],
      [-0.26, 0.05, -0.148],
      [-0.4, 0.03, -0.148],
    ],
    0.009,
    CABLE,
  );
  return { parts: [...plate, ...cable, ...moved(plug(), at)] };
}

/* Its pins look into the wall. */
function plug(): Part[] {
  return [
    ...[-0.014, 0.014].map((x) => tube([x, -0.03, 0], [x, 0.004, 0], 0.0042, STEEL)),
    tube([0, 0, 0], [0, 0.03, 0], 0.031, WHITE),
    tube([0, 0.03, 0], [0, 0.066, 0], 0.029, WHITE, { endRadius: 0.014 }),
    tube([0, 0.06, 0], [0, 0.085, 0], 0.012, CABLE, { endRadius: 0.009 }),
  ];
}

/* The player's own hand around it. Its front looks into the wall, so what's a left hand here is a right one on the
   screen. shake is how much it slips, from -1 to 1. */
export function handAtPlug(out: number, shake: number, hasSuit: boolean): Model {
  const at: Vector = [0, 0, 0];
  const grip = { at, turn: { pitch: -Math.PI / 2, roll: 0.35 }, thickness: GRIP, isLeft: true };
  const holds = (parts: Part[]) => moved(parts, [shake * 0.004, -0.052 - out * 0.045, shake * 0.003]);
  return { parts: handOn(grip, [-0.3, -0.62, 0.02], hasSuit, holds) };
}

/* ---------- on the walls ---------- */

const BULBS: Color[] = [
  [255, 206, 132],
  [255, 150, 196],
  [255, 224, 170],
];
const BULBS_PER_TILE = 11;

/* A string of small lamps that hangs down a bit between its nails. They get brighter and darker slowly, and never
   all at once. Its foot is the height of the nails. */
export function fairyLights(width: number, isOn: boolean, time: number): Model {
  const count = Math.round(width * BULBS_PER_TILE);
  const nails = Math.max(2, Math.round(width / 0.75));
  const spots = Array.from({ length: count + 1 }, (_, index): Vector => {
    const share = index / count;
    const between = (share * nails) % 1;
    return [(share - 0.5) * width, 0.02, -Math.sin(between * Math.PI) * 0.085];
  });
  const lamps = spots.map(([x, y, z], index) => {
    const color = BULBS[index % BULBS.length];
    const glow = isOn ? 0.86 + Math.sin(time * 0.9 + index * 2.4) * 0.2 : 0;
    return ball([x, y, z - 0.014], [0.0105, 0.0105, 0.015], isOn ? color : [92, 88, 84], { glow });
  });
  return { parts: [...line(spots, 0.003, [40, 60, 44]), ...lamps] };
}

/* The one that can never be posted. */
export function framedPoster(): Model {
  const picture: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const x = (across - 0.09) / 0.82;
    const y = (down - 0.07) / 0.86;
    if (x < 0 || x >= 1 || y < 0 || y >= 1) return null;
    return { color: portraitAt("laughing", x, y), brightness: 0.95 };
  };
  return { parts: [box([0, 0.008, 0], [0.32, 0.016, 0.42], FRAME, { paint: picture })] };
}

/* A small one, over the table. */
export const smallClock = (text: string): Model => ({ parts: resized(clock(text).parts, 0.3) });

/* ---------- on the floor ---------- */

/* It still has the shape it had in the shop. */
export function beanbag(): Model {
  const seams: Painter = (_, across) => ((across * 6) % 1 < 0.05 ? { color: DEEP_PINK, brightness: 0.8 } : null);
  const parts = [
    ball([0, 0, 0.1], [0.235, 0.225, 0.105], PINK, { paint: seams }),
    ball([0, -0.07, 0.19], [0.18, 0.135, 0.115], PINK, { paint: seams }),
    ball([0, -0.1, 0.305], [0.022, 0.022, 0.016], DEEP_PINK),
  ];
  return { parts, shadow: 0.26 };
}

const FUR: Color = [202, 122, 58];
const LIGHT_FUR: Color = [232, 196, 150];
const CUSHION: Color = [92, 96, 122];

/* Firewall, asleep. She came in through a vent, and she isn't moving for anybody. */
export function catInBed(time: number): Model {
  const breath = 1 + Math.sin(time * 1.5) * 0.035;
  const rim = Array.from({ length: 14 }, (_, index) => {
    const angle = (index / 14) * Math.PI * 2;
    return ball([Math.cos(angle) * 0.175, Math.sin(angle) * 0.155, 0.035], [0.052, 0.052, 0.038], CUSHION);
  });
  const stripes: Painter = (_, across) => {
    return (across * 9) % 1 < 0.3 ? { color: [150, 82, 40], brightness: 0.95 } : null;
  };
  const tail = Array.from({ length: 9 }, (_, index) => {
    const angle = -0.5 + index * 0.27;
    const color = index > 6 ? LIGHT_FUR : FUR;
    return ball([Math.cos(angle) * 0.118, Math.sin(angle) * 0.1 + 0.012, 0.055], 0.021 - index * 0.0006, color);
  });
  const ear = (x: number) => {
    const tip: Vector = [0.056 + x * 1.35, 0.084, 0.146];
    return tube([0.052 + x, 0.082, 0.112], tip, 0.016, FUR, { endRadius: 0.002 });
  };
  const parts = [
    tube([0, 0, 0], [0, 0, 0.028], 0.165, CUSHION),
    ...rim,
    ball([-0.02, -0.018, 0.075], [0.108, 0.082, 0.056 * breath], FUR, { paint: stripes }),
    ball([-0.075, 0.03, 0.068], [0.05, 0.052, 0.045 * breath], FUR, { paint: stripes }),
    ball([0.055, 0.072, 0.085], [0.045, 0.041, 0.036], FUR),
    ball([0.062, 0.108, 0.075], [0.019, 0.014, 0.012], LIGHT_FUR),
    ear(-0.026),
    ear(0.024),
    ...tail,
  ];
  return { parts, shadow: 0.2 };
}
