/* The letters and signs on the map, and what they mean. The rooms are painted in mapView.ts; these are real text on
   top of that (MapLabels.tsx), so they can be read on a small screen too. */

import { sizeOfHouse } from "./blocks";
import { isInBasement, isInHouse, isInYard } from "./indoors";
import type { Level } from "./level";
import { COLUMNS, ROWS } from "./screen";
import { findSuitLocker, needsSuit } from "./suit";
import type { Game, House, Point } from "./types";
import { SHAFTS } from "./storeyConfig";
import { isHole, storeyOf } from "./storeys";
import { hasPower } from "./wings";

export interface MapMarker {
  /* From the left and from the top of the screen, 0 to 1. */
  left: number;
  top: number;
  sign: string;
  color: string;
  /* For the list next to the map. Null for what explains itself. */
  meaning: string | null;
}

const GOLD = "#ffc85a";
const GREEN = "#78e68c";
const MINT = "#9af5e0";
const BLUE = "#8cbed2";
const RED = "#ff5a50";
const DARK_RED = "#d8736a";
const GREY = "#aab4bc";
const WHITE = "#ffffff";

/* The list of signs is to the right of the map. */
const LIST_COLUMNS = 52;

interface Rows {
  width: number;
  /* The first row of the level that is on the map, and how many there are. */
  first: number;
  height: number;
}

/* All of it, or only the storey that the player is on. */
export function rowsOnMap({ level, player }: Pick<Game, "level" | "player">): Rows {
  const { width, height, storeys } = level;
  if (!storeys) return { width, first: 0, height };
  const storey = Math.min(storeyOf(level, player), storeys.count - 1);
  return { width, first: storey * storeys.pitch, height: storeys.pitch };
}

/* How big a tile is on the map, and where the map starts, in cells of the screen. */
export function mapLayout({ width, height }: Pick<Rows, "width" | "height">) {
  const cellsPerTile = Math.max(1, Math.floor(COLUMNS / (width * 1.2)));
  const rowsPerTile = Math.max(1, Math.floor(ROWS / (height * 1.1)));
  const left = Math.max(0, Math.floor((COLUMNS - LIST_COLUMNS - width * cellsPerTile) / 2));
  const top = Math.floor((ROWS - height * rowsPerTile) / 2);
  return { cellsPerTile, rowsPerTile, left, top };
}

export const isSeen = ({ seenTiles }: Pick<Game, "seenTiles">, { x, y }: Point): boolean => {
  return seenTiles.has(Math.floor(y) * 1000 + Math.floor(x));
};

/* On the stairs there is a drawing of the house instead, without any signs. */
export const hasFloorMap = (game: Game): boolean => !isInHouse(game) || isInBasement(game);

export function placeOnMap(game: Pick<Game, "level" | "player">, { x, y }: Point): { left: number; top: number } {
  const rows = rowsOnMap(game);
  const layout = mapLayout(rows);
  /* Whoever is turning around above the last storey is still at the shafts. */
  const row = Math.min(y - rows.first, rows.height);
  return {
    left: (layout.left + x * layout.cellsPerTile) / COLUMNS,
    top: (layout.top + row * layout.rowsPerTile) / ROWS,
  };
}

/* Only what the player has seen, and the most important things last: those are on top. */
export function mapMarkers(game: Game): MapMarker[] {
  if (!hasFloorMap(game)) return [];
  const markers: MapMarker[] = [];
  const { first, height } = rowsOnMap(game);
  const mark = (place: Point, sign: string, color: string, meaning: string | null) => {
    if (place.y < first || place.y >= first + height) return;
    markers.push({ ...placeOnMap(game, place), sign, color, meaning });
  };
  const known = <Thing extends Point>(things: Thing[]) => things.filter((thing) => isSeen(game, thing));

  for (const locker of known(game.lockers)) {
    if (locker.open) mark(locker, "□", GREY, "open locker");
    else mark(locker, "□", BLUE, "locker");
  }
  for (const item of known(game.items)) {
    if (item.kind === "fuse") mark(item, "■", GOLD, "fuse");
    else mark(item, "+", GREEN, "useful");
  }
  for (const terminal of known(game.terminals)) {
    if (terminal.usesLeft > 0) mark(terminal, ">", GREEN, "terminal");
  }
  for (const { tiles } of game.level.lifts) {
    if (isSeen(game, tiles[0])) mark(middleOf(tiles), "^", GOLD, "platform");
  }
  markDoors(game, mark);
  markHouses(game, mark);
  markWalls(game, mark);
  markStoreys(game, mark);
  markDangers(game, mark);
  return markers;
}

type Mark = (place: Point, sign: string, color: string, meaning: string | null) => void;

function markDoors(game: Game, mark: Mark) {
  for (const door of game.level.metalDoors) {
    if (!isSeen(game, door.tiles[0])) continue;
    mark(middleOf(door.tiles), String(door.number), WHITE, "door (red: shut)");
  }
}

/* The ways to the other storeys. */
function markStoreys(game: Game, mark: Mark) {
  const { level, fans } = game;
  const { storeys } = level;
  if (!storeys) return;
  for (const { kind, area } of fans) {
    const middle = { x: (area.left + area.right) / 2, y: (area.back + area.front) / 2 };
    const isBelow = !isHole(level, area.left, area.back);
    const isKnown = isSeen(game, { x: area.left, y: area.back });
    if (kind === "up" && isBelow && isKnown) mark(middle, "▲", MINT, "air, goes up");
  }
  for (const hole of cornersOfHoles(level)) {
    if (isSeen(game, hole)) mark(middleOfHole(level, hole), "▼", MINT, "hole, goes down");
  }
  const storey = storeyOf(level, game.player);
  const inFront = (x: number) => ({ x: x + 0.5, y: SHAFTS.y + storey * storeys.pitch });
  if (!isSeen(game, { x: SHAFTS.sign, y: SHAFTS.y - 1 + storey * storeys.pitch })) return;
  mark(inFront(SHAFTS.up), "↑", GOLD, "lift that never stops");
  mark(inFront(SHAFTS.down), "↓", GOLD, "lift that never stops");
}

function middleOfHole(level: Level, { x, y }: Point): Point {
  let right = x;
  let bottom = y;
  while (isHole(level, right, y)) right++;
  while (isHole(level, x, bottom)) bottom++;
  return { x: (x + right) / 2, y: (y + bottom) / 2 };
}

/* The top left tile of every hole that somebody can fall through. */
function cornersOfHoles(level: Level): Point[] {
  const ways = level.links.filter(({ forRobots }) => forRobots);
  const tiles = ways.map(({ from }) => ({ x: from % level.width, y: Math.floor(from / level.width) }));
  return tiles.filter(({ x, y }) => !isHole(level, x - 1, y) && !isHole(level, x, y - 1));
}

function markHouses(game: Game, mark: Mark) {
  const houses = isInYard(game) ? game.panelki!.houses : [];
  for (const house of houses) {
    if (!isSeenAnywhere(game, house)) continue;
    const { width, depth } = sizeOfHouse(house);
    const middle = { x: house.left + width / 2, y: house.top + depth / 2 };
    mark(middle, String(house.number + 1), WHITE, "house");
  }
}

/* The lift, and everything that hangs next to it or in the wings of the first floor. */
function markWalls(game: Game, mark: Mark) {
  const { exit, props, liftPowered, wayUp } = game;
  const below = wayUp?.below;
  const wayOut = wayUp ? "stairs" : "lift";
  for (const prop of props) {
    if (prop.kind === "lever" && isSeen(game, prop)) mark(prop, "L", GOLD, "lever");
    if (prop.kind === "punchClock" && isSeen(game, prop)) mark(prop, "c", MINT, "punch clock");
    if (prop.kind === "valve" && isSeen(game, prop)) mark(prop, "~", GOLD, "warm");
    if (prop.kind === "copier" && !prop.isEmpty && isSeen(game, prop)) mark(prop, "p", MINT, "copier");
    const isKnownStack = prop.kind === "serverStack" && isSeen(game, { x: prop.x + 1.5, y: prop.y });
    if (isKnownStack) mark(prop, "≡", GREEN, "servers");
    if (prop.kind !== "fuseBox" || prop.isEmpty) continue;
    /* With power everybody can find them. */
    if (hasPower(game, prop)) mark(prop, "■", GOLD, "fuse");
    else if (isSeen(game, prop)) mark(prop, "■", DARK_RED, "fuse, no power");
  }
  const suitLocker = needsSuit(game) ? findSuitLocker(game) : null;
  if (suitLocker && isSeen(game, suitLocker)) mark(suitLocker, "s", liftPowered ? GOLD : GREY, "work clothes");
  if (isSeen(game, exit)) {
    const place = { x: exit.x + 0.5, y: exit.y + 0.5 };
    mark(place, "◆", liftPowered ? GOLD : GREY, liftPowered ? wayOut : "lift, no power");
  }
  if (below && !game.special && isSeen(game, below)) mark(below, "◆", GREY, "lift, down");
}

function markDangers(game: Game, mark: Mark) {
  for (const camera of game.cameras) {
    if (!camera.isBroken && isSeen(game, camera)) mark(camera, "◊", RED, "camera");
  }
  for (const robot of game.robots) {
    const isHunting = robot.awareness === "hunting" && robot.kind !== "night";
    const isKnown = isHunting && isSeen(game, robot);
    if (isKnown || game.time < game.robotsKnownUntil) mark(robot, "x", RED, "robot");
  }
}

function middleOf(tiles: Point[]): Point {
  const sum = tiles.reduce((total, { x, y }) => ({ x: total.x + x + 0.5, y: total.y + y + 0.5 }), { x: 0, y: 0 });
  return { x: sum.x / tiles.length, y: sum.y / tiles.length };
}

/* The player has seen one of the walls of this house. */
function isSeenAnywhere(game: Game, house: House): boolean {
  const { left, top } = house;
  const { width, depth } = sizeOfHouse(house);
  for (let y = top; y < top + depth; y++) {
    for (let x = left; x < left + width; x++) {
      if (isSeen(game, { x, y })) return true;
    }
  }
  return false;
}
