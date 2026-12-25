/* The map that covers the screen while Tab is held. It only shows what the player has seen. */

import { COLUMNS, ROWS, type Color, type Screen } from "./screen";
import { sizeOfHouse } from "./blocks";
import { drawHouseMap } from "./houseMap";
import { isInBasement, isInHouse, isInYard } from "./indoors";
import { floorAt, isVoid, surfaceAt } from "./level";
import { isDoorShut } from "./metalDoors";
import type { Game, House } from "./types";
import { floorColor } from "./walls";

const BACKGROUND: Color = [8, 12, 10];
const DOOR: Color = [255, 191, 26];
const SHUT_DOOR: Color = [170, 60, 54];
const OPEN_DOOR: Color = [70, 78, 86];
const PLAYER: Color = [255, 255, 255];
const ITEM: Color = [120, 230, 140];
const FUSE: Color = [255, 200, 90];
const LOCKER: Color = [140, 190, 210];
const TERMINAL: Color = [96, 240, 130];
const HUNTING_ROBOT: Color = [255, 90, 80];
/* Clockwise from east. */
const PLAYER_ARROWS = [">", "v", "<", "^"];

/* Higher floors are lighter. */
function floorBrightness(height: number): number {
  return Math.max(0.05, Math.min(0.5, 0.12 + height * 0.1));
}

export function drawMap(screen: Screen, game: Game) {
  if (isInHouse(game) && !isInBasement(game)) {
    drawHouseMap(screen, game);
    return;
  }
  const { level } = game;
  const { width, height } = level;
  const cellsPerTile = Math.max(1, Math.floor(COLUMNS / (width * 1.25)));
  const left = Math.floor((COLUMNS - width * cellsPerTile) / 2);
  const rowsPerTile = Math.max(1, Math.floor(ROWS / (height * 1.1)));
  const top = Math.floor((ROWS - height * rowsPerTile) / 2);
  const isSeen = (x: number, y: number) =>
    game.seenTiles.has(Math.floor(y) * 1000 + Math.floor(x));

  const drawTile = (x: number, y: number, glyph: string, color: Color, brightness = 1) => {
    for (let cell = 0; cell < cellsPerTile * rowsPerTile; cell++) {
      const column = left + x * cellsPerTile + (cell % cellsPerTile);
      const row = top + y * rowsPerTile + Math.floor(cell / cellsPerTile);
      screen.draw(column, row, glyph, color, brightness, 0.4);
    }
  };
  const drawMarker = (x: number, y: number, glyph: string, color: Color) => {
    const column = left + Math.floor(x) * cellsPerTile + Math.floor(cellsPerTile / 2);
    screen.draw(column, top + Math.floor(y) * rowsPerTile, glyph, color, 1, 0.25);
  };

  const color = floorColor(game.floor);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tile = level.tiles[y][x];
      if (!isSeen(x, y) || isVoid(level, x, y)) drawTile(x, y, "█", BACKGROUND);
      else if (surfaceAt(level, x, y) === "road") drawTile(x, y, "█", OPEN_DOOR);
      else if (tile === ".") drawTile(x, y, "█", color, floorBrightness(floorAt(level, x, y)));
      else if (tile === "D" || tile === "A") drawTile(x, y, "▓", DOOR);
      else drawTile(x, y, "█", color, 0.8);
    }
  }

  for (const locker of game.lockers) {
    if (!locker.open && isSeen(locker.x, locker.y)) drawMarker(locker.x, locker.y, "□", LOCKER);
  }
  for (const item of game.items) {
    const isFuse = item.kind === "fuse";
    if (!isSeen(item.x, item.y)) continue;
    if (isFuse) drawMarker(item.x, item.y, "■", FUSE);
    else drawMarker(item.x, item.y, "+", ITEM);
  }
  for (const robot of game.robots) {
    const isHunting = robot.awareness === "hunting" && robot.kind !== "night";
    const isKnown = isHunting && isSeen(robot.x, robot.y);
    if (isKnown || game.time < game.robotsKnownUntil) drawMarker(robot.x, robot.y, "x", HUNTING_ROBOT);
  }
  for (const camera of game.cameras) {
    const isKnown = !camera.isBroken && isSeen(camera.x, camera.y);
    if (isKnown) drawMarker(camera.x, camera.y, "◊", HUNTING_ROBOT);
  }
  for (const terminal of game.terminals) {
    const isUseful = terminal.usesLeft > 0 && isSeen(terminal.x, terminal.y);
    if (isUseful) drawMarker(terminal.x, terminal.y, ">", TERMINAL);
  }
  for (const { tiles } of level.lifts) {
    if (isSeen(tiles[0].x, tiles[0].y)) drawMarker(tiles[0].x, tiles[0].y, "^", DOOR);
  }
  for (const door of level.metalDoors) {
    const isShut = isDoorShut(door);
    const [tile] = door.tiles;
    if (!isSeen(tile.x, tile.y)) continue;
    for (const { x, y } of door.tiles) drawTile(x, y, "█", isShut ? SHUT_DOOR : OPEN_DOOR);
    drawMarker(tile.x, tile.y, String(door.number % 10), PLAYER);
  }
  const houses = isInYard(game) ? game.panelki!.houses : [];
  for (const house of houses) {
    if (!isSeenAnywhere(game, house)) continue;
    const { width: houseWidth, depth } = sizeOfHouse(house);
    drawMarker(house.left + houseWidth / 2, house.top + depth / 2, String(house.number + 1), PLAYER);
  }
  const { exit, player } = game;
  if (isSeen(exit.x, exit.y)) drawMarker(exit.x, exit.y, "▪", game.liftPowered ? FUSE : DOOR);

  const quarterTurns = Math.round(player.angle / (Math.PI / 2)) & 3;
  drawMarker(player.x, player.y, PLAYER_ARROWS[quarterTurns], PLAYER);
}

/* The player has seen one of the walls of this house. */
function isSeenAnywhere({ seenTiles }: Game, house: House): boolean {
  const { left, top } = house;
  const { width, depth } = sizeOfHouse(house);
  for (let y = top; y < top + depth; y++) {
    for (let x = left; x < left + width; x++) {
      if (seenTiles.has(y * 1000 + x)) return true;
    }
  }
  return false;
}
