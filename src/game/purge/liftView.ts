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
  const isRail = height > 0.86 && height < 0.93;
  if (isRail) return plain(RAIL, 0.95);
  const isKickPlate = height < 0.22;
  if (isKickPlate) return plain(STEEL, 0.34);
  const isSeam = across < 0.03 || across > 0.97 || Math.abs(height - 1.5) < 0.012;
  if (isSeam) return plain(STEEL, 0.25);
  const hasCertificate = tileX === 2 && tileY === 0;
  const isCertificate = across > 0.32 && across < 0.68 && height > 1.02 && height < 1.42;
  if (hasCertificate && isCertificate) return paintCertificate(across, height);
  /* Brushed steel: thin stripes, all a bit different. */
  const stripe = (hashTile(Math.floor(across * 40), tileX * 7 + tileY) % 100) / 100;
  return plain(STEEL, 0.5 + stripe * 0.12);
}

/* The last inspection was a while ago. */
function paintCertificate(across: number, height: number): Paint {
  const isText = across > 0.37 && across < 0.62 && (height * 13) % 1 < 0.35;
  const isStamp = Math.hypot(across - 0.58, (height - 1.1) * 1.2) < 0.055;
  if (isStamp) return plain(RED, 0.8);
  return plain(PAPER, isText ? 0.35 : 0.9);
}

function paintMirrorSide(spot: LiftSpot): Paint {
  const { across, height } = spot;
  const isMirror = height > 0.98 && height < 1.86;
  if (!isMirror) return paintPanels(spot);
  const isFrame = height < 1.02 || height > 1.82;
  if (isFrame) return plain(RAIL, 0.7);
  /* A slanted reflection, and a crack. */
  const along = across + spot.tileY;
  const isShine = Math.abs((along + height * 0.5) % 1.3 - 0.4) < 0.07;
  const isCrack = Math.abs(along - 2.2 - Math.sin(height * 11) * 0.05 - height * 0.2) < 0.012;
  if (isCrack) return plain(RAIL, 1);
  return plain(MIRROR, isShine ? 1.1 : 0.62);
}

function paintDoorSide(spot: LiftSpot, lift: StuckLift): Paint {
  const { tileY, across, height } = spot;
  if (tileY !== LIFT_DOOR.y) {
    return tileY > LIFT_DOOR.y ? paintButtons(spot, lift) : paintPanels(spot);
  }
  if (height > 1.72) return paintDisplay(across, height, lift);
  if (Math.abs(across - 0.5) < 0.022) return paintGap(height, lift);
  const isEdge = across < 0.05 || across > 0.95 || height > 1.68;
  const isGroove = Math.abs(across - 0.27) < 0.015 || Math.abs(across - 0.73) < 0.015;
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

const BUTTON_ROWS = 6;

function paintButtons(spot: LiftSpot, lift: StuckLift): Paint {
  const { across, height } = spot;
  const isPanel = across > 0.34 && across < 0.72 && height > 0.98 && height < 1.62;
  if (!isPanel) return paintPanels(spot);
  const column = Math.floor(((across - 0.34) / 0.38) * 2);
  const row = Math.floor(((height - 0.98) / 0.64) * BUTTON_ROWS);
  const insideX = (((across - 0.34) / 0.38) * 2) % 1;
  const insideY = (((height - 0.98) / 0.64) * BUTTON_ROWS) % 1;
  const isButton = Math.hypot(insideX - 0.5, (insideY - 0.5) * 0.7) < 0.3;
  if (!isButton) return plain(DOOR_STEEL, 0.42);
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
  const isScreen = across > 0.3 && across < 0.7 && height > 1.76 && height < 1.98;
  if (!isScreen) return plain(DOOR_STEEL, 0.4);
  const position = ((across - 0.3) / 0.4) * 2;
  const symbol = symbolsFor(lift)[Math.min(1, Math.floor(position))];
  const column = Math.floor((position % 1) * 5) - 1;
  const row = Math.floor((1 - (height - 1.76) / 0.22) * 7) - 1;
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
