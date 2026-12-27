/* What the Day Shift looks like: somebody from the office, a bit too tall, with a desk lamp where a head should
   be. */

import { ball, box, moved, plus, tube, turned, type Model, type Painter, type Part, type Vector } from "./model";
import { chance } from "./modelsOffice";
import type { Color } from "./screen";

const TROUSERS: Color = [48, 50, 60];
const SHOE: Color = [24, 22, 24];
const HAND: Color = [150, 146, 136];
const STEEL: Color = [138, 144, 150];
const PAPER: Color = [214, 208, 188];
const STAIN: Color = [70, 44, 34];
const WIRES: Color[] = [
  [30, 30, 34],
  [160, 40, 36],
  [44, 66, 104],
];
const BULB: Color = [255, 226, 168];
const DEAD_BULB: Color = [92, 88, 78];

const SHIRTS: Color[] = [
  [198, 194, 180],
  [142, 158, 176],
  [176, 158, 130],
  [116, 126, 108],
];
const TIES: Color[] = [
  [134, 36, 34],
  [44, 62, 96],
  [76, 74, 76],
  [150, 110, 42],
];
const SHADES: Color[] = [
  [44, 92, 66],
  [36, 36, 40],
  [132, 42, 36],
  [174, 164, 134],
];

/* How it holds itself. Angles are in radians, and shares run from 0 to 1. */
export interface DayShiftPose {
  /* Which clothes it's wearing. */
  look: number;
  /* 0 on its last ordinary afternoon, 1 now. */
  wear: number;
  /* How bright its lamp is. */
  lamp: number;
  /* Where it is in its walk, in steps, and how much it's walking at all. */
  step: number;
  walking: number;
  lean: number;
  /* The arms: hanging down, or stretched out in front of it. */
  reach: number;
  /* The arm that is about to come down. */
  raised: number;
  /* 0 looks at its shoes, 1 looks straight ahead, and more than that up at the ceiling. */
  head: number;
  headTurn: number;
  headTilt: number;
  /* Lying on the floor. */
  down: number;
  /* Something in there is still trying. */
  twitch: number;
}

const HIPS = 0.335;
const THIGH = 0.16;
const SHIN = 0.15;
const ANKLE = 0.03;
const UPPER_ARM = 0.15;
const FOREARM = 0.16;
/* The right leg doesn't bend any more. */
const STIFF = 0.45;

/* From a joint, along a bone. 0 hangs straight down, and positive angles go forward. */
const along = (from: Vector, angle: number, length: number): Vector => {
  return plus(from, [0, Math.sin(angle) * length, -Math.cos(angle) * length]);
};

/* ---------- below the belt ---------- */

interface Leg {
  thigh: number;
  shin: number;
}

function legsOf({ step, walking }: DayShiftPose): [Leg, Leg] {
  const phase = step * Math.PI;
  const left = Math.sin(phase) * 0.56 * walking;
  const right = -Math.sin(phase) * 0.56 * STIFF * 1.5 * walking;
  const leftBend = Math.max(0, Math.cos(phase)) * 0.95 * walking;
  return [
    { thigh: left + leftBend * 0.35, shin: left - leftBend },
    { thigh: right, shin: right - 0.05 },
  ];
}

const lengthOf = ({ thigh, shin }: Leg) => Math.cos(thigh) * THIGH + Math.cos(shin) * SHIN + ANKLE;

function drawLeg(leg: Leg, x: number, hipHeight: number): Part[] {
  const hip: Vector = [x, 0, hipHeight];
  const knee = along(hip, leg.thigh, THIGH);
  const ankle = along(knee, leg.shin, SHIN);
  return [
    tube(hip, knee, 0.042, TROUSERS, { endRadius: 0.034 }),
    tube(knee, ankle, 0.034, TROUSERS, { endRadius: 0.03 }),
    box([x, ankle[1] + 0.022, Math.max(0, ankle[2] - ANKLE)], [0.058, 0.125, 0.036], SHOE),
  ];
}

/* ---------- the shirt ---------- */

const shirtPainter = (shirt: Color, tie: Color, look: number, wear: number): Painter => (face, across, down) => {
  const isDirty = chance(look + 3, Math.floor(across * 7) + Math.floor(down * 6) * 11) < wear * 0.2;
  const dirt = isDirty ? { color: STAIN, brightness: 0.9 } : null;
  if (face !== "front") return dirt;
  const fromMiddle = Math.abs(across - 0.5);
  /* Loose, and not quite straight any more. */
  const tieMiddle = 0.5 + (down - 0.1) * 0.07 * wear;
  const isTie = Math.abs(across - tieMiddle) < 0.045 + down * 0.05 && down < 0.94;
  if (isTie) return { color: tie, brightness: 0.95 };
  if (fromMiddle < 0.1 - down * 0.4) return { color: PAPER, brightness: 1 };
  /* A name tag. Nobody can read it any more. */
  const isTag = across > 0.66 && across < 0.88 && down > 0.32 && down < 0.5;
  if (isTag) return { color: down < 0.38 ? tie : PAPER, brightness: 1.05 };
  const isPocket = across > 0.13 && across < 0.34 && Math.abs(down - 0.34) < 0.02;
  if (isPocket) return { color: shirt, brightness: 0.55 };
  return dirt;
};

/* ---------- arms ---------- */

function drawArm(pose: DayShiftPose, side: 1 | -1, shirt: Color): Part[] {
  const { reach, raised, walking, step, look, wear, lean, twitch } = pose;
  const isRight = side === 1;
  const swinging = Math.sin(step * Math.PI) * 0.35 * walking * (1 - reach) * -side;
  const lifted = isRight ? raised * 2.6 : 0;
  const upper = lean * 0.8 + swinging + reach * (1.35 + side * 0.12) + lifted + twitch * 0.4 * side;
  const lower = upper + 0.16 + reach * 0.2 + (isRight ? raised * 0.7 : 0);
  const shoulder: Vector = [side * 0.112, 0, 0.225];
  const elbow = plus(along(shoulder, upper, UPPER_ARM), [side * 0.014, 0, 0]);
  const parts = [
    ball(shoulder, 0.036, shirt),
    tube(shoulder, elbow, 0.031, shirt, { endRadius: 0.027 }),
  ];
  /* Some of them have lost something. */
  const isTornOff = !isRight && wear > 0.5 && look % 5 === 2;
  if (isTornOff) {
    const wires = WIRES.map((wire, index) => {
      const end = plus(elbow, [index * 0.013 - 0.012, 0.01, -0.05 - index * 0.022]);
      return tube(elbow, end, 0.004, wire);
    });
    return [...parts, ...wires];
  }
  const wrist = plus(along(elbow, lower, FOREARM), [side * 0.006, 0, 0]);
  const fingers = [-1, 0, 1].map((finger) => {
    const tip = plus(along(wrist, lower + 0.12 + finger * 0.04, 0.085), [finger * 0.022, 0, 0]);
    return tube(wrist, tip, 0.0085, HAND, { endRadius: 0.004 });
  });
  return [
    ...parts,
    tube(elbow, wrist, 0.022, HAND, { endRadius: 0.014 }),
    ball(elbow, 0.024, STEEL),
    ...fingers,
  ];
}

/* ---------- the lamp ---------- */

function drawHead({ look, lamp, head, headTurn, headTilt, lean }: DayShiftPose): Part[] {
  const shade = SHADES[(look >> 2) % SHADES.length];
  const isLit = lamp > 0.02;
  const inside: Painter = (face, _across, down) => {
    if (face !== "side" || down > 0.12) return null;
    return { color: shade, brightness: 0.6 };
  };
  const bulb = isLit ? ball([0, 0.092, 0], 0.034, BULB, { glow: lamp }) : ball([0, 0.092, 0], 0.034, DEAD_BULB);
  const parts = [
    ball([0, 0.012, 0], 0.036, shade),
    tube([0, 0.015, 0], [0, 0.125, 0], 0.036, shade, { endRadius: 0.085, isOpen: true, paint: inside }),
    bulb,
  ];
  /* Whichever way it leans, it keeps looking ahead. */
  const nod = -1.05 * (1 - head) + lean * Math.min(1, head);
  return turned(turned(turned(parts, { roll: headTilt }), { pitch: nod }), { yaw: headTurn });
}

/* ---------- all of it ---------- */

export function dayShift(pose: DayShiftPose): Model {
  const { look, wear, lean, down } = pose;
  const shirt = SHIRTS[look % SHIRTS.length];
  const tie = TIES[(look >> 1) % TIES.length];
  const legs = legsOf(pose);
  const hipHeight = Math.max(...legs.map(lengthOf));

  const neck: Vector = [0, 0.012, 0.33];
  const headAt: Vector = [0, 0.05, 0.385];
  const torso = [
    box([0, 0, -0.04], [0.15, 0.092, 0.08], TROUSERS),
    box([0, 0, 0.03], [0.158, 0.096, 0.09], shirt),
    box([0, 0.004, 0.11], [0.205, 0.112, 0.135], shirt, { paint: shirtPainter(shirt, tie, look, wear) }),
    tube([-0.095, 0, 0.232], [0.095, 0, 0.232], 0.036, shirt),
    tube([0, 0, 0.25], neck, 0.013, STEEL),
    ball(neck, 0.018, STEEL),
    tube(neck, headAt, 0.011, STEEL),
    ...drawArm(pose, -1, shirt),
    ...drawArm(pose, 1, shirt),
    ...moved(drawHead(pose), headAt),
  ];
  const standing = [
    ...drawLeg(legs[0], -0.05, hipHeight),
    ...drawLeg(legs[1], 0.05, hipHeight),
    ...moved(turned(torso, { pitch: -lean }), [0, 0, hipHeight]),
  ];
  if (down <= 0) return { parts: standing, shadow: 0.2 };
  /* Stiff as a plank, around its shoes. Lying down, its middle is where it fell. */
  const flat = turned(standing, { pitch: -down * 1.52 });
  return { parts: moved(flat, [0, -down * HIPS, down * 0.062]), shadow: 0.2 + down * 0.16 };
}
