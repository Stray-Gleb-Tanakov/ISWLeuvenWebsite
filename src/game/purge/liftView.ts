/* What the inside of the stuck lift looks like: steel, a mirror, a row of buttons, and doors with a
   gap between them through which the floors go by. */

import { LIFT_DOOR } from "./stuckLift";
import type { Color } from "./screen";
import type { StuckLift } from "./types";
import { hashTile, type Paint } from "./walls";
import { STUCK_LIFT as LIFT } from "./specialConfig";

const STEEL: Color = [148, 152, 160];
const DOOR_STEEL: Color = [118, 124, 134];
const RAIL: Color = [206, 212, 220];
const MIRROR: Color = [70, 88, 102];
const DARK: Color = [18, 19, 22];
const AMBER: Color = [255, 186, 66];
const RED: Color = [255, 66, 52];
const PAPER: Color = [224, 220, 204];
const LAMP: Color = [246, 240, 214];
const CARPET: Color = [96, 44, 48];

/* From where to where everything is, above the floor. A tile is 2.7 metres. */
const KICK_PLATE = 0.1;
const HANDRAIL = { from: 0.355, to: 0.39 };
const SEAM = 0.78;
const MIRROR_AT = { from: 0.45, to: 0.94, frame: 0.02 };
const CERTIFICATE = { from: 0.5, to: 0.7, left: 0.38, right: 0.62 };
const BUTTONS = { from: 0.44, to: 0.74, left: 0.4, right: 0.64, rows: 6 };
const DOORS = { top: 0.82, left: 0.15, right: 0.85 };
const DISPLAY = { from: 0.89, to: 1.04, left: 0.36, right: 0.64 };

const isWithin = (value: number, from: number, to: number): boolean => value > from && value < to;
/* How far something is between two sides, from 0 to 1. */
const shareOf = (value: number, from: number, to: number): number => (value - from) / (to - from);

const plain = (color: Color, brightness: number): Paint => {
  return { glyph: "█", color, brightness, glows: false };
};
const glowing = (color: Color, brightness: number): Paint => {
  return { glyph: "█", color, brightness, glows: true };
};

export interface LiftSpot {
  tileX: number;
  tileY: number;
  /* 0 to 1 over the width of the tile, and the height above the floor. */
  across: number;
  height: number;
}

const hasPower = ({ phase }: StuckLift) => phase === "riding" || phase === "arrived";

/* When the power is out, only a small red lamp in the corner is on. */
function inThisLight(paint: Paint, lift: StuckLift): Paint {
  if (hasPower(lift) || paint.glows) return paint;
  const [red, green, blue] = paint.color;
  return { ...paint, color: [red * 1.1, green * 0.42, blue * 0.4] };
}

/* ---------- walls ---------- */

export function paintLiftWall(spot: LiftSpot, lift: StuckLift): Paint {
  if (spot.height > LIFT.ceiling) return paintShaftAbove(spot);
  return inThisLight(paintInside(spot, lift), lift);
}

function paintInside(spot: LiftSpot, lift: StuckLift): Paint {
  if (spot.tileX === LIFT_DOOR.x) return paintDoorSide(spot, lift);
  if (spot.tileX === 0) return paintMirrorSide(spot);
  return paintPanels(spot);
}

/* Through the hole in the ceiling: the wall of the shaft, and the cable. */
function paintShaftAbove({ across, height }: LiftSpot): Paint {
  const isCable = Math.abs(across - 0.5) < 0.05;
  const isBolt = height % 0.7 < 0.06;
  return plain(DARK, isCable || isBolt ? 1.6 : 0.8);
}

function paintPanels({ tileX, tileY, across, height }: LiftSpot): Paint {
  if (isWithin(height, HANDRAIL.from, HANDRAIL.to)) return plain(RAIL, 0.95);
  if (height < KICK_PLATE) return plain(STEEL, 0.34);
  const isSeam = across < 0.02 || across > 0.98 || Math.abs(height - SEAM) < 0.007;
  if (isSeam) return plain(STEEL, 0.25);
  const { left, right, from, to } = CERTIFICATE;
  const isCertificate = isWithin(across, left, right) && isWithin(height, from, to);
  if (tileX === 2 && tileY === 0 && isCertificate) return paintCertificate(across, height);
  /* Brushed steel: thin stripes, all a bit different. */
  const stripe = (hashTile(Math.floor(across * 60), tileX * 7 + tileY) % 100) / 100;
  return plain(STEEL, 0.5 + stripe * 0.12);
}

/* The last inspection was a while ago. */
function paintCertificate(across: number, height: number): Paint {
  const { left, right, from, to } = CERTIFICATE;
  const column = shareOf(across, left, right);
  const row = shareOf(height, from, to);
  const isStamp = Math.hypot(column - 0.72, (row - 0.24) * 0.85) < 0.16;
  if (isStamp) return plain(RED, 0.8);
  const isText = isWithin(column, 0.14, 0.84) && (row * 5.2) % 1 < 0.35;
  return plain(PAPER, isText ? 0.35 : 0.9);
}

function paintMirrorSide(spot: LiftSpot): Paint {
  const { across, height } = spot;
  const { from, to, frame } = MIRROR_AT;
  if (!isWithin(height, from, to)) return paintPanels(spot);
  if (!isWithin(height, from + frame, to - frame)) return plain(RAIL, 0.7);
  /* A slanted reflection, and a crack. */
  const along = across + spot.tileY;
  const isShine = Math.abs(((along + height * 0.9) % 1.3) - 0.4) < 0.07;
  const isCrack = Math.abs(along - 2.2 - Math.sin(height * 20) * 0.03 - height * 0.34) < 0.009;
  if (isCrack) return plain(RAIL, 1);
  return plain(MIRROR, isShine ? 1.1 : 0.62);
}

function paintDoorSide(spot: LiftSpot, lift: StuckLift): Paint {
  const { tileY, across, height } = spot;
  if (tileY !== LIFT_DOOR.y) {
    return tileY > LIFT_DOOR.y ? paintButtons(spot, lift) : paintPanels(spot);
  }
  const { top, left, right } = DOORS;
  if (height > top) return paintDisplay(across, height, lift);
  if (!isWithin(across, left, right)) return plain(DOOR_STEEL, 0.42);
  if (Math.abs(across - 0.5) < 0.016) return paintGap(height, lift);
  const isEdge = !isWithin(across, left + 0.025, right - 0.025) || height > top - 0.02;
  const isGroove = Math.abs(Math.abs(across - 0.5) - 0.175) < 0.01;
  return plain(DOOR_STEEL, isEdge || isGroove ? 0.3 : 0.6);
}

/* The light of a floor goes by every few metres. Slow enough not to flicker. */
const FLOOR_DISTANCE = 9;

function paintGap(height: number, lift: StuckLift): Paint {
  const position = (height + lift.travelled) / FLOOR_DISTANCE;
  const glow = Math.max(0, Math.sin(position * Math.PI * 2)) ** 3;
  if (lift.phase === "arrived") return glowing(LAMP, 1);
  return glowing(AMBER, 0.06 + glow * 0.9);
}

function paintButtons(spot: LiftSpot, lift: StuckLift): Paint {
  const { left, right, from, to, rows } = BUTTONS;
  const isPanel = isWithin(spot.across, left, right) && isWithin(spot.height, from, to);
  if (!isPanel) return paintPanels(spot);
  const across = shareOf(spot.across, left, right) * 2;
  const up = shareOf(spot.height, from, to) * rows;
  const isButton = Math.hypot((across % 1) - 0.5, ((up % 1) - 0.5) * 0.7) < 0.3;
  if (!isButton) return plain(DOOR_STEEL, 0.42);
  const [column, row] = [Math.floor(across), Math.floor(up)];
  const isPressed = column === 0 && row === 3;
  if (isPressed && hasPower(lift)) return glowing(AMBER, 0.95);
  const isAlarm = column === 1 && row === 0;
  return isAlarm ? glowing(RED, 0.5) : plain(PAPER, 0.7);
}

/* Three by five, like the numbers on the metal doors. */
const SYMBOLS = {
  one: "010110010010111",
  two: "111001111100111",
  down: "010010111111010",
  dash: "000000111000000",
};

function symbolsFor(lift: StuckLift): [string, string] {
  if (lift.phase === "riding") return [SYMBOLS.down, SYMBOLS.one];
  if (lift.phase === "arrived") return [SYMBOLS.dash, SYMBOLS.two];
  return [SYMBOLS.dash, SYMBOLS.dash];
}

function paintDisplay(across: number, height: number, lift: StuckLift): Paint {
  const { left, right, from, to } = DISPLAY;
  const isScreen = isWithin(across, left, right) && isWithin(height, from, to);
  if (!isScreen) return plain(DOOR_STEEL, 0.4);
  const position = shareOf(across, left, right) * 2;
  const symbol = symbolsFor(lift)[Math.min(1, Math.floor(position))];
  const column = Math.floor((position % 1) * 5) - 1;
  const row = Math.floor((1 - shareOf(height, from, to)) * 7) - 1;
  const isInside = column >= 0 && column < 3 && row >= 0 && row < 5;
  const isLit = isInside && symbol[row * 3 + column] === "1";
  return isLit ? glowing(RED, 1) : plain(DARK, 1);
}

/* ---------- floor and ceiling ---------- */

export function paintLiftFloor(x: number, y: number, lift: StuckLift): Paint {
  const isEdge = Math.min(x - 1, y - 1, 4 - x, 4 - y) < 0.08;
  if (isEdge) return inThisLight(plain(STEEL, 0.4), lift);
  const isPattern = (Math.floor(x * 6) + Math.floor(y * 6)) % 2 === 0;
  return inThisLight(plain(CARPET, isPattern ? 0.9 : 0.74), lift);
}

export function paintLiftCeiling(x: number, y: number, lift: StuckLift): Paint {
  const isLampPanel = x > 1.75 && x < 3.25 && y > 1.75 && y < 3.25;
  const isGrid = Math.abs((x * 2) % 1 - 0.5) < 0.05 || Math.abs((y * 2) % 1 - 0.5) < 0.05;
  if (isLampPanel && !isGrid) {
    return hasPower(lift) ? glowing(LAMP, 0.9) : plain(PAPER, 0.4);
  }
  const isEmergencyLamp = Math.hypot(x - 1.3, y - 1.3) < 0.1;
  if (isEmergencyLamp) return hasPower(lift) ? plain(RED, 0.3) : glowing(RED, 0.9);
  const isSeam = x % 1 < 0.03 || y % 1 < 0.03;
  return inThisLight(plain(STEEL, isSeam ? 0.25 : 0.42), lift);
}
