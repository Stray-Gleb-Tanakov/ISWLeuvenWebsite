/* What walls, floors and ceilings look like. These follow the RPG's first-person view: one colour per
   floor, server racks when you're close, and blinking lamps in the distance. */

import type { MetalDoor, Surface } from "./level";
import type { Color } from "./screen";
import type { VentState } from "./types";
import { paintDecoration } from "./wallDecorations";
import { FLATS } from "./specialConfig";

export interface Paint {
  glyph: string;
  color: Color;
  brightness: number;
  /* Lamps stay visible in the dark. */
  glows: boolean;
}

/* The RPG's floor colours (.fp-floor-0 to .fp-floor-5 in game.css). */
const FLOOR_COLORS: Color[] = [
  [37, 208, 128],
  [52, 214, 244],
  [247, 172, 38],
  [138, 223, 32],
  [174, 163, 245],
  [241, 95, 168],
];
const LAMP: Color = [76, 240, 158];
const LED_GREEN: Color = [64, 220, 116];
const LED_AMBER: Color = [245, 180, 60];
const LED_RED: Color = [255, 71, 71];
const DOOR: Color = [255, 191, 26];
const HAZARD_BLACK: Color = [52, 44, 24];

const RACK_UNITS = 7;
/* Beyond this distance a rack is a plain wall with lamps on it. */
const RACK_DETAIL_DISTANCE = 4.5;

export const floorColor = (floor: number) => FLOOR_COLORS[floor];

/* A fixed random number for a tile, so that a wall looks the same every frame. */
export function hashTile(x: number, y: number): number {
  let hash = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/* A spot on a wall: across and down both run from 0 to 1. */
export interface WallSpot {
  hash: number;
  across: number;
  down: number;
  distance: number;
}

export function paintWall(spot: WallSpot, floor: number, time: number): Paint {
  const color = floorColor(floor);
  const isSeam = spot.across < 0.04 || spot.across > 0.96;
  if (isSeam) return plain("│", color, 0.35);
  const isEdge = spot.down < 0.03 || spot.down > 0.97;
  if (isEdge) return plain("█", color, 0.45);

  const isPanel = spot.hash % 4 === 0;
  if (!isPanel) return paintRack(spot, color, time);
  const hasLamp = spot.hash % 8 === 0;
  if (hasLamp) return paintLampPanel(spot, color, time);
  return paintDecoration(floor, spot, color, time) ?? paintFlatPanel(spot, color);
}

function plain(glyph: string, color: Color, brightness: number): Paint {
  return { glyph, color, brightness, glows: false };
}

/* A flat wall with a lamp that slowly goes on and off. */
function paintLampPanel(spot: WallSpot, color: Color, time: number): Paint {
  const { hash, across, down } = spot;
  const isLamp = across > 0.42 && across < 0.58 && down > 0.22 && down < 0.42;
  if (!isLamp) return paintFlatPanel(spot, color);
  const glow = 0.55 + Math.sin(time * 0.9 + (hash % 63)) * 0.45;
  return { glyph: "█", color: LAMP, brightness: 0.15 + glow * 0.75, glows: true };
}

function paintFlatPanel({ down }: WallSpot, color: Color): Paint {
  const isJoint = Math.abs(down - 0.5) < 0.012;
  return isJoint ? plain("─", color, 0.35) : plain("█", color, 0.62);
}

export interface ShaftSpot {
  hash: number;
  across: number;
  /* Measured from where the fall began. */
  height: number;
}

/* This high between two rings of light. They pass less than twice per second. */
const RING_DISTANCE = 9;

/* A wall that goes by at full speed: the lamps are streaks, and only the big things keep a shape.
   Everything changes slowly from top to bottom, otherwise it would flicker. */
export function paintShaftWall({ hash, across, height }: ShaftSpot, floor: number): Paint {
  const color = floorColor(floor);
  const inRing = height - Math.floor(height / RING_DISTANCE) * RING_DISTANCE;
  if (inRing < 0.7) {
    const edge = 1 - Math.abs(inRing - 0.35) / 0.35;
    return { glyph: "█", color: HAZARD, brightness: 0.15 + edge * 0.45, glows: true };
  }
  const isStreak = across > 0.1 && across < 0.17;
  if (isStreak) {
    const glow = 0.35 + 0.3 * Math.sin(height * 0.9 + (hash % 63));
    return { glyph: "█", color: ledColor(hash), brightness: glow, glows: true };
  }
  const isPipe = hash % 5 === 0 && across > 0.55 && across < 0.8;
  if (isPipe) return plain("█", METAL, across < 0.6 ? 0.9 : 0.55);
  const isSeam = across < 0.03 || across > 0.97;
  const isGroove = (across * 9) % 1 < 0.18;
  return plain("█", color, isSeam || isGroove ? 0.3 : 0.5 + (hash % 5) * 0.03);
}

/* A server rack: seven units with a lamp, and vents or drive bays next to it. */
function paintRack(spot: WallSpot, color: Color, time: number): Paint {
  const { hash, across, down, distance } = spot;
  const unit = Math.floor(down * RACK_UNITS);
  const downInUnit = down * RACK_UNITS - unit;

  const isLed = across > 0.1 && across < 0.19 && downInUnit > 0.35 && downInUnit < 0.75;
  if (isLed) return paintLed(hash + unit * 31, time);
  if (distance > RACK_DETAIL_DISTANCE) return plain("█", color, 0.62);

  if (downInUnit < 0.14) return plain("─", color, 0.3);
  const isFrontPlate = across > 0.25 && across < 0.86;
  const unitKind = (unit + hash) % 3;
  if (!isFrontPlate || unitKind === 2) return plain("█", color, 0.62);
  if (unitKind === 0) return plain("░", color, 0.7);

  const isBayGap = (across * 12) % 1 < 0.25;
  return isBayGap ? plain("│", color, 0.35) : plain("▓", color, 0.85);
}

function paintLed(seed: number, time: number): Paint {
  const speed = 0.7 + (seed % 5) * 0.25;
  const isOn = Math.sin(time * speed + (seed % 97)) > -0.3;
  return { glyph: "■", color: ledColor(seed), brightness: isOn ? 0.95 : 0.12, glows: isOn };
}

function ledColor(seed: number): Color {
  if (seed % 13 === 0) return LED_RED;
  if (seed % 9 === 0) return LED_AMBER;
  return LED_GREEN;
}

/* A locked door: amber, with a strip of hazard tape. */
export function paintDoor(across: number, down: number): Paint {
  const isTape = down > 0.42 && down < 0.56;
  if (isTape) {
    const isYellow = Math.floor(across * 12 + down * 10) % 2 === 0;
    return plain("█", isYellow ? DOOR : HAZARD_BLACK, 0.9);
  }
  const isFrame = across < 0.07 || across > 0.93 || down < 0.05;
  return isFrame ? plain("█", DOOR, 0.75) : plain("▒", DOOR, 0.45);
}

const STEEL: Color = [134, 146, 158];
const STEEL_DARK: Color = [46, 52, 60];
const SAFETY_WHITE: Color = [236, 238, 232];
/* Three pixels wide and five high. */
const DIGITS = [
  "111101101101111",
  "010110010010111",
  "111001111100111",
  "111001111001111",
  "101101111001001",
  "111100111001111",
  "111100111101111",
  "111001010010010",
  "111101111101111",
  "111101111001111",
];
const DIGIT = { width: 0.5, bottom: 0.56, height: 0.8 };

/* Steel slats with a number on them. aboveEdge is the height above the bottom edge of the door, so
   everything on it moves along when it slides. across runs over the whole door, in tiles. */
export function paintMetalDoor(door: MetalDoor, across: number, aboveEdge: number): Paint {
  const fromMiddle = across - door.tiles.length / 2;
  if (aboveEdge < 0.14) return paintHazardEdge(across, aboveEdge);
  const isLamp = aboveEdge > 1.46 && aboveEdge < 1.54 && Math.abs(fromMiddle) < 0.3;
  if (isLamp) {
    const color = door.state === "closed" ? LED_RED : LED_AMBER;
    return { glyph: "█", color, brightness: 0.9, glows: true };
  }
  const digitX = Math.floor((fromMiddle / DIGIT.width + 0.5) * 3);
  const digitY = 4 - Math.floor(((aboveEdge - DIGIT.bottom) / DIGIT.height) * 5);
  const isOnDigit = digitX >= 0 && digitX < 3 && digitY >= 0 && digitY < 5;
  if (isOnDigit && DIGITS[door.number % 10][digitY * 3 + digitX] === "1") {
    return plain("█", SAFETY_WHITE, 0.95);
  }
  const isFrame = across < 0.06 || across > door.tiles.length - 0.06;
  const isGap = aboveEdge % 0.2 < 0.03;
  if (isFrame || isGap) return plain("█", STEEL_DARK, 0.8);
  return plain(aboveEdge % 0.2 > 0.16 ? "█" : "▓", STEEL, 0.6);
}

const PANEL: Color = [146, 146, 150];
const WINDOW_FRAME: Color = [206, 206, 202];
const DARK_WINDOW: Color = [58, 70, 92];
const KITCHEN_LIGHT: Color = [255, 204, 116];
/* One window in so many has a light on. */
const DARK_WINDOWS = 11;

export interface FlatSpot {
  /* The tile of the wall. */
  tileX: number;
  tileY: number;
  across: number;
  /* Counted from the roof, in tiles. */
  belowTop: number;
}

/* An apartment block made of concrete panels: one window per tile and per floor. */
export function paintFlats({ tileX, tileY, across, belowTop }: FlatSpot, isSomebodyHome: boolean): Paint {
  const floor = Math.floor(belowTop / FLATS.floorHeight);
  const down = (belowTop % FLATS.floorHeight) / FLATS.floorHeight;
  const isJoint = across < 0.03 || down < 0.03;
  if (isJoint) return plain("█", PANEL, 0.45);
  const isWindow = across > 0.24 && across < 0.76 && down > 0.28 && down < 0.72;
  if (!isWindow) return plain("█", PANEL, 0.7);
  const isFrame = across < 0.28 || across > 0.72 || down < 0.32 || down > 0.68;
  if (isFrame || Math.abs(across - 0.5) < 0.02) return plain("█", WINDOW_FRAME, 0.85);
  const { ownWindow } = FLATS;
  const isOwn =
    tileX === ownWindow.tileX && tileY === ownWindow.tileY && floor === ownWindow.floor;
  const isNeighbourUp = hashTile(tileX * 53 + tileY, floor) % DARK_WINDOWS === 0;
  const isLit = isOwn ? isSomebodyHome : isNeighbourUp;
  if (isLit) return { glyph: "█", color: KITCHEN_LIGHT, brightness: 1, glows: true };
  return plain("█", DARK_WINDOW, 0.7);
}

const CONCRETE: Color = [122, 126, 132];
const POWER_ON: Color = [255, 186, 66];
const POWER_OFF: Color = [120, 28, 26];

/* The bunker in the snow, with a strip light just under its roof. */
export function paintConcrete(across: number, belowTop: number, hasPower: boolean): Paint {
  const isLight = belowTop > 0.32 && belowTop < 0.46 && across > 0.1 && across < 0.9;
  if (isLight && hasPower) return { glyph: "█", color: POWER_ON, brightness: 1, glows: true };
  if (isLight) return plain("█", POWER_OFF, 0.6);
  const isJoint = across < 0.03 || across > 0.97 || Math.abs(belowTop - 1.3) < 0.02;
  if (isJoint) return plain("█", CONCRETE, 0.4);
  /* The holes that are left from pouring it. */
  const isHole = Math.abs(across - 0.5) < 0.05 && Math.abs((belowTop % 0.9) - 0.75) < 0.04;
  if (isHole) return plain("█", CONCRETE, 0.25);
  const stain = Math.sin(across * 9 + belowTop * 3) * 0.05;
  return plain("█", CONCRETE, 0.68 + stain);
}

const VENT_METAL: Color = [120, 130, 138];
const VENT_HOLE: Color = [6, 7, 8];
const VENT_SIZE = { left: 0.18, right: 0.82, halfHeight: 0.24 };

/* Null when this spot of the wall is outside of the vent. above is the height above its middle. */
export function paintVent(
  state: VentState,
  across: number,
  above: number,
  time: number,
): Paint | null {
  const { left, right, halfHeight } = VENT_SIZE;
  /* A rattling grille shakes in its frame. */
  const shake = state === "rattling" ? Math.sin(time * 60) * 0.025 : 0;
  const x = (across + shake - left) / (right - left);
  const y = (halfHeight - above + shake) / (halfHeight * 2);
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;

  const isFrame = x < 0.08 || x > 0.92 || y < 0.1 || y > 0.9;
  if (isFrame) return plain("█", VENT_METAL, 0.8);
  if (state === "open") return plain("█", VENT_HOLE, 1);
  const isSlat = (y * 6) % 1 < 0.55;
  return isSlat ? plain("▓", VENT_METAL, 0.55) : plain("█", VENT_HOLE, 1);
}

/* ---------- floors, stairs and furniture ---------- */

const WOOD: Color = [168, 116, 66];
const CARDBOARD: Color = [176, 134, 82];
const TAPE: Color = [214, 190, 140];
const METAL: Color = [128, 140, 150];
const HAZARD: Color = [255, 191, 26];

/* The floor itself has the colour of the building's floor. Furniture has its own. */
function surfaceColor(surface: Surface, floor: number): Color {
  switch (surface) {
    case "table":
      return WOOD;
    case "crate":
      return CARDBOARD;
    case "platform":
    case "lift":
    case "bridge":
    case "fan":
      return METAL;
    default:
      return FLOOR_COLORS[floor];
  }
}

/* Floor characters from close by to far away, as in the RPG. */
const FLOOR_GLYPHS = [
  { maxDistance: 2, glyph: "=", brightness: 0.5 },
  { maxDistance: 4, glyph: "-", brightness: 0.44 },
  { maxDistance: 8, glyph: "·", brightness: 0.4 },
  { maxDistance: Infinity, glyph: ".", brightness: 0.36 },
];

export interface GroundSpot {
  x: number;
  y: number;
  distance: number;
  surface: Surface;
}

export function paintGround(spot: GroundSpot, floor: number, time: number): Paint {
  const { distance, surface } = spot;
  const x = spot.x - Math.floor(spot.x);
  const y = spot.y - Math.floor(spot.y);
  const color = surfaceColor(surface, floor);
  const seamWidth = 0.03 + distance * 0.008;
  const isSeam = x < seamWidth || y < seamWidth;

  switch (surface) {
    case "table":
      return plain("█", color, isSeam ? 0.55 : 0.8);
    case "crate": {
      const isTape = Math.abs(x - 0.5) < 0.07;
      return isTape ? plain("█", TAPE, 0.85) : plain("▓", color, isSeam ? 0.4 : 0.75);
    }
    case "platform":
      return plain(isSeam ? "█" : "▒", color, isSeam ? 0.75 : 0.55);
    case "lift":
      return paintLiftFloor(x, y);
    case "bridge": {
      /* A metal grating: thin bars with nothing in between. */
      const isBar = (x * 7) % 1 < 0.4 || (y * 7) % 1 < 0.4;
      return isBar ? plain("█", color, isSeam ? 0.85 : 0.6) : plain(" ", color, 0.1);
    }
    case "fan":
      return paintFloorFan(x, y, time);
    case "void":
      return plain(" ", color, 0);
    case "snow":
      return plain("█", SNOW, 0.95);
    default: {
      const page = surface === "paper" && paintPages(spot);
      if (page) return page;
      const style = FLOOR_GLYPHS.find(({ maxDistance }) => distance < maxDistance)!;
      if (isSeam) return plain("─", color, style.brightness * 1.5);
      return plain(style.glyph, color, style.brightness);
    }
  }
}

export const SNOW: Color = [204, 220, 240];
const PAPER: Color = [226, 222, 210];
const PAGES_PER_TILE = 3;

/* Printed pages, each at its own angle. Null between them. */
function paintPages({ x, y }: GroundSpot): Paint | null {
  const hash = hashTile(Math.floor(x), Math.floor(y));
  for (let page = 0; page < PAGES_PER_TILE; page++) {
    const seed = hashTile(hash % 1000, page);
    const angle = (seed % 63) / 10;
    const offsetX = x - Math.floor(x) - 0.2 - ((seed >> 4) % 60) / 100;
    const offsetY = y - Math.floor(y) - 0.2 - ((seed >> 9) % 60) / 100;
    const across = offsetX * Math.cos(angle) + offsetY * Math.sin(angle);
    const down = offsetY * Math.cos(angle) - offsetX * Math.sin(angle);
    if (Math.abs(across) > 0.15 || Math.abs(down) > 0.2) continue;
    const isText = Math.abs(across) < 0.11 && Math.abs(down) < 0.16 && (down * 18 + 9) % 1 < 0.4;
    return plain("█", PAPER, isText ? 0.4 : 0.85);
  }
  return null;
}

/* The only thing between the player and the void. It glows a little. */
export function paintVoidEdge(x: number, y: number): Paint {
  const isYellow = Math.floor((x + y) * 6) % 2 === 0;
  return { glyph: "█", color: isYellow ? HAZARD : HAZARD_BLACK, brightness: 0.55, glows: true };
}

const FAN_BLADES = 4;

function paintFloorFan(x: number, y: number, time: number): Paint {
  const fromCentre = Math.hypot(x - 0.5, y - 0.5) * 2;
  if (fromCentre > 0.92) return plain("▒", METAL, 0.5);
  if (fromCentre > 0.82) return { glyph: "█", color: HAZARD, brightness: 0.6, glows: true };
  const angle = Math.atan2(y - 0.5, x - 0.5) / (Math.PI * 2) + 1;
  const isBlade = (angle * FAN_BLADES + time * 3) % 1 < 0.45;
  return isBlade ? plain("█", METAL, 0.85) : plain("█", VENT_HOLE, 1);
}

/* Metal with a glowing yellow edge, so it can be found in the dark. */
function paintLiftFloor(x: number, y: number): Paint {
  const isEdge = x < 0.1 || x > 0.9 || y < 0.1 || y > 0.9;
  if (!isEdge) return plain("▒", METAL, 0.6);
  return { glyph: "█", color: HAZARD, brightness: 0.8, glows: true };
}

export interface RiserSpot {
  surface: Surface;
  /* 0 to 1. */
  across: number;
  /* How far below the top edge, and how high the whole front is. In tiles. */
  belowTop: number;
  height: number;
}

/* The front of something that is higher than the floor before it. */
export function paintRiser(spot: RiserSpot, floor: number): Paint {
  const { surface, across, belowTop, height } = spot;
  const color = surfaceColor(surface, floor);
  const isTopEdge = belowTop < 0.05;

  switch (surface) {
    case "table":
      return paintDesk(across, belowTop, color);
    case "crate":
      return paintCrate(across, belowTop % 0.5, color);
    case "platform":
    case "lift":
    case "bridge":
      if (belowTop < 0.09) return paintHazardEdge(across, belowTop);
      return plain(across % 0.5 < 0.03 ? "│" : "▓", color, belowTop % 1 < 0.04 ? 0.3 : 0.5);
    default:
      /* Stairs: a bright edge, so every step can be seen. */
      return plain("█", color, isTopEdge ? 1.1 : 0.42 + 0.12 * (1 - belowTop / height));
  }
}

function paintHazardEdge(across: number, belowTop: number): Paint {
  const isYellow = Math.floor(across * 10 + belowTop * 10) % 2 === 0;
  return plain("█", isYellow ? HAZARD : HAZARD_BLACK, 0.85);
}

/* A table top, and drawers under it. */
function paintDesk(across: number, belowTop: number, color: Color): Paint {
  if (belowTop < 0.08) return plain("█", color, 1.05);
  const isGap = belowTop % 0.18 < 0.03 || across < 0.05 || across > 0.95;
  if (isGap) return plain("█", color, 0.2);
  const isHandle = Math.abs(across - 0.5) < 0.09 && belowTop % 0.18 > 0.08 && belowTop % 0.18 < 0.12;
  return isHandle ? plain("█", METAL, 0.9) : plain("▓", color, 0.55);
}

function paintCrate(across: number, belowTop: number, color: Color): Paint {
  const isEdge = across < 0.05 || across > 0.95 || belowTop < 0.04;
  if (isEdge) return plain("█", color, 0.35);
  const isTape = Math.abs(across - 0.5) < 0.07;
  if (isTape) return plain("█", TAPE, 0.8);
  const isLabel = across > 0.62 && across < 0.88 && belowTop > 0.14 && belowTop < 0.32;
  return isLabel ? plain("▒", [230, 230, 220], 0.8) : plain("▓", color, 0.7);
}

/* With strip lights here and there. In a dark room they are off: then time is null. */
export function paintCeiling(x: number, y: number, floor: number, time: number | null): Paint {
  const color = FLOOR_COLORS[floor];
  const hash = hashTile(Math.floor(x), Math.floor(y));
  const acrossTile = x - Math.floor(x);
  const alongTile = y - Math.floor(y);
  const isLight = hash % 11 === 0 && acrossTile > 0.4 && acrossTile < 0.6 && alongTile < 0.9;
  if (isLight && time === null) return plain("█", color, 0.25);
  if (isLight && time !== null) {
    const glow = 0.75 + Math.sin(time * 0.7 + (hash % 63)) * 0.2;
    return { glyph: "█", color, brightness: glow, glows: true };
  }
  const isSeam = acrossTile < 0.05 || alongTile < 0.05;
  return plain(isSeam ? "·" : " ", color, 0.32);
}
