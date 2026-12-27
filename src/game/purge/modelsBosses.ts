/* 3D models of the ones who are too big for an office: Dial-Up, OFF, the technician, and the heap. */

import { createRandom } from "./geometry";
import {
  ball,
  box,
  moved,
  plus,
  resized,
  tube,
  turned,
  type Model,
  type Painter,
  type Part,
  type Vector,
} from "./model";
import { dayShift, type DayShiftPose } from "./modelsDayShift";
import { lunch, type LunchPose } from "./modelsLunch";
import * as robots from "./modelsRobots";
import type { Color } from "./screen";
import type { RobotKind } from "./types";

const BLACK: Color = [18, 19, 22];
const STEEL: Color = [178, 184, 192];
const IRON: Color = [98, 104, 112];
const RED: Color = [255, 58, 48];
const AMBER: Color = [255, 186, 66];
const WHITE_LAMP: Color = [236, 240, 248];

/* ---------- Dial-Up ---------- */

/* ---------- OFF ---------- */

/* It has no colour, because there has never been any light on it. */
const NOTHING: Color = [9, 10, 15];

export function off(mood: "calm" | "stunned" | "striking", lamp: number, age: number): Model {
  const eye = mood === "stunned" ? 0.042 : 0.02;
  const reach = mood === "striking" ? 0.45 : 0.02;
  const sway = Math.sin(age * 0.8) * 0.03;
  const arms = [-1, 1].flatMap((side) => {
    const elbow: Vector = [side * 0.3, reach * 0.4, 0.68 + reach * 0.5];
    const hand: Vector = [side * (0.3 - reach * 0.2), reach, 0.3 + reach * 1.4];
    const fingers = [-2, -1, 0, 1, 2].map((finger) => {
      return tube(hand, plus(hand, [finger * 0.028, reach * 0.35 + 0.01, -0.17]), 0.01, NOTHING, { endRadius: 0.002 });
    });
    return [tube([side * 0.17, 0, 0.98], elbow, 0.035, NOTHING), tube(elbow, hand, 0.024, NOTHING), ...fingers];
  });
  const mouth = [-0.05, -0.025, 0, 0.025, 0.05].map((x) => {
    return ball([sway + x, 0.105, 1.12 + Math.abs(x) * 0.5], 0.011, WHITE_LAMP, { glow: lamp });
  });
  const parts = [
    ball([sway, 0, 1.2], [0.115, 0.105, 0.14], NOTHING),
    ...[-0.048, 0.048].map((x) => ball([sway + x, 0.092, 1.22], eye, WHITE_LAMP, { glow: lamp })),
    ...(mood === "striking" ? mouth : []),
    tube([0, 0, 0.45], [0, 0, 1.02], 0.08, NOTHING, { endRadius: 0.17 }),
    ...[-1, 1].map((side) => tube([side * 0.05, 0, 0.5], [side * 0.08, 0.01, 0], 0.04, NOTHING)),
    ...arms,
  ];
  return { parts };
}

/* ---------- the technician ---------- */

/* One of his legs, through the ceiling of a lift. */
export function technicianLeg(color: Color, lamp: number): Model {
  const parts = [
    tube([0, 0, 1.45], [0, 0, 2.6], 0.085, color),
    ball([0, 0, 1.4], 0.14, IRON),
    box([0, 0.115, 1.35], [0.1, 0.04, 0.09], AMBER, { glow: lamp }),
    tube([0, 0, 0.85], [0, 0, 1.35], 0.07, STEEL),
    ball([0, 0, 0.8], [0.15, 0.15, 0.12], color),
    ...[-0.1, 0.1].map((x) => tube([x, 0, 0.7], [x, 0, 0.92], 0.018, BLACK)),
    tube([0, 0, 0.36], [0, 0, 0.74], 0.055, color, { endRadius: 0.07 }),
    /* It ends in a screwdriver. */
    tube([0, 0, 0.0], [0, 0, 0.38], 0.004, STEEL, { endRadius: 0.05 }),
  ];
  return { parts, shadow: 0.16 };
}

/* What looks in through the hole. */
export function technicianFace(age: number): Model {
  const face: Painter = (side, across, down) => {
    if (side !== "front") return null;
    const isEye = Math.abs(Math.abs(across - 0.5) - 0.24) < 0.13 && down > 0.2 && down < 0.5;
    if (isEye) return { color: AMBER, brightness: 1.1, glows: true };
    const isMouth = down > 0.66 && down < 0.88 && across > 0.18 && across < 0.82;
    if (!isMouth) return null;
    return { color: (across * 16) % 1 > 0.5 ? STEEL : BLACK, brightness: 0.8 };
  };
  const head = turned([box([0, 0, 0], [1, 0.5, 0.6], [86, 84, 80], { paint: face })], {
    roll: Math.sin(age * 0.9) * 0.16,
    pitch: -0.3,
  });
  return { parts: head };
}

/* ---------- the heap ---------- */

const PIECES = 64;
/* These don't come in pieces. */
const PEOPLE: RobotKind[] = ["dayshift", "lunch", "onhold", "copy"];
const MOST_BODIES = 11;
const HIP_HEIGHT = 0.42;
/* So much room does somebody take away from the rest. */
const PIECES_PER_BODY = 4;
const MOST_EYES = 7;
const PARTS_PER_PIECE = 3;
/* Nothing in there sticks out further than this, however big it once was. */
const BIGGEST_PIECE = 0.2;
/* What lies under all the pieces. */
const CORE = 34;

const plain = (color: Color): robots.RobotLook => ({ color, lamp: 0, step: 0, isWalking: false, age: 0 });

/* What a robot of this kind is made of. */
/* Nobody is holding them up any more. */
const LIMP_COLLEAGUE: Omit<DayShiftPose, "look"> = {
  wear: 1,
  lamp: 0.9,
  step: 0.3,
  walking: 0,
  lean: 0.1,
  reach: 1.2,
  raised: 0,
  head: 1.5,
  headTurn: 0.5,
  headTilt: 0.6,
  down: 0,
  twitch: 0,
};

const LIMP_COOK: LunchPose = {
  age: 0,
  step: 0,
  walking: 0,
  open: 0.8,
  reach: 0.5,
  lean: 0.2,
  sag: 0.4,
  spin: 0.3,
  isJammed: true,
  glow: 0,
  down: 0,
};

function partsOf(kind: RobotKind): Part[] {
  switch (kind) {
    case "sweeper":
      return robots.sweeper(plain([150, 158, 170])).parts;
    case "drone":
      return robots.drone(plain([96, 132, 168])).parts;
    case "walker":
      return robots.walker(plain([120, 126, 118])).parts;
    case "printer":
      return robots.printer(plain([196, 190, 172]), false).parts;
    case "courier":
      return robots.courier(plain([150, 112, 66])).parts;
    case "crawler":
      return robots.crawler(plain([74, 82, 92])).parts;
    case "vending":
      return robots.vending(plain([150, 40, 44]), false).parts;
    case "firewall":
      return robots.firewall(plain([186, 86, 58]), true).parts;
    case "projector":
      return robots.projector(plain([206, 206, 198])).parts;
    case "dayshift":
      return dayShift({ ...LIMP_COLLEAGUE, look: 1 }).parts;
    case "copy":
      return dayShift({ ...LIMP_COLLEAGUE, look: 2 }).parts;
    case "onhold":
      return dayShift({ ...LIMP_COLLEAGUE, look: 5 }).parts;
    case "lunch":
      return lunch(LIMP_COOK).parts;
    default:
      return robots.sweeper(plain([132, 128, 122])).parts;
  }
}

type Amounts = [kind: RobotKind, amount: number][];

const entriesOf = (broken: Partial<Record<RobotKind, number>>): Amounts => Object.entries(broken) as Amounts;
const isPerson = (kind: RobotKind): boolean => PEOPLE.includes(kind);

function pickKind(entries: Amounts, random: () => number): RobotKind {
  let left = random() * entries.reduce((sum, [, amount]) => sum + amount, 0);
  for (const [kind, amount] of entries) {
    left -= amount;
    if (left <= 0) return kind;
  }
  return entries[0]?.[0] ?? "sweeper";
}

/* Around the pile, a bit higher every time: like the seeds of a sunflower, so there's never a bald spot. */
const GOLDEN_ANGLE = 2.4;

/* Somebody lying on the pile, face down or up, with the head and the arms hanging over the edge. */
function bodyOnPile(parts: Part[], share: number, index: number, random: () => number): Part[] {
  const around = index * GOLDEN_ANGLE + random() * 0.5;
  const height = 0.1 + share * 0.86;
  const out = 0.66 * Math.sqrt(1 - (share * 0.85) ** 2);
  const limp = moved(parts, [0, 0, -HIP_HEIGHT]);
  const isFaceUp = random() < 0.5;
  const tipped = turned(limp, { yaw: isFaceUp ? Math.PI : 0 });
  /* Forward is down: from nearly flat at the top to nearly upside down at the edge. */
  const hanging = turned(tipped, { pitch: -1.2 - random() * 0.5 - (1 - share) * 0.4 });
  const twisted = turned(hanging, { roll: (random() - 0.5) * 0.9 });
  const facingOut = turned(twisted, { yaw: around - Math.PI / 2 });
  return moved(facingOut, [Math.cos(around) * out * 1.15, Math.sin(around) * out, height]);
}

/* Glued together from what the player broke, so it looks different in every run. Whoever used to be a person is still
   in one piece, and their lamps are what it looks with. */
export function heapParts(broken: Partial<Record<RobotKind, number>>, seed: number): { body: Part[]; eyes: Vector[] } {
  const random = createRandom(seed + 413);
  /* On a dome. share is how far out it lies, from the middle to the edge. */
  const onPile = (share: number): Vector => {
    const around = random() * Math.PI * 2;
    const up = random() ** 1.25 * 1.4;
    const wide = Math.cos(up) * share;
    return [Math.cos(around) * 1.2 * wide, Math.sin(around) * 0.98 * wide, 0.12 + Math.sin(up) * 1.32 * share];
  };
  const throwAround = (parts: Part[]) => {
    return turned(parts, { yaw: random() * 6.3, pitch: random() * 3 - 1.5, roll: random() * 3 - 1.5 });
  };
  const body: Part[] = [ball([0, 0, 0.1], [0.36, 0.3, 0.55], [16, 15, 15])];
  for (let lump = 0; lump < CORE; lump++) {
    const size: Vector = [0.2 + random() * 0.16, 0.14 + random() * 0.14, 0.07 + random() * 0.12];
    const grey = 26 + random() * 30;
    const [x, y, z] = onPile(0.62);
    const lumpAt: Vector = lump < CORE / 2 ? [x, y, z * 0.35] : [x, y, z];
    body.push(...moved(throwAround([box([0, 0, -size[2] / 2], size, [grey, grey * 0.95, grey * 0.9])]), lumpAt));
  }

  const people = entriesOf(broken).filter(([kind]) => isPerson(kind));
  const bodies = Math.min(MOST_BODIES, people.reduce((sum, [, amount]) => sum + amount, 0));
  for (let person = 0; person < bodies; person++) {
    const share = bodies > 1 ? person / (bodies - 1) : 1;
    body.push(...bodyOnPile(partsOf(pickKind(people, random)), share, person, random));
  }

  const things = entriesOf(broken).filter(([kind]) => !isPerson(kind));
  const pieces = PIECES - bodies * PIECES_PER_BODY;
  for (let piece = 0; piece < pieces; piece++) {
    const all = partsOf(pickKind(things, random)).filter(({ size }) => Math.max(...size) > 0.05);
    const first = Math.floor(random() * all.length);
    const some = Array.from({ length: PARTS_PER_PIECE }, (_, index) => all[(first + index) % all.length]);
    const middle = some[0].at;
    const loose = moved(some, [-middle[0], -middle[1], -middle[2]]);
    const biggest = Math.max(...some.flatMap(({ size }) => [...size]));
    const fitting = resized(loose, Math.min(1, BIGGEST_PIECE / biggest));
    body.push(...moved(throwAround(fitting), onPile(0.8 + random() * 0.12)));
  }
  const eyes = Array.from({ length: Math.max(0, MOST_EYES - bodies) }, () => onPile(0.95));
  return { body, eyes: eyes.map(([x, y, z]): Vector => [x, Math.abs(y), z]) };
}

export function heap(parts: ReturnType<typeof heapParts>, scale: number, flat: number, lamp: number): Model {
  const eyes = parts.eyes.flatMap(([x, y, z]) => {
    return [-0.06, 0.06].map((beside) => ball([x + beside, y, z], 0.045, RED, { glow: lamp }));
  });
  /* The desk lamps go on and off together with the eyes. */
  const body = parts.body.map((part) => (part.glow ? { ...part, glow: part.glow * lamp } : part));
  const all = resized([...body, ...eyes], scale);
  const squeezed = all.map((part) => ({ ...part, at: [part.at[0], part.at[1], part.at[2] * flat] as Vector }));
  return { parts: squeezed, shadow: 1.2 * scale };
}
