/* What a basement looks like: whitewash with damp in it, tar at the bottom, and slats with gaps to look
   through. Heights are drawn for somebody whose eyes are at 0.62, like in houseView.ts. */

import { entranceAt, isSlats, isStairDoorTile, LAMPS } from "./basement";
import { HOUSE_COLORS } from "./houseFront";
import type { Panel } from "./houseRays";
import { tileAt, tileIndex, type Level } from "./level";
import { isOnDigit } from "./pixelDigits";
import type { Color } from "./screen";
import type { Point } from "./types";
import { hashTile, plain, type Paint } from "./walls";

const WHITEWASH: Color = [176, 170, 154];
const DAMP: Color = [104, 108, 92];
const TAR: Color = [34, 32, 34];
const CONCRETE: Color = [116, 112, 106];
const STEEL: Color = [96, 104, 108];
const WOOD: Color = [142, 104, 66];
const LAMP: Color = [255, 220, 150];

/* ---------- walls ---------- */

interface WallSpot {
  tileX: number;
  tileY: number;
  /* From 0 to 1, from left to right. */
  across: number;
}

/* isDoorSide: the side of the wall that the doors to the stairs are in. */
export function paintBasementWall(
  house: number,
  { tileX, tileY, across }: WallSpot,
  aboveFloor: number,
  isDoorSide: boolean,
): Paint {
  if (isDoorSide && isStairDoorTile(tileX, tileY)) {
    return paintSteelDoor(across, aboveFloor, entranceAt(tileX) + 1, HOUSE_COLORS[house]);
  }
  if (aboveFloor < 0.12) return plain("█", TAR, 0.9);
  const place = tileX + tileY * 3 + across;
  /* The water comes up from below, and stops at a different height everywhere. */
  const dampUntil = 0.26 + Math.sin(place * 1.7) * 0.08 + Math.sin(place * 4.3) * 0.04;
  if (aboveFloor < dampUntil) return plain("█", DAMP, 0.55 + aboveFloor * 0.5);
  const hash = hashTile(tileX * 9 + Math.floor(across * 9), tileY * 7 + Math.floor(aboveFloor * 11));
  const isPeeled = hash % 41 === 0;
  return plain("█", isPeeled ? CONCRETE : WHITEWASH, 0.56 + (hash % 5) * 0.014);
}

/* Goes up to the entrance with this number. From the hall it's the same door, with an arrow down. */
export function paintSteelDoor(across: number, aboveFloor: number, entrance: number | null, color: Color): Paint {
  const isDoor = across > 0.12 && across < 0.88 && aboveFloor < 0.86;
  if (!isDoor) {
    const isFrame = across > 0.07 && across < 0.93 && aboveFloor < 0.9;
    return plain("█", isFrame ? CONCRETE : WHITEWASH, isFrame ? 0.4 : 0.56);
  }
  const isEdge = across < 0.15 || across > 0.85 || aboveFloor > 0.83 || Math.abs(aboveFloor - 0.44) < 0.012;
  if (isEdge) return plain("█", STEEL, 0.36);
  const isHandle = across > 0.76 && across < 0.81 && aboveFloor > 0.36 && aboveFloor < 0.52;
  if (isHandle) return plain("█", STEEL, 1.2);
  const x = (across - 0.36) / 0.28;
  const y = (0.78 - aboveFloor) / 0.26;
  const isSign = entrance === null ? isArrowDown(x, y) : isOnDigit(entrance, x, y);
  if (isSign) return plain("█", color, 1);
  const rust = hashTile(Math.floor(across * 14), Math.floor(aboveFloor * 14)) % 23 === 0;
  return plain("█", rust ? WOOD : STEEL, 0.62);
}

function isArrowDown(x: number, y: number): boolean {
  if (x < 0 || x > 1 || y < 0 || y > 1) return false;
  const isShaft = Math.abs(x - 0.5) < 0.12 && y < 0.6;
  const isHead = y >= 0.5 && Math.abs(x - 0.5) < (1 - y) * 0.9;
  return isShaft || isHead;
}

/* ---------- slats ---------- */

const PLANKS = 5;
const GAP = 0.28;

/* Planks with gaps, through the middle of the tile. Where two fences meet, there are two. */
export function slatsOn(level: Level, x: number, y: number): Panel[] {
  const isFence = (tileX: number, tileY: number) => {
    const tile = tileAt(level, tileX, tileY);
    return isSlats(tile) || tile === "#";
  };
  const isAcross = isFence(x - 1, y) || isFence(x + 1, y);
  const isUpDown = isFence(x, y - 1) || isFence(x, y + 1);
  const fences: Panel[] = [];
  if (isAcross) fences.push(fence({ x, y: y + 0.5 }, { x: x + 1, y: y + 0.5 }));
  if (isUpDown && (!isAcross || isSlats(tileAt(level, x, y + 1)))) {
    fences.push(fence({ x: x + 0.5, y }, { x: x + 0.5, y: y + 1 }));
  }
  return fences;
}

function fence(from: Point, to: Point): Panel {
  return {
    from,
    to,
    topHeight: Infinity,
    hasGap: (across) => (across * PLANKS) % 1 > 1 - GAP,
    paint: (across, height) => {
      const plank = Math.floor(across * PLANKS);
      const isNail = Math.abs(height - 0.35) < 0.03 || Math.abs(height - 1.3) < 0.03;
      const grain = (hashTile(plank + Math.floor(from.x * 5), Math.floor(from.y)) % 10) / 40;
      return plain("█", WOOD, isNail ? 0.32 : 0.55 + grain);
    },
  };
}

/* ---------- floor and ceiling ---------- */

export function paintBasementFloor(x: number, y: number): Paint {
  const hash = hashTile(Math.floor(x * 5), Math.floor(y * 5));
  /* It's always wet somewhere. */
  const puddle = Math.sin(x * 1.3) * Math.sin(y * 1.9 + x * 0.4);
  if (puddle > 0.82) return plain("█", DAMP, 0.75);
  return plain("█", CONCRETE, 0.36 + (hash % 7) * 0.016);
}

const LAMP_SIZE = 0.13;

export function paintBasementCeiling(level: Level, x: number, y: number): Paint {
  const lamp = LAMPS.find((place) => Math.hypot(place.x - x, place.y - y) < LAMP_SIZE);
  if (lamp) {
    const isOn = level.light[tileIndex(level, lamp.x, lamp.y)] > 0.3;
    return isOn ? { glyph: "█", color: LAMP, brightness: 1, glows: true } : plain("█", STEEL, 0.5);
  }
  const isBeam = x % 3 < 0.16;
  return plain("█", CONCRETE, isBeam ? 0.3 : 0.44);
}
