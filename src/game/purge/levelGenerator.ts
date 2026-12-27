/* Builds a level: twelve rooms on a grid, on different heights, joined by hallways with stairs. */

import { ARENA, VOID } from "./config";
import { createRandom, shuffle, STEP_HEIGHT } from "./geometry";
import { createLevel, setTile, tileIndex, type Level } from "./level";
import {
  furnish,
  ROOM_CEILINGS,
  type Builder,
  type Room,
  type RoomSide,
  type RoomTheme,
} from "./rooms";
import { placeMetalDoors } from "./doorPlan";
import type { Fan } from "./level";
import { OFFICE_SIZE } from "./officePlan";
import type { Point, Prop } from "./types";
import { breakCatwalk, carveVoid, isRoomInside, type Hallway, type TileArea } from "./voidRooms";

const COLUMNS = 4;
const ROWS = 3;
const SLOT_SIZE = 15;
const MIN_ROOM_SIZE = 9;
const MAX_ROOM_SIZE = 12;
const LEVELS = 3;
const LEVEL_HEIGHT = 1;
const HALLWAY_CEILING = 1.9;
/* Chance of a hallway that isn't needed to reach every room, and that such a hallway is locked. */
const EXTRA_HALLWAY_CHANCE = 0.5;
const LOCKED_CHANCE = 0.3;
/* One for every room. */
const THEMES: RoomTheme[] = [
  "office",
  "office",
  "storage",
  "storage",
  "pit",
  "pit",
  "gallery",
  "gallery",
  "tower",
  "maze",
  "maze",
  "maze",
];
/* Most rooms are dark. The first one never is, and a maze always is. */
const LIT_ROOM_CHANCE = 0.25;
const ROOM_LIGHT = 0.15;

export interface GeneratedLevel {
  level: Level;
  start: Point;
  exit: Point;
  treasures: Point[];
  fans: Fan[];
  /* Every way into this room has a closed metal door. */
  sealedRoom: TileArea | null;
  rooms: Room[];
  props: Prop[];
}

/* voidWidth is how many rooms wide the void is. hasOffice: the first two rooms are one long hall, see
   officePlan.ts. */
export function generateLevel(seed: number, voidWidth = 2, hasOffice = false): GeneratedLevel {
  const random = createRandom(seed);
  const level = createLevel(COLUMNS * SLOT_SIZE + 1, ROWS * SLOT_SIZE + 1);
  const builder: Builder = { level, random, treasures: [], fans: [], props: [] };
  const rooms = createRooms(random);
  if (hasOffice) rooms[0] = rooms[1] = createHall(random);

  for (const room of rooms) digRoom(level, room);
  const connections = connectRooms(builder, rooms);
  const area = pickVoidArea(random, voidWidth, hasOffice);
  const catwalks = addCatwalks(builder, rooms, connections, area);
  const [startRoom, exitRoom] = furthestRooms(rooms);
  if (!hasOffice) startRoom.theme = "office";
  exitRoom.theme = "racks";
  carveVoid(builder, rooms, connections.map(({ hallway }) => hallway), area);
  for (const catwalk of catwalks) breakCatwalk(level, catwalk);
  const sealedRoom = placeMetalDoors({ level, random, rooms, connections });
  for (const room of new Set(rooms)) {
    const isLit = room === startRoom || (room.theme !== "maze" && random() < LIT_ROOM_CHANCE);
    setUpRoom(level, room, isLit);
    furnish(builder, room);
  }

  /* The corners of a room are never furnished, except by a gallery, and these two have none. */
  return {
    level,
    start: { x: startRoom.x + 0.5, y: hasOffice ? startRoom.y + startRoom.height / 2 : startRoom.y + 0.5 },
    exit: { x: exitRoom.x + exitRoom.width - 1, y: exitRoom.y + exitRoom.height - 1 },
    treasures: builder.treasures,
    fans: builder.fans,
    sealedRoom,
    rooms: [...new Set(rooms)],
    props: builder.props,
  };
}

/* ---------- rooms ---------- */

function createRooms(random: () => number): Room[] {
  const themes = shuffle([...THEMES], random);
  return themes.map((theme, index) => {
    const slotX = (index % COLUMNS) * SLOT_SIZE;
    const slotY = Math.floor(index / COLUMNS) * SLOT_SIZE;
    const size = () => MIN_ROOM_SIZE + Math.floor(random() * (MAX_ROOM_SIZE - MIN_ROOM_SIZE + 1));
    const width = size();
    const height = size();
    return {
      x: slotX + 1 + Math.floor(random() * (SLOT_SIZE - width - 1)),
      y: slotY + 1 + Math.floor(random() * (SLOT_SIZE - height - 1)),
      width,
      height,
      base: 0,
      theme,
      openings: new Set<RoomSide>(),
      isIsland: false,
    };
  });
}

/* As wide as two rooms, and the lift stands at one end of it. */
function createHall(random: () => number): Room {
  const { width, height } = OFFICE_SIZE;
  const y = 1 + Math.floor(random() * (SLOT_SIZE - height - 1));
  return { x: 1, y, width, height, base: 0, theme: "hall", openings: new Set<RoomSide>(), isIsland: false };
}

function digRoom(level: Level, room: Room) {
  for (let y = room.y; y < room.y + room.height; y++) {
    for (let x = room.x; x < room.x + room.width; x++) setTile(level, x, y, ".");
  }
}

function setUpRoom(level: Level, room: Room, isLit: boolean) {
  for (let y = room.y; y < room.y + room.height; y++) {
    for (let x = room.x; x < room.x + room.width; x++) {
      const index = tileIndex(level, x, y);
      level.floors[index] = room.base;
      const ceiling = room.base + ROOM_CEILINGS[room.theme];
      level.ceilings[index] = room.isIsland ? VOID.ceiling : ceiling;
      if (isLit) level.light[index] = ROOM_LIGHT;
    }
  }
}

/* The first and the last room are as far apart as possible. */
function furthestRooms(rooms: Room[]): [Room, Room] {
  return [rooms[0], rooms[rooms.length - 1]];
}

/* ---------- hallways ---------- */

interface Connection {
  from: number;
  to: number;
}
interface UsedConnection extends Connection {
  hallway: Hallway;
}
interface HallwayOptions {
  isLocked: boolean;
  /* In tiles. Random if it isn't given. */
  width?: number;
}

function possibleConnections(): Connection[] {
  const connections: Connection[] = [];
  for (let index = 0; index < COLUMNS * ROWS; index++) {
    const hasRight = index % COLUMNS < COLUMNS - 1;
    const hasBelow = index + COLUMNS < COLUMNS * ROWS;
    if (hasRight) connections.push({ from: index, to: index + 1 });
    if (hasBelow) connections.push({ from: index, to: index + COLUMNS });
  }
  return connections;
}

/* First enough hallways to reach every room, then a few more to make loops. */
function connectRooms(builder: Builder, rooms: Room[]): UsedConnection[] {
  const { random } = builder;
  /* The clock hangs on the wall at the other end of the hall, so there is no way out there. */
  const isAllowed = ({ from, to }: Connection) => {
    const isHall = rooms[from].theme === "hall";
    return !isHall || to === from + COLUMNS;
  };
  const connections = shuffle(possibleConnections().filter(isAllowed), random);
  const reached = new Set(rooms.flatMap((room, index) => (room === rooms[0] ? [index] : [])));
  const used = new Set<Connection>();

  while (reached.size < rooms.length) {
    const next = connections.find(({ from, to }) => reached.has(from) !== reached.has(to))!;
    const isForward = reached.has(next.from);
    const known = rooms[isForward ? next.from : next.to];
    const added = rooms[isForward ? next.to : next.from];
    added.base = pickNeighbourHeight(known.base, random);
    reached.add(next.from).add(next.to);
    used.add(next);
  }
  const result = [...used].map((connection) => {
    return { ...connection, hallway: digHallway(builder, rooms, connection, { isLocked: false }) };
  });

  for (const connection of connections) {
    const heightDifference = Math.abs(rooms[connection.from].base - rooms[connection.to].base);
    const isUseful = !used.has(connection) && heightDifference <= LEVEL_HEIGHT;
    if (!isUseful || random() > EXTRA_HALLWAY_CHANCE) continue;
    const isLocked = random() < LOCKED_CHANCE;
    result.push({ ...connection, hallway: digHallway(builder, rooms, connection, { isLocked }) });
  }
  return result;
}

/* Two rooms deep and somewhere on the grid. The outer walls stay where they are. */
function pickVoidArea(random: () => number, width: number, hasOffice: boolean): TileArea {
  const column = Math.floor(random() * (COLUMNS - width + 1));
  /* Never under the office. */
  const row = hasOffice ? 1 : Math.floor(random() * (ROWS - 1));
  return {
    left: column * SLOT_SIZE + 1,
    top: row * SLOT_SIZE + 1,
    right: (column + width) * SLOT_SIZE,
    bottom: (row + 2) * SLOT_SIZE,
  };
}

/* Narrow shortcuts over the void, between rooms that have no bridge yet. */
function addCatwalks(
  builder: Builder,
  rooms: Room[],
  existing: Connection[],
  area: TileArea,
): Hallway[] {
  const isConnected = ({ from, to }: Connection) =>
    existing.some((connection) => connection.from === from && connection.to === to);
  return possibleConnections()
    .filter((connection) => {
      const from = rooms[connection.from];
      const to = rooms[connection.to];
      const isOverVoid = isRoomInside(area, from) && isRoomInside(area, to);
      return isOverVoid && !isConnected(connection) && Math.abs(from.base - to.base) <= 1;
    })
    .map((connection) => digHallway(builder, rooms, connection, { isLocked: false, width: 1 }));
}

/* One level up or down, or sometimes the same. */
function pickNeighbourHeight(base: number, random: () => number): number {
  const options = [base - LEVEL_HEIGHT, base + LEVEL_HEIGHT, base];
  const isPossible = (height: number) => height >= 0 && height < LEVELS * LEVEL_HEIGHT;
  const possible = options.filter(isPossible);
  return possible[Math.floor(random() * possible.length)];
}

function digHallway(
  { level, random }: Builder,
  rooms: Room[],
  connection: Connection,
  options: HallwayOptions,
): Hallway {
  const from = rooms[connection.from];
  const to = rooms[connection.to];
  const isHorizontal = connection.to === connection.from + 1;
  from.openings.add(isHorizontal ? "east" : "south");
  to.openings.add(isHorizontal ? "west" : "north");

  /* The part of the wall that both rooms share. */
  const start = isHorizontal ? Math.max(from.y, to.y) : Math.max(from.x, to.x);
  const end = isHorizontal
    ? Math.min(from.y + from.height, to.y + to.height)
    : Math.min(from.x + from.width, to.x + to.width);
  const width = options.width ?? (random() < 0.4 ? 3 : 2);
  const side = start + Math.floor(random() * (end - start - width + 1));

  const first = isHorizontal ? from.x + from.width : from.y + from.height;
  const last = isHorizontal ? to.x - 1 : to.y - 1;
  const length = last - first + 1;
  for (let step = 0; step < length; step++) {
    const floor = from.base + ((to.base - from.base) * (step + 1)) / (length + 1);
    const isDoor = options.isLocked && step === Math.floor(length / 2);
    for (let offset = 0; offset < width; offset++) {
      const x = isHorizontal ? first + step : side + offset;
      const y = isHorizontal ? side + offset : first + step;
      setTile(level, x, y, isDoor ? "D" : ".");
      const index = tileIndex(level, x, y);
      level.floors[index] = floor;
      level.ceilings[index] = floor + HALLWAY_CEILING;
      level.surfaces[index] = from.base === to.base ? "ground" : "step";
    }
  }
  return isHorizontal
    ? { x: first, y: side, width: length, height: width, isHorizontal }
    : { x: side, y: first, width, height: length, isHorizontal };
}

/* The steps of a hallway are never too high: the shortest one has two tiles between the rooms. */
export const HIGHEST_HALLWAY_STEP = LEVEL_HEIGHT / 3;
if (HIGHEST_HALLWAY_STEP > STEP_HEIGHT) throw new Error("hallway steps are too high to walk up");

/* ---------- NEXUS's chamber ---------- */

const ARENA_CEILING = 4;
const ARENA_LIGHT = 0.3;
/* Digits in the drawing are blocks to stand on, this much higher per number. */
const ARENA_BLOCK_HEIGHT = 0.45;

export function createArena(): Level {
  const level = createLevel(ARENA[0].length, ARENA.length);
  ARENA.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (tile === "#") return;
      setTile(level, x, y, ".");
      const index = tileIndex(level, x, y);
      const blocks = Number(tile) || 0;
      level.floors[index] = blocks * ARENA_BLOCK_HEIGHT;
      level.ceilings[index] = ARENA_CEILING;
      level.light[index] = ARENA_LIGHT;
      if (blocks > 0) level.surfaces[index] = "platform";
    });
  });
  return level;
}
