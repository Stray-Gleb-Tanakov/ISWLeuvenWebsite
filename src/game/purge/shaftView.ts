/* What the shaft under the bridge looks like: raw concrete, and everything that runs from the top of the
   building to the bottom. At full speed only what goes straight down keeps its shape. Whatever comes back again
   and again is far enough apart, so that nothing ever flickers. */

import { paintOldFloor } from "./oldWalls";
import { isOnDigit } from "./pixelDigits";
import type { Color } from "./screen";
import { SHAFT } from "./specialConfig";
import type { Shaft } from "./types";
import { hashTile, plain, type Paint } from "./walls";

const CONCRETE: Color = [122, 118, 110];
const RUST: Color = [118, 66, 38];
const STEEL: Color = [134, 136, 138];
const WRAPPING: Color = [138, 130, 110];
const PAINT: Color = [186, 164, 98];
const FROST: Color = [186, 204, 222];
const RED: Color = [255, 52, 38];
const HOLE: Color = [8, 9, 11];
const CABLES: Color[] = [
  [30, 30, 34],
  [74, 34, 32],
  [58, 60, 66],
  [28, 40, 62],
  [36, 36, 40],
  [88, 76, 48],
];

/* In tiles. At full speed that's less than twice per second. */
const SLABS_APART = 9;
const SLAB = 0.7;
/* A red lamp and a painted number, on every third slab. */
const FLOORS_APART = SLABS_APART * 3;
const LAMP = { height: 5.5, beside: 5, radius: 0.13, reaches: 3 };
/* Along the bridge there's a row of them. Most still work. */
const BRIDGE_LAMP = { height: 1.75, apart: 9 };
/* Every digit is three tiles wide and five high. Smaller ones would be gone before anybody could read them. */
const NUMBER = { from: 11, high: 5, wide: 3, gap: 1 };

export interface ShaftSpot {
  /* Which piece of wall, and how far to the right on it, from 0 to 1. */
  tileX: number;
  tileY: number;
  isNorthOrSouth: boolean;
  across: number;
  /* Measured from the bridge. */
  height: number;
}

/* How it is at this moment. */
interface Moment {
  /* The middle between both ends of the shaft. */
  middle: number;
  /* From 0 to 1: how cold it is, and how fast everything goes by. */
  frost: number;
  blur: number;
}

/* Asked for every spot on the screen, but it only changes once per picture. */
let latest: (Pick<Shaft, "time" | "phase"> & { shaft: Shaft; moment: Moment }) | null = null;

function momentOf(shaft: Shaft): Moment {
  const { time, phase } = shaft;
  /* The time starts again with every phase. */
  const isSame = latest?.shaft === shaft && latest.time === time && latest.phase === phase;
  if (!latest || !isSame) latest = { shaft, time, phase, moment: workOutMoment(shaft) };
  return latest.moment;
}

function workOutMoment({ phase, time, speed, left, right }: Shaft): Moment {
  const isFalling = phase !== "bridge";
  const share = phase === "falling" ? Math.min(1, time / SHAFT.duration) : Number(isFalling);
  return {
    middle: (left + right) / 2,
    frost: 0.16 + share ** 1.6 * 0.84,
    blur: isFalling ? Math.min(1, speed / SHAFT.speed) : 0,
  };
}

const mix = (first: Color, second: Color, share: number): Color => [
  first[0] + (second[0] - first[0]) * share,
  first[1] + (second[1] - first[1]) * share,
  first[2] + (second[2] - first[2]) * share,
];

const within = (value: number, length: number): number => value - Math.floor(value / length) * length;

/* From 0 to 1, always the same for the same place. */
const chance = (first: number, second: number): number => (hashTile(first, second) % 100) / 100;

/* ---------- one column of the screen ---------- */

/* Everything that is the same from the top to the bottom of a wall. */
interface Column {
  tileX: number;
  tileY: number;
  isNorthOrSouth: boolean;
  across: number;
  along: number;
  /* What hangs on this piece of wall. */
  hash: number;
  /* Of the concrete. */
  brightness: number;
  isRusty: boolean;
  /* How easily it freezes here. */
  cold: number;
}

let column: Column | null = null;

/* The picture is drawn column by column, so it's nearly always the same one as before. */
function columnAt({ tileX, tileY, isNorthOrSouth, across }: ShaftSpot): Column {
  const isSame = column?.across === across && column.tileX === tileX && column.tileY === tileY;
  if (column && isSame && column.isNorthOrSouth === isNorthOrSouth) return column;
  const along = (isNorthOrSouth ? tileX : tileY + 200) + across;
  const board = chance(Math.floor(along * 5), 71);
  const grain = chance(Math.floor(along * 34), 13);
  const wet = Math.max(0, Math.sin(along * 1.7 + 0.6) - 0.35) * 0.3;
  column = {
    tileX,
    tileY,
    isNorthOrSouth,
    across,
    along,
    hash: hashTile(tileX * 2 + Number(isNorthOrSouth), tileY + 17),
    brightness: 0.66 + board * 0.12 + grain * 0.06 - wet,
    /* It ran down from the steel inside. */
    isRusty: chance(Math.floor(along * 11), 29) > 0.9,
    cold: Math.sin(along * 2.3) * 0.5,
  };
  return column;
}

/* ---------- raw concrete ---------- */

const RUSTY_CONCRETE = mix(CONCRETE, RUST, 0.62);
const RUSTY_STEEL = mix(STEEL, RUST, 0.45);
const OLD_STEEL = mix(STEEL, RUST, 0.3);

function paintConcrete({ brightness: dry, isRusty }: Column, height: number, { blur }: Moment): Paint {
  const inSlab = within(height, SLABS_APART);
  if (inSlab < SLAB) return plain("█", CONCRETE, inSlab < 0.08 ? 0.3 : 0.86);
  /* The shadow under the slab above. */
  const shadow = Math.min(1, 0.45 + (SLABS_APART - inSlab) * 0.5);
  const brightness = dry * shadow;
  if (isRusty) return plain("█", RUSTY_CONCRETE, brightness);
  const isJoint = blur < 0.3 && within(height, 1.5) < 0.03;
  return plain("█", CONCRETE, isJoint ? brightness * 0.6 : brightness);
}

/* ---------- what runs down on it ---------- */

/* How bright something round is, from 0 in its middle to 1 at both sides. */
const roundness = (fromMiddle: number): number => Math.sqrt(Math.max(0, 1 - fromMiddle * fromMiddle));

/* Steam for a house that isn't there any more. The wrapping has come off in many places. */
function paintPipe(across: number, height: number, seed: number, { blur }: Moment): Paint | null {
  const isBare = Math.sin(height * 0.42 + seed) + Math.sin(height * 0.19 + seed * 2.1) * 0.6 > 0.5;
  const radius = isBare ? 0.2 : 0.31;
  const fromMiddle = Math.abs(across - 0.5) / radius;
  if (fromMiddle > 1) return null;
  const light = 0.3 + roundness(fromMiddle) * 0.7;
  if (isBare) return plain("█", RUST, light * (0.9 + chance(Math.floor(across * 40), seed) * 0.2));
  const isStrap = blur < 0.3 && within(height + seed, 2.4) < 0.08;
  return plain("█", isStrap ? STEEL : WRAPPING, light);
}

/* Nobody has used it since they built the lift. */
function paintLadder(across: number, height: number, { blur }: Moment): Paint | null {
  const fromMiddle = Math.abs(across - 0.5);
  const isRail = Math.abs(fromMiddle - 0.21) < 0.032;
  if (isRail) return plain("█", RUSTY_STEEL, 0.8);
  if (fromMiddle > 0.21) return null;
  const isRung = blur < 0.3 && within(height, 0.32) < 0.05;
  return isRung ? plain("█", RUSTY_STEEL, 0.72) : null;
}

function paintCables(across: number, height: number, seed: number, { blur }: Moment): Paint | null {
  const share = (across - 0.16) / 0.68;
  if (share < 0 || share > 1) return null;
  const isClamp = blur < 0.3 && within(height + seed, 3) < 0.12;
  if (isClamp) return plain("█", STEEL, 0.6);
  const cable = share * CABLES.length;
  const light = roundness(((cable % 1) - 0.5) * 2.1);
  return plain("█", CABLES[Math.floor(cable) % CABLES.length], 0.25 + light * 0.95);
}

/* What a lift hangs on, and what keeps it straight. */
function paintGuideRail(across: number): Paint | null {
  const fromMiddle = Math.abs(across - 0.42);
  if (fromMiddle < 0.024) return plain("█", STEEL, 1.05);
  if (fromMiddle < 0.1) return plain("█", OLD_STEEL, 0.5);
  const isRope = Math.abs(across - 0.78) < 0.018;
  return isRope ? plain("█", STEEL, 0.7) : null;
}

function paintOnTop(across: number, height: number, hash: number, moment: Moment): Paint | null {
  switch (hash % 9) {
    case 0:
      return paintPipe(across, height, hash % 7, moment);
    case 1:
      return paintLadder(across, height, moment);
    case 2:
      return paintCables(across, height, hash % 5, moment);
    case 3:
      return paintGuideRail(across);
    default:
      return null;
  }
}

/* ---------- numbers and lamps ---------- */

/* Which floor that was. Nobody knows how many there are. */
function isOnNumber(fromMiddle: number, height: number): boolean {
  const up = within(height, FLOORS_APART) - NUMBER.from;
  if (up < 0 || up > NUMBER.high) return false;
  const floor = Math.max(0, -Math.floor(height / FLOORS_APART));
  const down = 1 - up / NUMBER.high;
  const place = fromMiddle + NUMBER.wide + NUMBER.gap / 2;
  const digit = place < NUMBER.wide + NUMBER.gap / 2 ? 0 : 1;
  const inDigit = (place - digit * (NUMBER.wide + NUMBER.gap)) / NUMBER.wide;
  return isOnDigit(digit === 0 ? Math.floor(floor / 10) : floor, inDigit, down);
}

interface RedLight {
  /* 1 right at the closest red lamp, and 0 where its light doesn't get to any more. */
  share: number;
  isLamp: boolean;
}

const lightFrom = (away: number): RedLight => {
  return { share: Math.max(0, 1 - away / LAMP.reaches), isLamp: away < LAMP.radius };
};

function lightAtBridge(along: number, height: number): RedLight {
  const number = Math.floor(along / BRIDGE_LAMP.apart);
  if (number % 4 === 2) return lightFrom(Infinity);
  return lightFrom(Math.hypot(within(along, BRIDGE_LAMP.apart) - BRIDGE_LAMP.apart / 2, height - BRIDGE_LAMP.height));
}

function lightInShaft(fromMiddle: number, height: number): RedLight {
  const floor = Math.floor(height / FLOORS_APART);
  const beside = floor % 2 === 0 ? LAMP.beside : -LAMP.beside;
  return lightFrom(Math.hypot(fromMiddle - beside, within(height, FLOORS_APART) - LAMP.height));
}

/* ---------- all of it ---------- */

/* The colder it gets, the more of it is white. */
function frozen(paint: Paint, { cold, along }: Column, height: number, frost: number): Paint {
  const patch = cold + Math.sin(along * 7.1 + height * 0.21) * 0.3;
  const share = Math.min(0.86, frost * 1.25 - 0.42 + patch * 0.4);
  if (share <= 0) return paint;
  return { ...paint, color: mix(paint.color, FROST, share), brightness: paint.brightness + share * 0.22 };
}

export function paintShaftWall(spot: ShaftSpot, shaft: Shaft): Paint {
  const { tileX, tileY, isNorthOrSouth, across, height } = spot;
  const moment = momentOf(shaft);
  const here = columnAt(spot);
  const { along, hash } = here;
  const paint = paintOnTop(across, height, hash, moment) ?? paintConcrete(here, height, moment);
  const cold = frozen(paint, here, height, moment.frost);
  if (!isNorthOrSouth) return cold;

  /* On the south wall everything is seen from the other side. */
  const fromMiddle = (tileX + across - moment.middle) * (tileY === 0 ? 1 : -1);
  const isFalling = moment.blur > 0;
  const { share, isLamp } = isFalling ? lightInShaft(fromMiddle, height) : lightAtBridge(along, height);
  if (isLamp) return { glyph: "█", color: RED, brightness: 1, glows: true };
  const isPainted = isOnNumber(fromMiddle, height) && chance(Math.floor(along * 7), Math.floor(height * 3)) > 0.12;
  const dry = isPainted ? { ...cold, color: mix(cold.color, PAINT, 0.8), brightness: 0.8 } : cold;
  if (share === 0) return dry;
  const lit = share * share;
  return { ...dry, color: mix(dry.color, RED, 0.2 + lit * 0.6), brightness: dry.brightness + lit * 0.4, lit };
}

/* ---------- the bridge ---------- */

const MESH = 8;

/* Rusty grating. Through the holes there's nothing to be seen, and that's the problem with it. */
function paintGrating(x: number, y: number): Paint {
  const plate = chance(Math.floor(x), Math.floor(y) + 40);
  const isBeam = x % 1 < 0.06 || y % 1 < 0.06;
  if (isBeam) return plain("█", mix(STEEL, RUST, 0.4 + plate * 0.4), 0.7);
  /* Somebody has put a sheet of metal over the worst parts. */
  if (plate > 0.86) return plain("█", mix(STEEL, RUST, 0.55 + Math.sin(x * 9 + y * 5) * 0.25), 0.55);
  const isBar = (x * MESH) % 1 < 0.42 || (y * MESH * 0.5) % 1 < 0.2;
  return isBar ? plain("█", mix(STEEL, RUST, 0.35 + plate * 0.5), 0.62) : plain("█", HOLE, 1);
}

export function paintShaftFloor(x: number, y: number, isBridge: boolean): Paint {
  return isBridge ? paintGrating(x, y) : paintOldFloor(x, y, "ground", 1, 0.5);
}

/* The edge of it, seen from the side. */
export function paintShaftEdge(across: number, belowTop: number): Paint {
  const isBeam = belowTop < 0.16;
  if (isBeam) return plain("█", mix(STEEL, RUST, 0.6), belowTop < 0.03 ? 0.9 : 0.5);
  return plain("█", CONCRETE, Math.max(0.1, 0.5 - belowTop * 0.1) + Math.sin(across * 9) * 0.03);
}

export function paintShaftCeiling(x: number, y: number): Paint {
  const isBeam = within(x, 3) < 0.4;
  return plain(
    "█",
    isBeam ? STEEL : CONCRETE,
    isBeam ? 0.5 : 0.34 + chance(Math.floor(x * 2), Math.floor(y * 2)) * 0.06,
  );
}
