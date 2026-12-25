/* What walls, floors and ceilings look like. These follow the RPG's first-person view: one colour per
   floor, server racks when you're close, and blinking lamps in the distance. */

import type { Surface } from "./level";
import type { Color } from "./screen";
import type { VentState } from "./types";
import { paintDecoration } from "./wallDecorations";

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

export function paintGround(spot: GroundSpot, floor: number): Paint {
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
    default: {
      const style = FLOOR_GLYPHS.find(({ maxDistance }) => distance < maxDistance)!;
      if (isSeam) return plain("─", color, style.brightness * 1.5);
      return plain(style.glyph, color, style.brightness);
    }
  }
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
