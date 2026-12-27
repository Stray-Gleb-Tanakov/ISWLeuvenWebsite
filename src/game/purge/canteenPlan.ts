/* The rooms of the second floor: a maze of narrow corridors, and somewhere in the middle of it the canteen. Everybody
   there is slow, so there is always a second way out, also of the rooms. */

import { METAL_DOOR } from "./config";
import { createRandom, shuffle } from "./geometry";
import { createLevel, setTile, tileIndex, type Level, type Surface } from "./level";
import type { GeneratedLevel } from "./levelGenerator";
import { Maze, type Block, type Cell, type Hole } from "./maze";
import { ROOM_CEILINGS, type CanteenTheme, type Room, type RoomSide } from "./rooms";
import type { Point } from "./types";

/* A cell of the maze is two tiles wide, with a wall of one tile between it and the next. */
const CELL = 3;
const COLUMNS = 13;
const ROWS = 10;
const CORRIDOR_CEILING = 1.75;
/* Chance of one more hole in a wall, although nobody needs it. */
const SHORTCUT_CHANCE = 0.07;
const DOORS = 4;
const TABLE_HEIGHT = 0.45;
const ATTEMPTS = 60;

/* Tiles, seen from above. */
interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

type PlannedRoom = Block & { theme: CanteenTheme };

export function generateCanteen(seed: number): GeneratedLevel {
  const random = createRandom(seed);
  const level = createLevel(COLUMNS * CELL + 1, ROWS * CELL + 1);
  level.ceilings.fill(CORRIDOR_CEILING);

  const planned = planRooms(random);
  const maze = new Maze(COLUMNS, ROWS, planned, random);
  maze.dig(SHORTCUT_CHANCE);
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) openArea(level, areaOf({ column, row, columns: 1, rows: 1 }));
  }
  for (const hole of maze.holes) openArea(level, areaOfHole(hole));
  const rooms = planned.map((block) => buildRoom(level, block));
  hangDoors(level, maze.holes, planned, random);

  const lobby = rooms[0];
  const cloakroom = rooms[1];
  return {
    level,
    start: { x: lobby.x + lobby.width / 2, y: lobby.y + lobby.height / 2 },
    exit: { x: cloakroom.x + cloakroom.width - 1, y: cloakroom.y + cloakroom.height - 1 },
    treasures: [],
    fans: [],
    sealedRoom: null,
    rooms,
    props: [],
  };
}

/* ---------- where the rooms are ---------- */

const LOBBY: PlannedRoom = { theme: "lobby", column: 0, row: 0, columns: 2, rows: 2 };
/* The lift is in there, and the work clothes. */
const CLOAKROOM: PlannedRoom = { theme: "cloakroom", column: COLUMNS - 3, row: ROWS - 2, columns: 3, rows: 2 };
/* Anywhere there is space for them. */
const OTHERS: Pick<PlannedRoom, "theme" | "columns" | "rows">[] = [
  { theme: "servers", columns: 3, rows: 3 },
  { theme: "copyRoom", columns: 2, rows: 2 },
  { theme: "copyRoom", columns: 2, rows: 2 },
  { theme: "copyRoom", columns: 2, rows: 2 },
];

/* In this order: the lobby, the cloakroom, the canteen, the kitchen, the servers and the copy rooms. */
function planRooms(random: () => number): PlannedRoom[] {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const rooms = tryToPlan(random);
    if (rooms) return rooms;
  }
  throw new Error("no space for all the rooms");
}

function tryToPlan(random: () => number): PlannedRoom[] | null {
  const pick = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));
  const canteen: PlannedRoom = { theme: "canteen", column: pick(3, 5), row: pick(3, 5), columns: 5, rows: 3 };
  /* Along the long side of the canteen, in the north. */
  const kitchen: PlannedRoom = {
    theme: "kitchen",
    column: canteen.column + pick(0, 2),
    row: canteen.row - 2,
    columns: 3,
    rows: 2,
  };
  const rooms = [LOBBY, CLOAKROOM, canteen, kitchen];
  for (const other of OTHERS) {
    const places: PlannedRoom[] = [];
    for (let row = 0; row <= ROWS - other.rows; row++) {
      for (let column = 0; column <= COLUMNS - other.columns; column++) {
        const place = { ...other, column, row };
        if (rooms.every((room) => areApart(room, place))) places.push(place);
      }
    }
    if (places.length === 0) return null;
    rooms.push(places[Math.floor(random() * places.length)]);
  }
  return rooms;
}

/* With a corridor in between. */
function areApart(first: Block, second: Block): boolean {
  const isBeside = first.column + first.columns < second.column || second.column + second.columns < first.column;
  return isBeside || first.row + first.rows < second.row || second.row + second.rows < first.row;
}

/* ---------- from cells to tiles ---------- */

function areaOf({ column, row, columns, rows }: Block): Area {
  return { x: column * CELL + 1, y: row * CELL + 1, width: columns * CELL - 1, height: rows * CELL - 1 };
}

const isSideways = ({ from, to }: Hole) => from.row === to.row;

function areaOfHole(hole: Hole): Area {
  const { column, row }: Cell = hole.to;
  if (isSideways(hole)) return { x: column * CELL, y: row * CELL + 1, width: 1, height: CELL - 1 };
  return { x: column * CELL + 1, y: row * CELL, width: CELL - 1, height: 1 };
}

function tilesOf({ x, y, width, height }: Area): Point[] {
  return Array.from({ length: width * height }, (_, index) => {
    return { x: x + (index % width), y: y + Math.floor(index / width) };
  });
}

function openArea(level: Level, area: Area) {
  for (const { x, y } of tilesOf(area)) setTile(level, x, y, ".");
}

/* ---------- what is in the rooms ---------- */

function buildRoom(level: Level, block: PlannedRoom): Room {
  const area = areaOf(block);
  const { theme } = block;
  openArea(level, area);
  for (const { x, y } of tilesOf(area)) level.ceilings[tileIndex(level, x, y)] = ROOM_CEILINGS[theme];
  const room: Room = { ...area, base: 0, theme, openings: new Set<RoomSide>(), isIsland: false };
  if (theme === "canteen") layTables(level, area);
  if (theme === "kitchen") buildCounter(level, area);
  if (theme === "servers") stackServers(level, area);
  return room;
}

function raiseTable(level: Level, x: number, y: number) {
  const index = tileIndex(level, x, y);
  level.floors[index] = TABLE_HEIGHT;
  level.surfaces[index] = "table";
}

function buildWall(level: Level, x: number, y: number, surface: Surface) {
  setTile(level, x, y, "#");
  level.surfaces[tileIndex(level, x, y)] = surface;
}

/* Two long rows, with a gap to walk through. */
function layTables(level: Level, { x, y, width, height }: Area) {
  const gap = Math.floor(width / 2);
  for (const row of [2, height - 3]) {
    for (let column = 2; column < width - 2; column++) {
      if (Math.abs(column - gap) > 0) raiseTable(level, x + column, y + row);
    }
  }
}

/* An island of stoves in the middle. */
function buildCounter(level: Level, { x, y, width }: Area) {
  for (let column = 2; column < width - 2; column++) raiseTable(level, x + column, y + 2);
}

/* The one that hums in the middle, and a few old ones around it. */
function stackServers(level: Level, area: Area) {
  const { x, y, width, height } = area;
  for (const tile of tilesOf(stackIn(area))) buildWall(level, tile.x, tile.y, "servers");
  for (const [column, row] of [[1, 1], [width - 2, 1], [1, height - 2], [width - 2, height - 2]]) {
    buildWall(level, x + column, y + row, "cabinet");
  }
}

/* Two by two tiles. */
export function stackIn({ x, y, width, height }: Area): Area {
  return { x: x + width / 2 - 1, y: y + height / 2 - 1, width: 2, height: 2 };
}

/* ---------- doors ---------- */

/* In corridors, far from each other. All of them are open at first. */
function hangDoors(level: Level, holes: Hole[], rooms: Block[], random: () => number) {
  const places = shuffle([...holes], random).map(areaOfHole);
  const isAtRoom = (area: Area) => rooms.map(areaOf).some((room) => {
    const isInColumns = area.x >= room.x - 2 && area.x <= room.x + room.width + 1;
    return isInColumns && area.y >= room.y - 2 && area.y <= room.y + room.height + 1;
  });
  const doors: Area[] = [];
  for (const area of places) {
    if (doors.length >= DOORS) break;
    const isFarAway = doors.every((other) => Math.hypot(other.x - area.x, other.y - area.y) > 9);
    if (isFarAway && !isAtRoom(area)) doors.push(area);
  }
  doors.forEach((area, index) => {
    const tiles = tilesOf(area);
    for (const { x, y } of tiles) level.ceilings[tileIndex(level, x, y)] = METAL_DOOR.openGap;
    level.metalDoors.push({ number: index + 1, tiles, gap: METAL_DOOR.openGap, state: "open" });
  });
}
