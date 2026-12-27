/* What the first floor looks like: an old institute somewhere far in the north. Oil paint up to the shoulder and
   whitewash above it, like on the stairs of the apartment blocks, and computers as big as wardrobes.

   Everything is painted for two times: wear is 0 on the last ordinary afternoon, and 1 now. */

import { isOnText } from "./cyrillic";
import type { OldBuilding, Surface, WallSign } from "./level";
import { paintSign } from "./oldSigns";
import type { Color } from "./screen";
import { hashTile, plain, type Paint } from "./walls";

const OIL_PAINT: Color = [62, 112, 92];
const BLUE_PAINT: Color = [58, 88, 122];
const PLUM_PAINT: Color = [92, 60, 84];
const LINE: Color = [22, 38, 32];
const WHITEWASH: Color = [182, 178, 162];
const PLASTER: Color = [138, 130, 114];
const BRICK: Color = [112, 66, 50];
const SKIRTING: Color = [56, 42, 34];
const DAMP: Color = [96, 84, 62];
const ICE: Color = [186, 212, 234];
const BLACK: Color = [14, 15, 18];
const IRON: Color = [124, 128, 126];
const CAST_IRON: Color = [186, 180, 164];
const RUST: Color = [122, 70, 40];
const RED: Color = [158, 40, 34];
const WOOD: Color = [120, 82, 52];
const PAPER: Color = [206, 200, 180];
const GOLD: Color = [176, 142, 70];

/* The spot where a ray hits a wall. */
export interface OldWallSpot {
  /* The tile of the wall, and the open tile in front of it. */
  tileX: number;
  tileY: number;
  openX: number;
  openY: number;
  isNorthOrSouth: boolean;
  surface: Surface;
  /* From 0 to 1, from left to right. */
  across: number;
  frost: number;
}

/* A number from 0 to 99 for every small square of a wall. */
const grain = (across: number, up: number, size: number, seed: number) => {
  return hashTile(Math.floor(across * size) + seed * 53, Math.floor(up * size)) % 100;
};

interface Wall {
  /* Always the same number for the same side of the same tile. */
  seed: number;
  sign: WallSign | undefined;
}

/* A picture asks this for many columns of the same wall in a row, so the last answer is kept. */
let lastWall: (Wall & { old: OldBuilding; tile: number; open: number }) | null = null;
const TILES_IN_A_ROW = 1000;

function wallOf(old: OldBuilding, { tileX, tileY, openX, openY, isNorthOrSouth }: OldWallSpot): Wall {
  const tile = tileY * TILES_IN_A_ROW + tileX;
  const open = openY * TILES_IN_A_ROW + openX;
  if (lastWall?.old === old && lastWall.tile === tile && lastWall.open === open) return lastWall;
  const sign = old.signs.find((candidate) => {
    const isSameWall = candidate.x === tileX && candidate.y === tileY;
    return isSameWall && candidate.openX === openX && candidate.openY === openY;
  });
  lastWall = { old, tile, open, sign, seed: hashTile(tileX * 2 + (isNorthOrSouth ? 1 : 0), tileY) };
  return lastWall;
}

/* For one column of a wall: a function that knows what it looks like at every height above the floor. */
export function oldWallPainter(old: OldBuilding, spot: OldWallSpot, time: number): (aboveFloor: number) => Paint {
  const { surface, across, frost } = spot;
  const { seed, sign } = wallOf(old, spot);
  const paint = old.paint ? PAINTS[old.paint] : OIL_PAINT;
  const { wear } = old;
  const wall = { paint, wear, across, aboveFloor: 0, seed, frost };
  return (aboveFloor) => {
    const ice = frost < LEAST_FROST ? null : paintFrost(across, aboveFloor, frost, seed);
    if (ice) return ice;
    const onSign = sign?.kind ? paintSign(sign.kind, across, aboveFloor, wear, seed) : null;
    if (onSign) return onSign;
    if (surface === "cabinet") return paintCabinet(wear, across, aboveFloor, seed, time);
    if (surface === "servers") return paintServers(across, aboveFloor, seed, time);
    const fixture = sign ? null : paintFixture(wear, across, aboveFloor, seed);
    if (fixture) return fixture;
    wall.aboveFloor = aboveFloor;
    return paintBareWall(wall);
  };
}

const PAINTS: Record<NonNullable<OldBuilding["paint"]>, Color> = { blue: BLUE_PAINT, plum: PLUM_PAINT };

/* ---------- the wall itself ---------- */

const PAINT_HEIGHT = 0.64;

interface BareWall {
  paint: Color;
  wear: number;
  across: number;
  aboveFloor: number;
  seed: number;
  frost: number;
}

function paintBareWall({ paint, wear, across, aboveFloor, seed, frost }: BareWall): Paint {
  if (aboveFloor < 0.055) return plain("█", SKIRTING, 0.75);
  const hasCrack = wear > 0 && seed % 5 === 0;
  const isCrack = hasCrack && isNearCrack(across, seed) && Math.abs(across - crackAt(aboveFloor, seed)) < CRACK.wide;
  if (isCrack) return plain("█", BLACK, 0.8);
  const speck = (grain(across, aboveFloor, 12, seed) % 9) * 0.008;

  if (aboveFloor < PAINT_HEIGHT) {
    const isLoose = grain(across, aboveFloor, 5, seed + 1) < 17 * wear;
    const isGone = isLoose && grain(across, aboveFloor, 19, seed) < 80;
    if (isGone) return plain("█", WHITEWASH, 0.44 + speck);
    /* It's oil paint, so it shines a bit where it's still whole. */
    const shine = aboveFloor > 0.44 && aboveFloor < 0.52 ? 0.07 : 0;
    return plain("█", paint, 0.74 - wear * 0.1 + speck + shine);
  }
  if (aboveFloor < PAINT_HEIGHT + 0.022) return plain("█", LINE, 1);

  const isFallen = grain(across, aboveFloor, 3, seed + 2) < 7 * wear && grain(across, aboveFloor, 17, seed) < 86;
  if (isFallen) return paintBricks(across, aboveFloor);
  const drip = wear * dripAt(across, aboveFloor, seed);
  if (drip > 0) return plain("█", DAMP, 0.72 - drip * 0.24 + speck);
  const isPeeling = grain(across, aboveFloor, 6, seed + 3) < 9 * wear;
  if (isPeeling) return plain("█", PLASTER, 0.56 + speck);
  return plain("█", WHITEWASH, 0.66 - wear * 0.06 - frost * 0.05 + speck);
}

/* How far it goes to the sides, and half its width. */
const CRACK = { swings: 0.145, wide: 0.011 };
const middleOfCrack = (seed: number): number => 0.25 + (seed % 50) / 100;
const isNearCrack = (across: number, seed: number): boolean => {
  return Math.abs(across - middleOfCrack(seed)) < CRACK.swings + CRACK.wide;
};

function crackAt(aboveFloor: number, seed: number): number {
  const steps = Math.floor(aboveFloor * 14);
  const jag = (hashTile(steps, seed % 997) % 100) / 100 - 0.5;
  return middleOfCrack(seed) + Math.sin(aboveFloor * 3 + seed) * 0.12 + jag * 0.05;
}

function paintBricks(across: number, aboveFloor: number): Paint {
  const row = Math.floor(aboveFloor * 9);
  const inBrick = (across * 4 + (row % 2) * 0.5) % 1;
  const isJoint = inBrick < 0.09 || (aboveFloor * 9) % 1 < 0.16;
  if (isJoint) return plain("█", PLASTER, 0.32);
  const shade = (hashTile(row, Math.floor(across * 4)) % 5) * 0.03;
  return plain("█", BRICK, 0.6 + shade);
}

/* Water comes from above. From 0 to 1. */
function dripAt(across: number, aboveFloor: number, seed: number): number {
  const line = Math.floor(across * 15);
  const hash = hashTile(line, seed % 991);
  if (hash % 6 !== 0) return 0;
  const end = PAINT_HEIGHT + ((hash >> 4) % 100) / 90;
  return aboveFloor > end ? Math.min(1, (aboveFloor - end) * 2.4) : 0;
}

/* It starts in the corners, along the floor and the ceiling. */
/* With less than this there's nothing to see. */
const LEAST_FROST = 0.05;

function paintFrost(across: number, aboveFloor: number, frost: number, seed: number): Paint | null {
  const fromFloor = aboveFloor / 0.5;
  const fromTop = Math.max(0, (1.95 - aboveFloor) / 0.75);
  const reach = frost * (0.65 + (grain(across, 0, 7, seed) % 60) / 100);
  const into = reach - Math.min(fromFloor, fromTop);
  if (into < 0) return null;
  /* Thin at the edge, so the wall still shows through, and in big soft lumps where it's thick. */
  const crystal = grain(across, aboveFloor, 26, seed);
  if (into < 0.14 && crystal < 45) return null;
  if (crystal > 98) return plain("█", ICE, 1);
  const lump = (grain(across, aboveFloor, 6, seed + 4) % 8) * 0.012;
  return plain("█", ICE, 0.46 + Math.min(0.2, into * 0.24) + lump + (crystal % 4) * 0.012);
}

/* ---------- what hangs on it ---------- */

type Fixture = (across: number, aboveFloor: number, seed: number, wear: number) => Paint | null;

/* Position inside a rectangle on the wall, 0 to 1 both ways, from the upper left. Null outside of it. */
function inside(across: number, aboveFloor: number, left: number, right: number, bottom: number, top: number) {
  const x = (across - left) / (right - left);
  const y = (top - aboveFloor) / (top - bottom);
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
}
const isRim = ({ x, y }: { x: number; y: number }, width: number, height = width) => {
  return x < width || x > 1 - width || y < height || y > 1 - height;
};

/* It hasn't been warm for years. */
const radiator: Fixture = (across, aboveFloor, seed, wear) => {
  const isPipe = aboveFloor < 0.44 && (across < 0.06 || (across > 0.94 && aboveFloor < 0.12));
  if (isPipe) return plain("█", IRON, 0.5);
  if (across < 0.1 || across > 0.9 || aboveFloor < 0.07 || aboveFloor > 0.4) return null;
  const inRib = ((across - 0.1) * 11.25) % 1;
  if (inRib < 0.2) return plain("█", BLACK, 0.8);
  const isRusty = grain(across, aboveFloor, 11, seed) < 26 * wear;
  return plain("█", isRusty ? RUST : CAST_IRON, 0.86 - Math.abs(inRib - 0.6) * 0.7);
};

/* The best workers of the month. Somebody has cut out the faces. */
const boardOfHonour: Fixture = (across, aboveFloor, seed, wear) => {
  const spot = inside(across, aboveFloor, 0.04, 0.96, 0.78, 1.5);
  if (!spot) return null;
  if (isRim(spot, 0.025, 0.035)) return plain("█", GOLD, 0.7);
  if (spot.y < 0.2) {
    const isTitle = isOnText("ДОСКА ПОЧЕТА", (spot.x - 0.07) / 0.86, (spot.y - 0.065) / 0.1);
    return plain("█", isTitle ? GOLD : RED, isTitle ? 1.05 : 0.62);
  }
  const column = (spot.x * 4) % 1;
  const row = ((spot.y - 0.2) * 2.5) % 1;
  const isPhoto = column > 0.18 && column < 0.82 && row > 0.12 && row < 0.8;
  const portrait = Math.floor(spot.x * 4) + Math.floor((spot.y - 0.2) * 2.5) * 4;
  const isMissing = wear > 0 && portrait === seed % 8;
  if (!isPhoto || isMissing) return plain("█", RED, isPhoto ? 0.42 : 0.55);
  const x = (column - 0.5) / 0.32;
  const y = (row - 0.46) / 0.34;
  const isHead = Math.hypot(x / 0.42, (y + 0.22) / 0.5) < 1;
  const isShoulders = y > 0.3 && Math.abs(x) < 0.4 + (y - 0.3) * 0.7;
  if (isHead) return plain("█", wear > 0 ? BLACK : PLASTER, wear > 0 ? 0.9 : 0.95);
  return plain("█", isShoulders ? LINE : PAPER, isShoulders ? 1 : 0.7);
};

const noticeBoard: Fixture = (across, aboveFloor, seed, wear) => {
  const spot = inside(across, aboveFloor, 0.08, 0.92, 0.8, 1.4);
  if (!spot) return null;
  if (isRim(spot, 0.03, 0.045)) return plain("█", WOOD, 0.75);
  for (let sheet = 0; sheet < 5; sheet++) {
    const hash = hashTile(seed % 1009, sheet);
    if (wear > 0 && hash % 3 === 0) continue;
    const x = spot.x - 0.08 - ((hash >> 3) % 66) / 100;
    const y = spot.y - 0.1 - ((hash >> 9) % 40) / 100;
    if (x < 0 || x > 0.17 || y < 0 || y > 0.36) continue;
    const isText = x > 0.02 && x < 0.14 && (y * 22) % 1 < 0.4 && y > 0.05 && y < 0.3;
    return plain("█", PAPER, isText ? 0.4 : 0.82);
  }
  return plain("█", WOOD, 0.42 + (grain(across, aboveFloor, 26, seed) % 8) * 0.012);
};

/* A red board with a bucket, a hook and an axe. The bucket is a cone, so nobody steals it. */
const fireBoard: Fixture = (across, aboveFloor) => {
  const spot = inside(across, aboveFloor, 0.1, 0.9, 0.5, 1.45);
  if (!spot) return null;
  const { x, y } = spot;
  if (isRim(spot, 0.035, 0.03)) return plain("█", PAPER, 0.55);
  const isBucket = y > 0.3 && y < 0.78 && Math.abs(x - 0.24) < 0.15 * (1 - (y - 0.3) / 0.52);
  if (isBucket) return plain("█", IRON, 0.62 + (x - 0.1) * 0.7);
  const isHandle = Math.abs(x - 0.56) < 0.016 && y > 0.14 && y < 0.88;
  const isHook = Math.abs(x - 0.78) < 0.014 && y > 0.1 && y < 0.9;
  if (isHandle || isHook) return plain("█", WOOD, 0.9);
  const isAxe = y > 0.16 && y < 0.3 && x > 0.56 && x < 0.68 - Math.abs(y - 0.23) * 0.4;
  if (isAxe) return plain("█", IRON, 1);
  return plain("█", RED, 0.62);
};

/* Three pipes from the ceiling to the floor, and a wheel that doesn't turn any more. */
const risers: Fixture = (across, aboveFloor, seed, wear) => {
  const fromWheel = Math.hypot(across - 0.3, aboveFloor - 0.82);
  const isWheel = Math.abs(fromWheel - 0.12) < 0.02 || (fromWheel < 0.12 && Math.abs(across - 0.3) < 0.012);
  if (isWheel || fromWheel < 0.028) return plain("█", RED, 0.8);
  for (const middle of [0.3, 0.52, 0.7]) {
    const beside = Math.abs(across - middle) / 0.055;
    if (beside >= 1) continue;
    const isJoint = (aboveFloor + middle) % 0.7 < 0.05;
    const isRusty = grain(across, aboveFloor, 9, seed) < 34 * wear;
    return plain("█", isRusty ? RUST : IRON, (isJoint ? 0.95 : 0.78) - beside * 0.36);
  }
  return null;
};

/* A steel box with a yellow triangle, and a warning. */
const switchBox: Fixture = (across, aboveFloor, seed) => {
  const spot = inside(across, aboveFloor, 0.24, 0.76, 0.62, 1.3);
  if (!spot) {
    const isCable = aboveFloor > 1.3 && Math.abs(across - 0.5 - ((seed % 3) - 1) * 0.1) < 0.02;
    return isCable ? plain("█", BLACK, 0.8) : null;
  }
  const { x, y } = spot;
  if (isRim(spot, 0.05, 0.035)) return plain("█", IRON, 0.36);
  const isTriangle = y > 0.14 && y < 0.42 && Math.abs(x - 0.5) < (y - 0.14) * 0.85;
  if (isTriangle) {
    const isBolt = Math.abs(x - 0.5 - (y < 0.3 ? 0.03 : -0.03)) < 0.035 && y > 0.22 && y < 0.39;
    return plain("█", isBolt ? BLACK : [206, 166, 54], 0.95);
  }
  if (isOnText("НЕ ТРОГАТЬ", (x - 0.1) / 0.8, (y - 0.52) / 0.09)) return plain("█", RED, 0.95);
  const isKeyhole = Math.hypot(x - 0.86, (y - 0.7) * 1.3) < 0.04;
  return plain("█", isKeyhole ? BLACK : IRON, isKeyhole ? 1 : 0.62);
};

/* Glass with wire in it, and a room behind it where the light is off. */
const darkWindow: Fixture = (across, aboveFloor, seed, wear) => {
  const spot = inside(across, aboveFloor, 0.1, 0.9, 0.7, 1.45);
  if (!spot) return null;
  const { x, y } = spot;
  if (isRim(spot, 0.045, 0.05) || Math.abs(x - 0.5) < 0.018) return plain("█", WHITEWASH, 0.72);
  const pane = x < 0.5 ? 0 : 1;
  const fromHole = Math.hypot(x - 0.25 - pane * 0.5, y - 0.45);
  const holeSize = 0.16 + (grain(x, y, 9, seed) % 10) / 90;
  const isBroken = wear > 0 && pane === seed % 2 && fromHole < holeSize;
  if (isBroken) return plain("█", BLACK, 1);
  const isWire = (x * 14) % 1 < 0.1 || (y * 11) % 1 < 0.11;
  return plain("█", isWire ? IRON : [40, 54, 62], isWire ? 0.3 : 0.62);
};

/* One in three walls has something on it. Which one always stays the same. */
const FIXTURES: (Fixture | null)[] = [
  radiator,
  boardOfHonour,
  noticeBoard,
  radiator,
  fireBoard,
  risers,
  switchBox,
  darkWindow,
  radiator,
  risers,
  darkWindow,
];
const WALLS_PER_FIXTURE = 3;

function paintFixture(wear: number, across: number, aboveFloor: number, seed: number): Paint | null {
  const fixture = FIXTURES[seed % (FIXTURES.length * WALLS_PER_FIXTURE)];
  return fixture?.(across, aboveFloor, seed >> 5, wear) ?? null;
}

/* ---------- the computers ---------- */

const ENAMEL: Color = [142, 152, 144];
const CABINET_HEIGHT = 1.72;
const REELS = [
  { x: 0.29, up: 1.33 },
  { x: 0.71, up: 1.33 },
];
const LAMP_COLORS: Color[] = [
  [255, 176, 72],
  [112, 226, 132],
  [255, 92, 68],
];

/* As big as a wardrobe, with two reels of tape. One lamp in ten still thinks it's working. */
function paintCabinet(wear: number, across: number, aboveFloor: number, seed: number, time: number): Paint {
  if (aboveFloor > CABINET_HEIGHT) return plain("█", BLACK, 0.7);
  const isSeam = across < 0.03 || across > 0.97 || aboveFloor > CABINET_HEIGHT - 0.03 || aboveFloor < 0.06;
  if (isSeam) return plain("█", BLACK, 0.9);
  const isRusty = grain(across, aboveFloor, 6, seed) < 13 * wear && grain(across, aboveFloor, 21, seed) < 75;
  const body = plain("█", isRusty ? RUST : ENAMEL, isRusty ? 0.46 : 0.62);

  for (const [index, { x, up }] of REELS.entries()) {
    const reel = paintReel(across - x, aboveFloor - up, wear > 0 ? seed + index : time * 1.7 + index, wear, seed);
    if (reel) return reel;
  }
  const isPlate = across > 0.36 && across < 0.64 && aboveFloor > 1.06 && aboveFloor < 1.13;
  if (isPlate) {
    const isName = isOnText("ИСВ 1", (across - 0.4) / 0.2, (1.122 - aboveFloor) / 0.054);
    return plain("█", isName ? BLACK : PAPER, 0.85);
  }
  if (aboveFloor > 0.78 && aboveFloor < 1.02 && across > 0.12 && across < 0.88) {
    return paintLamps(across, aboveFloor, seed, time, wear);
  }
  const isVent = aboveFloor < 0.5 && aboveFloor > 0.12 && across > 0.14 && across < 0.86;
  if (isVent) return plain("█", ENAMEL, (aboveFloor * 17) % 1 < 0.45 ? 0.2 : 0.5);
  return body;
}

/* The new ones, from the ceiling to the floor. They are the only thing down here that somebody still looks after. */
const UNITS_PER_TILE = 11;
const GREEN_LAMP: Color = [90, 255, 140];
const AMBER_LAMP: Color = [255, 176, 70];

function paintServers(across: number, aboveFloor: number, seed: number, time: number): Paint {
  const isFrame = across < 0.05 || across > 0.95 || aboveFloor < 0.05;
  if (isFrame) return plain("█", BLACK, 1.1);
  const unit = Math.floor(aboveFloor * UNITS_PER_TILE);
  const inUnit = (aboveFloor * UNITS_PER_TILE) % 1;
  if (inUnit < 0.16) return plain("█", BLACK, 0.6);
  const hash = hashTile(unit, seed % 983);
  const lamp = Math.floor((across - 0.62) * 34);
  const isLamp = lamp >= 0 && lamp < 9 && lamp % 2 === 0 && inUnit > 0.42 && inUnit < 0.74;
  if (isLamp) {
    const beat = Math.sin(time * (0.9 + (hash % 7) * 0.22) + lamp * 1.7 + hash);
    const color = (hash >> 3) % 5 === 0 ? AMBER_LAMP : GREEN_LAMP;
    return { glyph: "█", color, brightness: 0.45 + beat * 0.35, glows: true };
  }
  const isVent = across < 0.56 && ((across * 46) % 1 < 0.45) && inUnit > 0.3 && inUnit < 0.86;
  return plain("█", IRON, isVent ? 0.08 : 0.24 + (hash % 4) * 0.02);
}

function paintReel(x: number, y: number, turned: number, wear: number, seed: number): Paint | null {
  const fromMiddle = Math.hypot(x, y);
  if (fromMiddle > 0.185) return null;
  if (fromMiddle > 0.17) return plain("█", BLACK, 1);
  if (fromMiddle < 0.035) return plain("█", RED, 0.8);
  const angle = Math.atan2(y, x) + turned;
  const isHole = fromMiddle > 0.06 && fromMiddle < 0.125 && ((angle / (Math.PI * 2)) * 3 + 9) % 1 < 0.42;
  if (isHole) return plain("█", BLACK, 0.9);
  /* Somebody has torn off the tape. */
  const isTape = fromMiddle > 0.13 && !(wear > 0 && seed % 3 === 0);
  return isTape ? plain("█", [74, 50, 38], 0.95) : plain("█", IRON, 0.85);
}

function paintLamps(across: number, aboveFloor: number, seed: number, time: number, wear: number): Paint {
  const column = Math.floor((across - 0.12) * 16);
  const row = Math.floor((aboveFloor - 0.78) * 16);
  const isLamp = ((across - 0.12) * 16) % 1 > 0.3 && ((aboveFloor - 0.78) * 16) % 1 > 0.35;
  if (!isLamp) return plain("█", BLACK, 1);
  const hash = hashTile(column + (seed % 499) * 13, row);
  const isDead = wear > 0 && hash % 23 !== 0;
  if (isDead) return plain("█", IRON, 0.3);
  /* Slowly, each in its own rhythm. */
  const glow = 0.5 + Math.sin(time * (0.8 + (hash % 5) * 0.35) + hash) * 0.45;
  return { glyph: "█", color: LAMP_COLORS[hash % LAMP_COLORS.length], brightness: Math.max(0.12, glow), glows: true };
}

/* ---------- floors, stairs and ceilings ---------- */

const LINOLEUM: Color[] = [
  [112, 80, 54],
  [92, 66, 46],
];
const CONCRETE: Color = [104, 102, 98];
const WATER: Color = [26, 34, 38];

/* Linoleum that has been walked on for fifty years. What is under it is worse. */
export function paintOldFloor(x: number, y: number, surface: Surface, wear: number, frost: number): Paint {
  const tileX = Math.floor(x);
  const tileY = Math.floor(y);
  const insideX = x - tileX;
  const insideY = y - tileY;
  const patch = hashTile(Math.floor(x * 3), Math.floor(y * 3)) % 100;
  const speck = hashTile(Math.floor(x * 22), Math.floor(y * 22)) % 100;
  const isIce = frost > 0.15 && patch < frost * 58 && speck < 88;
  if (isIce) return plain("█", ICE, 0.46 + (patch % 6) * 0.012 + (speck % 3) * 0.012);
  if (surface === "step") return plain("█", CONCRETE, speck < 12 ? 0.42 : 0.56);

  const isPuddle = frost < 0.05 && wear > 0 && hashTile(tileX, tileY) % 17 === 0;
  if (isPuddle && Math.hypot(insideX - 0.5, (insideY - 0.5) * 1.3) < 0.36 + Math.sin(x * 9 + y * 7) * 0.05) {
    return plain("█", WATER, speck > 94 ? 1.8 : 1);
  }
  const isTorn = patch < 15 * wear && speck < 84;
  if (isTorn) return plain("█", CONCRETE, 0.4 + (speck % 9) * 0.012);
  const isSeam = insideX < 0.02 || insideY < 0.02;
  if (isSeam) return plain("█", LINOLEUM[1], 0.42);
  const isDark = (Math.floor(x * 2) + Math.floor(y * 2)) % 2 === 0;
  return plain("█", LINOLEUM[isDark ? 1 : 0], 0.68 - wear * 0.1 + (speck % 7) * 0.008);
}

/* Concrete, with an edge that people have worn round. */
export function paintOldStep(across: number, belowTop: number): Paint {
  if (belowTop < 0.045) return plain("█", CONCRETE, 1.05);
  return plain("█", CONCRETE, 0.44 + Math.sin(across * 9) * 0.03);
}

/* Where a floor has fallen in: the edge of the slab with the steel sticking out, and then only darkness. */
export function paintOldCliff(across: number, belowTop: number): Paint {
  if (belowTop < 0.2) {
    const isSteel = belowTop > 0.08 && belowTop < 0.13 && (across * 6) % 1 < 0.2;
    return plain("█", isSteel ? RUST : CONCRETE, isSteel ? 0.9 : 0.78);
  }
  const fading = Math.max(0.12, 0.6 - belowTop * 0.12);
  const brick = paintBricks(across, belowTop);
  return { ...brick, brightness: brick.brightness * fading * 1.4 };
}

const PLANK: Color = [146, 108, 66];
const CRATE_HEIGHT = 0.5;

/* Nailed together from planks. */
export function paintOldCrate(across: number, belowTop: number): Paint {
  const down = (belowTop % CRATE_HEIGHT) / CRATE_HEIGHT;
  const isFrame = across < 0.11 || across > 0.89 || down < 0.13 || down > 0.87;
  if (isFrame) {
    const toSide = Math.min(across, 1 - across);
    const toEdge = Math.min(down, 1 - down);
    const isNail = Math.hypot(toSide - 0.055, toEdge - 0.07) < 0.02;
    return plain("█", isNail ? IRON : PLANK, 0.8);
  }
  if (isOnText("ИСВ", (across - 0.33) / 0.34, (down - 0.36) / 0.28)) return plain("█", BLACK, 1);
  const isGap = (down * 5.4) % 1 < 0.12;
  return plain("█", PLANK, isGap ? 0.2 : 0.56 + (hashTile(Math.floor(down * 5.4), 3) % 5) * 0.03);
}

const TUBE: Color = [255, 236, 190];
const DEAD_TUBE: Color = [150, 152, 146];

/* Slabs, and a strip light on some of them. isLit: the lamps in this part still work. */
export function paintOldCeiling(x: number, y: number, isLit: boolean, wear: number, time: number): Paint {
  const insideX = x - Math.floor(x);
  const insideY = y - Math.floor(y);
  const hash = hashTile(Math.floor(x), Math.floor(y));
  const hasTube = hash % 7 === 0;
  if (hasTube && insideX > 0.36 && insideX < 0.64 && insideY > 0.04 && insideY < 0.96) {
    const isTube = insideX > 0.45 && insideX < 0.55 && insideY > 0.09 && insideY < 0.91;
    if (!isTube) return plain("█", IRON, 0.5);
    if (!isLit) return plain("█", DEAD_TUBE, 0.6);
    const hum = 0.94 + Math.sin(time * 1.3 + hash) * 0.06;
    return { glyph: "█", color: TUBE, brightness: hum, glows: true };
  }
  const isJoint = insideX < 0.03 || (insideY < 0.03 && Math.floor(y) % 2 === 0);
  if (isJoint) return plain("█", BLACK, 0.7);
  const patch = hashTile(Math.floor(x * 2.5), Math.floor(y * 2.5) + 71) % 100;
  if (patch < 13 * wear) return plain("█", DAMP, 0.42);
  return plain("█", WHITEWASH, 0.44 - wear * 0.1 + (patch % 6) * 0.008);
}
