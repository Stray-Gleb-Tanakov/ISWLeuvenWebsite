/* The map that covers the screen while Tab is held. It only shows what the player has seen. The signs on it are in
   mapMarkers.ts. */

import { drawHouseMap } from "./houseMap";
import { floorAt, isVoid, surfaceAt } from "./level";
import { hasFloorMap, isSeen, mapLayout, rowsOnMap } from "./mapMarkers";
import { isDoorShut } from "./metalDoors";
import type { Color, Screen } from "./screen";
import { floorOfStorey, isHole } from "./storeys";
import type { Game } from "./types";
import { floorColor } from "./walls";

const BACKGROUND: Color = [8, 12, 10];
const DOOR: Color = [255, 191, 26];
const SHUT_DOOR: Color = [170, 60, 54];
const OPEN_DOOR: Color = [70, 78, 86];

/* Higher floors are lighter. */
function floorBrightness(height: number): number {
  return Math.max(0.05, Math.min(0.5, 0.12 + height * 0.1));
}

export function drawMap(screen: Screen, game: Game) {
  if (!hasFloorMap(game)) {
    drawHouseMap(screen, game);
    return;
  }
  const { level } = game;
  const rows = rowsOnMap(game);
  const { width, height, first } = rows;
  const { cellsPerTile, rowsPerTile, left, top } = mapLayout(rows);

  const drawTile = (x: number, y: number, glyph: string, color: Color, brightness = 1) => {
    for (let cell = 0; cell < cellsPerTile * rowsPerTile; cell++) {
      const column = left + x * cellsPerTile + (cell % cellsPerTile);
      const row = top + (y - first) * rowsPerTile + Math.floor(cell / cellsPerTile);
      screen.draw(column, row, glyph, color, brightness, 0.4);
    }
  };

  const color = floorColor(game.floor);
  const lowest = floorOfStorey(level, Math.floor(first / (level.storeys?.pitch ?? 1)));
  for (let y = first; y < first + height; y++) {
    for (let x = 0; x < width; x++) {
      const tile = level.tiles[y][x];
      if (!isSeen(game, { x, y }) || isVoid(level, x, y) || isHole(level, x, y)) drawTile(x, y, "█", BACKGROUND);
      else if (surfaceAt(level, x, y) === "road") drawTile(x, y, "█", OPEN_DOOR);
      else if (tile === ".") drawTile(x, y, "█", color, floorBrightness(floorAt(level, x, y) - lowest));
      else if (tile === "D" || tile === "A") drawTile(x, y, "▓", DOOR);
      else drawTile(x, y, "█", color, 0.8);
    }
  }

  for (const door of level.metalDoors) {
    if (!isSeen(game, door.tiles[0])) continue;
    for (const { x, y } of door.tiles) drawTile(x, y, "█", isDoorShut(door) ? SHUT_DOOR : OPEN_DOOR);
  }
}
