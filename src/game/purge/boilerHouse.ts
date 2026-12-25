/* The boiler house in the snow, with a chimney that can be seen from far away. This is where the pipe
   starts. */

import { buildBlock } from "./blocks";
import { floorAt, type Level } from "./level";
import type { Color } from "./screen";
import type { Point } from "./types";
import { hashTile, plain, type Paint } from "./walls";

const HEIGHT = 2.3;
const CHIMNEY_HEIGHT = 8.5;
const BRICK: Color = [146, 82, 66];
const MORTAR: Color = [92, 80, 76];
const SOOT: Color = [30, 26, 28];
const FIRE: Color = [255, 150, 60];
const WHITE_BAND: Color = [206, 204, 198];

/* pump is where the cord is. The house stands behind it, on the other side than where the pipe goes. Returns
   the point where the pipe comes out. */
export function buildBoilerHouse(level: Level, pump: Point, isPipeNorth: boolean): Point {
  const x = Math.floor(pump.x);
  const y = Math.floor(pump.y);
  const ground = floorAt(level, pump.x, pump.y);
  const top = isPipeNorth ? y + 2 : y - 3;
  buildBlock(level, { left: x - 1, top, width: 4, depth: 2 }, ground + HEIGHT, "boiler");
  const chimneyTop = isPipeNorth ? top + 1 : top;
  buildBlock(level, { left: x + 2, top: chimneyTop, width: 1, depth: 1 }, ground + CHIMNEY_HEIGHT, "chimney");
  return { x: x + 3, y: top + 1 };
}

const isJoint = (across: number, belowTop: number) => {
  const row = Math.floor(belowTop * 9);
  const shifted = across * 4 + (row % 2) * 0.5;
  return (belowTop * 9) % 1 < 0.14 || shifted % 1 < 0.08;
};

/* Every second tile has a small window. When the boiler is on, there is fire behind it. */
export function paintBoilerHouse(tile: Point, across: number, belowTop: number, isOn: boolean): Paint {
  const { x: tileX, y: tileY } = tile;
  const hasWindow = (tileX + tileY) % 2 === 0;
  const isInWindow = across > 0.28 && across < 0.72 && belowTop > 0.55 && belowTop < 0.95;
  if (hasWindow && isInWindow) {
    const isBar = Math.abs(across - 0.5) < 0.04 || Math.abs(belowTop - 0.75) < 0.03;
    if (isBar || !isOn) return plain("█", SOOT, isBar ? 1 : 0.7);
    return { glyph: "█", color: FIRE, brightness: 1.1, glows: true };
  }
  if (isJoint(across, belowTop)) return plain("█", MORTAR, 0.62);
  const hash = hashTile(Math.floor(across * 4) + tileX * 4 + tileY, Math.floor(belowTop * 9));
  return plain("█", BRICK, 0.62 + (hash % 6) * 0.05);
}

/* Soot at the top, and two white bands so no helicopter flies into it. There was never a helicopter. */
export function paintChimney(across: number, belowTop: number): Paint {
  if (belowTop < 0.35) return plain("█", SOOT, 0.9);
  const isBand = (belowTop > 0.9 && belowTop < 1.5) || (belowTop > 2.1 && belowTop < 2.7);
  if (isBand) return plain("█", WHITE_BAND, 0.8);
  if (isJoint(across, belowTop)) return plain("█", MORTAR, 0.6);
  return plain("█", BRICK, 0.72);
}
