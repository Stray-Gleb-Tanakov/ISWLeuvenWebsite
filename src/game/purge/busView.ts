/* The inside of line 2: cream-coloured plastic, brown rubber on the floor, two rows of round lamps, and big
   windows. What can be seen through those is in busOutside.ts. */

import { DOOR_TILE, INSIDE } from "./busRide";
import { RIDE } from "./busTexts";
import { isOnLatin, shapeOfLatin } from "./latin";
import type { Color } from "./screen";
import type { BusRide } from "./types";
import { hashTile, plain, type Paint } from "./walls";

const CREAM: Color = [206, 192, 156];
const OCHRE: Color = [150, 104, 56];
const STEEL: Color = [160, 164, 164];
const RUBBER: Color = [26, 25, 25];
const FLOOR: Color = [86, 74, 62];
const GROOVE: Color = [50, 44, 38];
const NIGHT: Color = [40, 54, 82];
const FROST: Color = [204, 218, 236];
const LAMP: Color = [255, 220, 158];
const DOT: Color = [255, 176, 66];
const PAPER: Color = [214, 206, 184];
const INK: Color = [66, 54, 48];

/* Heights above the floor, in tiles. */
const WINDOW = { bottom: 0.25, top: 0.8, frame: 0.05, split: 0.68 };
const WINDSHIELD = { bottom: 0.27, top: 0.82 };
const BACK_WINDOW = { bottom: 0.36, top: 0.78 };
const SIGN = { bottom: 0.855, top: 0.965, left: 0.1, right: 1.9 };
const MAP = { bottom: 0.84, top: 0.93 };
const DOOR = { bottom: 0.1, top: 0.84 };

const glass = (brightness: number): Paint => {
  return { glyph: "█", color: NIGHT, brightness, glows: true, seesThrough: true };
};
const frost = (): Paint => ({ glyph: "█", color: FROST, brightness: 0.42, glows: true });

export interface BusSpot {
  tileX: number;
  tileY: number;
  /* Along the wall, in tiles, from the left end of it. */
  along: number;
  height: number;
}

export function paintBusWall(spot: BusSpot, ride: BusRide, time: number): Paint {
  if (spot.tileY === 0) return paintFront(spot, ride, time);
  if (spot.tileY === INSIDE.height - 1) return paintBack(spot);
  const isAtDoor = spot.tileX === DOOR_TILE.x && spot.tileY === DOOR_TILE.y;
  return isAtDoor ? paintDoor(spot, ride) : paintSide(spot);
}

/* ---------- the long sides ---------- */

const across = ({ along }: BusSpot) => along - Math.floor(along);

function paintSide(spot: BusSpot): Paint {
  const x = across(spot);
  const { height } = spot;
  const { bottom, top, frame, split } = WINDOW;
  const isMap = spot.tileX === 0 && height > MAP.bottom && height < MAP.top && spot.tileY >= 3 && spot.tileY <= 5;
  if (isMap) return paintMap(spot.along - 3, (height - MAP.bottom) / (MAP.top - MAP.bottom));
  if (height > top || height < bottom) return paintPanel(spot);
  const toSide = Math.min(x, 1 - x);
  if (toSide < frame) return toSide < frame * 0.72 ? plain("█", STEEL, 0.62) : plain("█", RUBBER, 0.9);
  const toEdge = Math.min(height - bottom, top - height);
  if (toEdge < 0.016) return plain("█", RUBBER, 0.9);
  if (Math.abs(height - split) < 0.009) return plain("█", STEEL, 0.6);
  return paintGlass(x, height - bottom, spot.tileY * 7 + spot.tileX);
}

const HIGHEST_FROST = 0.11;

/* Ice flowers in the lower corners. Somebody has wiped the rest away with their sleeve. */
function paintGlass(x: number, up: number, seed: number): Paint {
  if (up > HIGHEST_FROST) return glass(1.25);
  const corner = Math.min(x, 1 - x);
  const grows = 0.085 - corner * 0.26 + Math.sin(x * 31 + seed) * 0.013 + Math.sin(x * 77 + seed * 3) * 0.007;
  return up < Math.max(0.012, grows) ? frost() : glass(1.25);
}

function paintPanel({ along, height }: BusSpot): Paint {
  if (height < 0.05) return plain("█", RUBBER, 1);
  const isRail = height > 0.205 && height < 0.23;
  if (isRail) return plain("█", STEEL, 0.6);
  const isLower = height < WINDOW.bottom;
  const seam = along * 2 - Math.floor(along * 2);
  if (seam < 0.014) return plain("█", isLower ? OCHRE : CREAM, 0.34);
  const speck = (hashTile(Math.floor(along * 34), Math.floor(height * 34) + 50) % 9) * 0.008;
  /* It's older than everybody who ever sat in it. */
  const stain = Math.max(0, Math.sin(along * 5.3 + height * 7) * Math.sin(along * 2.1)) * 0.08;
  return plain("█", isLower ? OCHRE : CREAM, (isLower ? 0.5 : 0.62) + speck - stain);
}

/* All the stops as dots on a line. There's one more dot than there are names. */
const STOPS = 6;

function paintMap(along: number, up: number): Paint {
  const share = along / 3;
  if (share < 0.02 || share > 0.98 || up < 0.1 || up > 0.9) return plain("█", STEEL, 0.5);
  const place = share * STOPS;
  const toStop = Math.abs(place - Math.floor(place) - 0.5) / STOPS;
  const isDot = Math.hypot(toStop * 34, (up - 0.36) * 4) < 0.62;
  if (isDot) return plain("█", OCHRE, 0.95);
  if (Math.abs(up - 0.36) < 0.07) return plain("█", INK, 0.9);
  const isName = up > 0.6 && up < 0.8 && Math.floor(place) < STOPS - 1 && toStop < 0.045 && (along * 26) % 1 < 0.6;
  return isName ? plain("█", INK, 0.8) : plain("█", PAPER, 0.8);
}

/* ---------- the front and the back ---------- */

/* The name of the next stop, in small lamps, over the windshield. */
function signOf({ step }: BusRide): string {
  const said = RIDE.slice(0, step).flatMap((item) => ("says" in item ? [item.says] : []));
  const last = said.reverse().find((line) => line.includes("Next stop:"));
  return last ? (last.split("Next stop:")[1] ?? "").replace(/[^A-Za-z ]/g, "").trim().toUpperCase() : "LINE 2";
}

function paintFront(spot: BusSpot, ride: BusRide, time: number): Paint {
  const { along, height } = spot;
  const { left, right } = SIGN;
  if (height > SIGN.bottom && height < SIGN.top && along - 1 > left && along - 1 < right) {
    const down = (SIGN.top - height) / (SIGN.top - SIGN.bottom);
    return paintSign((along - 1 - left) / (right - left), down, signOf(ride), time);
  }
  if (height < WINDSHIELD.bottom || height > WINDSHIELD.top) return paintPanel(spot);
  const isPillar = Math.abs(along - 2) < 0.028 || along < 1.05 || along > 2.95;
  if (isPillar) return plain("█", RUBBER, 0.9);
  /* As far as the wipers get. */
  const [x, y] = [((along * 2) % 2) / 2, height - WINDSHIELD.bottom];
  const fromWiper = Math.hypot((x - 0.5) * 1.1, y);
  return fromWiper > 0.46 ? frost() : glass(0.85);
}

function paintSign(x: number, down: number, text: string, time: number): Paint {
  const wide = (shapeOfLatin(text) * (SIGN.top - SIGN.bottom) * 0.62) / (SIGN.right - SIGN.left);
  const isText = text !== "" && isOnLatin(text, (x - 0.5 + wide / 2) / wide, (down - 0.19) / 0.62);
  /* One of the lamps has a loose wire. It goes on and off slowly. */
  const weak = x > 0.4 && x < 0.47 ? 0.75 + Math.sin(time * 2.1) * 0.2 : 1;
  return isText ? { glyph: "█", color: DOT, brightness: weak, glows: true } : plain("█", RUBBER, 0.8);
}

function paintBack(spot: BusSpot): Paint {
  const { along, height } = spot;
  const { bottom, top } = BACK_WINDOW;
  if (height < bottom || height > top || along < 1.2 || along > 2.8) return paintPanel(spot);
  const toEdge = Math.min(height - bottom, top - height, along - 1.2, 2.8 - along);
  if (toEdge < 0.02) return plain("█", RUBBER, 0.9);
  return paintGlass((along - 1.2) / 1.6, height - bottom + 0.02, 5);
}

/* Two halves that fold away to the sides when it's down on its knees. */
function paintDoor(spot: BusSpot, ride: BusRide): Paint {
  const x = across(spot);
  const { height } = spot;
  if (height > DOOR.top) return paintPanel(spot);
  const opens = ride.phase === "arrived" ? Math.min(1, ride.time / 0.8) : 1 - Math.min(1, isJustClosed(ride));
  const toMiddle = Math.abs(x - 0.5) * 2;
  if (toMiddle > 0.94) return plain("█", STEEL, 0.55);
  if (toMiddle < opens * 0.86) return { ...glass(1), color: FROST };
  const inHalf = (toMiddle - opens * 0.86) / (0.94 - opens * 0.86);
  const isFrame = inHalf < 0.12 || inHalf > 0.88 || height < DOOR.bottom + 0.07 || Math.abs(height - 0.42) < 0.025;
  return isFrame || height > DOOR.top - 0.03 ? plain("█", OCHRE, 0.55) : glass(0.75);
}

const isJustClosed = ({ phase, time }: BusRide): number => (phase === "gettingUp" ? time / 0.8 : 1);

/* ---------- above and below ---------- */

export function paintBusFloor(x: number, y: number): Paint {
  const isAisle = Math.abs(x - 2) < 0.44;
  const groove = isAisle ? (x * 22) % 1 : (y * 6) % 1;
  if (groove < (isAisle ? 0.3 : 0.06)) return plain("█", GROOVE, 0.7);
  /* The snow of the last person who got on. */
  const wet = Math.sin(x * 9 + 1) + Math.sin(y * 7) + Math.sin(x * 4 + y * 5);
  const isPuddle = isAisle && y < 5 && wet > 1.75;
  if (isPuddle) return plain("█", FROST, 0.4);
  const speck = (hashTile(Math.floor(x * 30), Math.floor(y * 30)) % 9) * 0.012;
  return plain("█", FLOOR, 0.55 + speck);
}

/* From the middle to both sides. */
const LAMPS_BESIDE = 0.58;

export function paintBusCeiling(x: number, y: number, time: number): Paint {
  const inTile = y - Math.floor(y) - 0.5;
  const toLamp = Math.abs(x - 2) - LAMPS_BESIDE;
  const fromLamp = Math.sqrt(toLamp * toLamp + inTile * inTile);
  if (fromLamp < 0.085) {
    /* Two of them have given up, and one can't decide. */
    const number = Math.floor(y) * 2 + (x > 2 ? 1 : 0);
    if (number === 7 || number === 14) return plain("█", CREAM, 0.4);
    const unsure = number === 9 ? 0.72 + Math.sin(time * 1.7) * 0.2 : 0.96;
    return { glyph: "█", color: LAMP, brightness: unsure, glows: true };
  }
  if (fromLamp < 0.11) return plain("█", STEEL, 0.6);
  const isJoint = Math.abs(inTile) > 0.488 || Math.abs(x - 2) < 0.012;
  if (isJoint) return plain("█", CREAM, 0.34);
  const isHatch = Math.abs(x - 2) < 0.24 && Math.abs(y - 5.5) < 0.24;
  if (isHatch && Math.max(Math.abs(x - 2), Math.abs(y - 5.5)) > 0.21) return plain("█", RUBBER, 0.8);
  return plain("█", CREAM, 0.56 + Math.max(0, 0.3 - fromLamp) * 0.7);
}
