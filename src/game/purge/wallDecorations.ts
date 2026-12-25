/* Special wall panels, one kind per floor. They hang between the server racks. */

import { paintChanScreen } from "./chanScreen";
import type { Color } from "./screen";
import type { Paint, WallSpot } from "./walls";

type Decoration = (spot: WallSpot, floorColor: Color, time: number) => Paint | null;

const GLASS: Color = [60, 150, 160];
const GOLD_FRAME: Color = [196, 154, 70];
const CHART_PAPER: Color = [206, 200, 184];
const CHART_LINE: Color = [200, 50, 46];
const TANK_LIQUID: Color = [90, 220, 70];
const CLAW_MARK: Color = [210, 190, 180];

/* Position inside a rectangle on the wall, 0 to 1 both ways. Null outside of it. */
function positionInside(spot: WallSpot, left: number, right: number, top: number, bottom: number) {
  const x = (spot.across - left) / (right - left);
  const y = (spot.down - top) / (bottom - top);
  const isInside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
  return isInside ? { x, y } : null;
}

function isBorder({ x, y }: { x: number; y: number }, width = 0.07): boolean {
  return x < width || x > 1 - width || y < width || y > 1 - width;
}

/* A lit glass cabinet with shelves. */
const labCabinet: Decoration = (spot, floorColor) => {
  const position = positionInside(spot, 0.2, 0.8, 0.22, 0.68);
  if (!position) return null;
  if (isBorder(position)) return { glyph: "█", color: floorColor, brightness: 0.95, glows: false };
  const isShelf = (position.y * 3) % 1 > 0.88;
  if (isShelf) return { glyph: "█", color: GLASS, brightness: 0.4, glows: false };
  const isReflection = Math.abs(position.x - position.y * 0.4 - 0.3) < 0.05;
  return { glyph: isReflection ? "/" : "▒", color: GLASS, brightness: 0.7, glows: true };
};

/* A framed sales chart. It only goes down. */
const officeChart: Decoration = (spot) => {
  const position = positionInside(spot, 0.2, 0.8, 0.2, 0.58);
  if (!position) return null;
  if (isBorder(position)) {
    return { glyph: "█", color: GOLD_FRAME, brightness: 0.9, glows: false };
  }
  const wobble = Math.sin(position.x * 14 + (spot.hash % 7)) * 0.07;
  const lineHeight = 0.25 + position.x * 0.5 + wobble;
  const isLine = Math.abs(position.y - lineHeight) < 0.06;
  const color = isLine ? CHART_LINE : CHART_PAPER;
  return { glyph: "█", color, brightness: isLine ? 0.95 : 0.7, glows: false };
};

/* A tank of glowing green liquid with bubbles in it. */
const biotechTank: Decoration = (spot, _floorColor, time) => {
  const position = positionInside(spot, 0.18, 0.82, 0.14, 0.94);
  if (!position) return null;
  const surface = 0.2 + Math.sin(time * 0.8 + position.x * 5 + (spot.hash % 7)) * 0.015;
  if (isBorder(position, 0.05) || position.y < surface) {
    return { glyph: "░", color: TANK_LIQUID, brightness: 0.35, glows: false };
  }
  const bubbleColumn = Math.floor(position.x * 9);
  const bubbleRow = Math.floor(position.y * 14 + time * 1.5);
  const isBubble = (bubbleColumn * 7 + bubbleRow * 5) % 23 === 0;
  return {
    glyph: isBubble ? "o" : "▒",
    color: TANK_LIQUID,
    brightness: isBubble ? 0.9 : 0.6,
    glows: true,
  };
};

/* A dark slab with thin glowing seams. */
const quantumSeams: Decoration = (spot, floorColor, time) => {
  const pulse = 0.6 + Math.sin(time * 1.2 + (spot.hash % 63)) * 0.25;
  const isUpright = Math.abs(spot.across - 0.3) < 0.02 || Math.abs(spot.across - 0.7) < 0.02;
  if (isUpright) return { glyph: "│", color: floorColor, brightness: pulse, glows: true };
  const isLevel = Math.abs(spot.down - 0.35) < 0.012 || Math.abs(spot.down - 0.65) < 0.012;
  if (isLevel) return { glyph: "─", color: floorColor, brightness: pulse, glows: true };
  return { glyph: "█", color: floorColor, brightness: 0.22, glows: false };
};

/* NEXUS has been scratching. */
const clawMarks: Decoration = (spot) => {
  const position = positionInside(spot, 0.2, 0.8, 0.3, 0.75);
  if (!position) return null;
  const isScratch = (position.x + position.y * 0.35) % 0.25 < 0.05;
  if (!isScratch) return null;
  return { glyph: "╱", color: CLAW_MARK, brightness: 0.85, glows: false };
};

/* The first floor is all server racks. */
const DECORATIONS: (Decoration | null)[] = [
  null,
  labCabinet,
  officeChart,
  biotechTank,
  quantumSeams,
  clawMarks,
];

const SCREEN_FRAME: Color = [70, 74, 82];

/* A monitor with ISW-Chan on it. */
const chanMonitor: Decoration = (spot, _floorColor, time) => {
  const position = positionInside(spot, 0.1, 0.9, 0.12, 0.88);
  if (!position) return null;
  if (isBorder(position, 0.05)) {
    return { glyph: "█", color: SCREEN_FRAME, brightness: 0.7, glows: false };
  }
  const x = (position.x - 0.05) / 0.9;
  const y = (position.y - 0.05) / 0.9;
  return paintChanScreen(x, y, time, spot.hash);
};

export function paintDecoration(
  floor: number,
  spot: WallSpot,
  floorColor: Color,
  time: number,
): Paint | null {
  const isScreen = spot.hash % 40 === 4;
  const decoration = isScreen ? chanMonitor : DECORATIONS[floor];
  return decoration?.(spot, floorColor, time) ?? null;
}
