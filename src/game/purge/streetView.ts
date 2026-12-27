/* What the streets look like: the road, the kiosk, the dark houses on the other side, and the cars. */

import { streetOf } from "./cars";
import { isOnDigit } from "./pixelDigits";
import type { Color } from "./screen";
import { across, ROAD_WIDTH, STREETS, streetAt } from "./streets";
import type { Car } from "./types";
import { hashTile, plain, SNOW, type Paint } from "./walls";
import { FLATS } from "./specialConfig";

/* ---------- the road ---------- */

const ASPHALT: Color = [70, 76, 88];
const DIRTY_SNOW: Color = [142, 154, 174];
const LINE: Color = [220, 210, 168];
const LINE_LENGTH = 2.4;

/* Asphalt where the wheels are, dirty snow in between, and a dashed line in the middle. */
export function roadColor(x: number, y: number): Color {
  const street = streetAt({ x, y });
  if (!street) return ASPHALT;
  const isCrossing = STREETS.filter((other) => other !== street).some((other) => {
    const position = across(other, { x, y });
    return position >= other.start && position <= other.start + ROAD_WIDTH;
  });
  const fromEdge = across(street, { x, y }) - street.start;
  const alongStreet = street.isHorizontal ? x : y;
  const isMiddle = Math.abs(fromEdge - ROAD_WIDTH / 2) < 0.07;
  if (isMiddle && !isCrossing && alongStreet % LINE_LENGTH < LINE_LENGTH * 0.55) return LINE;
  const inLane = fromEdge % (ROAD_WIDTH / 2);
  const isWheelTrack = Math.abs(inLane - 0.85) < 0.2 || Math.abs(inLane - 1.6) < 0.2;
  const isAtEdge = fromEdge < 0.25 || fromEdge > ROAD_WIDTH - 0.25;
  if (isAtEdge) return DIRTY_SNOW;
  const grain = hashTile(Math.floor(x * 5), Math.floor(y * 5)) % 9;
  return grain === 0 && !isWheelTrack ? DIRTY_SNOW : ASPHALT;
}

/* ---------- the other side ---------- */

const PANEL: Color = [120, 122, 128];
const DARK_WINDOW: Color = [36, 46, 66];

/* Nobody lives on the other side of the street. */
export function paintFarHouse(across: number, belowTop: number): Paint {
  const down = (belowTop % FLATS.floorHeight) / FLATS.floorHeight;
  if (across < 0.03 || down < 0.03) return plain("█", PANEL, 0.4);
  const isWindow = across > 0.24 && across < 0.76 && down > 0.28 && down < 0.7;
  return isWindow ? plain("█", DARK_WINDOW, 0.7) : plain("█", PANEL, 0.6);
}

export const KIOSK = { left: 61, top: 76, width: 3, depth: 2, height: 1.3 };
const KIOSK_GREEN: Color = [66, 122, 92];
const KIOSK_LIGHT: Color = [255, 224, 150];
const AWNING: Color = [206, 50, 44];
/* The lit sign with the opening hours. */
const SIGN_BOTTOM = 0.44;
const GOODS: Color[] = [
  [214, 72, 62],
  [240, 190, 70],
  [92, 160, 214],
  [120, 190, 110],
];

/* tileX and isFront: which side of it this is. The window is on the side of the street. */
export function paintKiosk(tileX: number, isFront: boolean, across: number, belowTop: number): Paint {
  if (belowTop < 0.18) {
    const isStripe = Math.floor(across * 4) % 2 === 0;
    return plain("█", isStripe ? AWNING : SNOW, 0.85);
  }
  if (!isFront) return plain("█", KIOSK_GREEN, (across * 6) % 1 < 0.12 ? 0.35 : 0.6);
  /* From left to right for somebody who comes across the street. */
  const position = KIOSK.width - 1 - (tileX - KIOSK.left) + across;
  const isSign = belowTop < SIGN_BOTTOM;
  if (isSign) {
    const down = (belowTop - 0.21) / 0.2;
    const isTwo = isOnDigit(2, (position - 1.12) / 0.28, down);
    const isFour = isOnDigit(4, (position - 1.52) / 0.28, down);
    if (isTwo || isFour) return { glyph: "█", color: AWNING, brightness: 1, glows: true };
    return { glyph: "█", color: KIOSK_LIGHT, brightness: 0.8, glows: true };
  }
  const isWindow = position > 0.2 && position < 2.8 && belowTop < 0.94;
  if (!isWindow) return plain("█", KIOSK_GREEN, 0.65);
  const isBar = position % 0.45 < 0.03;
  if (isBar) return plain("█", KIOSK_GREEN, 0.4);
  const shelf = Math.floor((belowTop - SIGN_BOTTOM) / 0.17);
  const inShelf = ((belowTop - SIGN_BOTTOM) % 0.17) / 0.17;
  const good = hashTile(Math.floor(position * 11), shelf + 7);
  const isGood = inShelf > 0.3 && good % 4 !== 0;
  if (isGood) return { glyph: "█", color: GOODS[good % GOODS.length], brightness: 0.85, glows: true };
  return { glyph: "█", color: KIOSK_LIGHT, brightness: 0.95, glows: true };
}

/* ---------- cars ---------- */

/* The way a car drives, as an angle. */
export function drivingAngle(car: Car): number {
  return streetOf(car).isHorizontal ? Math.acos(car.direction) : (car.direction * Math.PI) / 2;
}

