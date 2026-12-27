/* What can be built inside a room: tables, crates, a pit, a gallery, a lift to a high ledge. */

import { setTile, tileIndex, type Fan, type Level, type Surface } from "./level";
import { buildOffice } from "./officePlan";
import type { Point, Prop } from "./types";

export type RoomTheme =
  | "hall"
  | "office"
  | "storage"
  | "pit"
  | "gallery"
  | "tower"
  | "racks"
  | "maze"
  | CanteenTheme
  | HelpdeskTheme;
/* The rooms of the second floor, see canteenPlan.ts. */
export type HelpdeskTheme = "lobby" | "waitingRoom" | "backOffice" | "callCentre" | "ticketArchive" | "servers";

export type CanteenTheme = "lobby" | "cloakroom" | "canteen" | "kitchen" | "servers" | "copyRoom";
export type RoomSide = "north" | "south" | "west" | "east";

export interface Room {
  x: number;
  y: number;
  width: number;
  height: number;
  /* The height of its floor. */
  base: number;
  theme: RoomTheme;
  /* Sides with a hallway. */
  openings: Set<RoomSide>;
  /* It has no walls: there is void around it. */
  isIsland: boolean;
}

export interface Builder {
  level: Level;
  random: () => number;
  /* Places that are worth climbing to. */
  treasures: Point[];
  fans: Fan[];
  /* Things that only stand there. */
  props: Prop[];
}

const TABLE_HEIGHT = 0.45;
const CRATE_HEIGHT = 0.5;
const PIT_STEP = 0.33;
const GALLERY_HEIGHT = 1.4;
const GALLERY_DEPTH = 2;
const TOWER_HEIGHT = 2.6;

/* From the room's floor to its ceiling. */
export const ROOM_CEILINGS: Record<RoomTheme, number> = {
  waitingRoom: 1.6,
  backOffice: 1.6,
  callCentre: 1.6,
  ticketArchive: 1.6,
  lobby: 2,
  cloakroom: 2.1,
  canteen: 2.35,
  kitchen: 2,
  servers: 2.6,
  copyRoom: 1.9,
  hall: 2.4,
  office: 2.2,
  racks: 2.2,
  maze: 2.2,
  pit: 2.8,
  storage: 3.2,
  gallery: 3.2,
  tower: 4.4,
};

export function middleOf(room: Room): Point {
  return { x: room.x + Math.floor(room.width / 2), y: room.y + Math.floor(room.height / 2) };
}

function raise({ level }: Builder, x: number, y: number, height: number, surface: Surface) {
  const index = tileIndex(level, x, y);
  level.floors[index] = height;
  level.surfaces[index] = surface;
}

export function furnish(builder: Builder, room: Room) {
  switch (room.theme) {
    case "hall":
      builder.props.push(...buildOffice(builder.level, room.x - 1, room.y - 1, builder.random));
      return;
    case "office":
      return placeTables(builder, room);
    case "racks":
      return placeRacks(builder, room);
    case "maze":
      return buildMaze(builder, room);
    case "storage":
      return placeCrates(builder, room);
    case "pit":
      return digPit(builder, room);
    case "gallery":
      return buildGallery(builder, room);
    case "tower":
      return buildTower(builder, room);
  }
}

/* Every feature stays two tiles away from the walls, so there is always a way around it. */
const EDGE = 2;

function placeTables(builder: Builder, room: Room) {
  for (let y = room.y + EDGE; y < room.y + room.height - EDGE; y += 3) {
    for (let x = room.x + EDGE; x < room.x + room.width - EDGE - 1; x += 4) {
      if (builder.random() < 0.2) continue;
      raise(builder, x, y, room.base + TABLE_HEIGHT, "table");
      raise(builder, x + 1, y, room.base + TABLE_HEIGHT, "table");
      if (builder.random() < 0.15) builder.treasures.push({ x, y });
    }
  }
}

function placeRacks({ level, random }: Builder, room: Room) {
  for (let x = room.x + EDGE; x < room.x + room.width - EDGE; x += 3) {
    const gap = room.y + EDGE + Math.floor(random() * (room.height - EDGE * 2));
    for (let y = room.y + EDGE; y < room.y + room.height - EDGE; y++) {
      if (y !== gap) placeCabinet(level, x, y);
    }
  }
}

function placeCabinet(level: Level, x: number, y: number) {
  setTile(level, x, y, "#");
  level.surfaces[tileIndex(level, x, y)] = "cabinet";
}

/* Chance that a wall inside a maze is left out, which makes a loop. */
const MAZE_LOOP_CHANCE = 0.12;

/* Server racks with narrow paths between them. A path around the outside stays open. */
function buildMaze({ level, random, treasures }: Builder, room: Room) {
  const left = room.x + 1;
  const top = room.y + 1;
  /* Paths are on the odd tiles, so the size has to be odd. */
  const width = room.width - 2 - ((room.width - 1) % 2);
  const height = room.height - 2 - ((room.height - 1) % 2);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) placeCabinet(level, left + x, top + y);
  }

  const isRack = (x: number, y: number) => level.tiles[top + y][left + x] === "#";
  const open = (x: number, y: number) => {
    setTile(level, left + x, top + y, ".");
    level.surfaces[tileIndex(level, left + x, top + y)] = "ground";
  };
  const directions = [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];
  const isInMaze = (x: number, y: number) => x > 0 && y > 0 && x < width && y < height;

  /* Digs from path to path until every path has been reached. */
  const route = [{ x: 1, y: 1 }];
  open(1, 1);
  while (route.length > 0) {
    const { x, y } = route[route.length - 1];
    const options = directions.filter(([stepX, stepY]) => {
      return isInMaze(x + stepX, y + stepY) && isRack(x + stepX, y + stepY);
    });
    if (options.length === 0) {
      route.pop();
      continue;
    }
    const [stepX, stepY] = options[Math.floor(random() * options.length)];
    open(x + stepX / 2, y + stepY / 2);
    open(x + stepX, y + stepY);
    route.push({ x: x + stepX, y: y + stepY });
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const isBetweenPaths = x % 2 !== y % 2;
      if (isBetweenPaths && isRack(x, y) && random() < MAZE_LOOP_CHANCE) open(x, y);
    }
  }
  /* One way in on opposite sides. */
  open(0, 1 + 2 * Math.floor((random() * (height - 1)) / 2));
  open(width - 1, 1 + 2 * Math.floor((random() * (height - 1)) / 2));
  treasures.push({ x: left + width - 2, y: top + 1 });
}

/* A pile of crates like a staircase for giants: jump from one to the next. */
function placeCrates(builder: Builder, room: Room) {
  const piles = [
    { x: room.x + EDGE, y: room.y + EDGE },
    { x: room.x + room.width - EDGE - 3, y: room.y + room.height - EDGE - 2 },
  ];
  for (const pile of piles) {
    const heights = [
      [1, 2, 3],
      [1, 1, 3],
    ];
    const isMirrored = builder.random() < 0.5;
    heights.forEach((row, offsetY) => {
      row.forEach((crates, column) => {
        const x = pile.x + (isMirrored ? 2 - column : column);
        raise(builder, x, pile.y + offsetY, room.base + crates * CRATE_HEIGHT, "crate");
        if (crates === 3 && offsetY === 0) builder.treasures.push({ x, y: pile.y });
      });
    });
  }
}

/* Steps going down on every side. */
function digPit(builder: Builder, room: Room) {
  const deepest = Math.floor(Math.min(room.width, room.height) / 2) - EDGE;
  for (let y = room.y + EDGE; y < room.y + room.height - EDGE; y++) {
    for (let x = room.x + EDGE; x < room.x + room.width - EDGE; x++) {
      const fromEdge = Math.min(
        x - room.x,
        y - room.y,
        room.x + room.width - 1 - x,
        room.y + room.height - 1 - y,
      );
      const depth = Math.min(deepest, fromEdge - EDGE + 1);
      raise(builder, x, y, room.base - depth * PIT_STEP, "step");
    }
  }
  builder.treasures.push(middleOf(room));
}

/* A balcony along one wall, with stairs at one end. */
function buildGallery(builder: Builder, room: Room) {
  const sides: RoomSide[] = ["north", "south", "west", "east"];
  const side = sides.find((candidate) => !room.openings.has(candidate));
  if (!side) {
    placeCrates(builder, room);
    return;
  }

  const isHorizontal = side === "north" || side === "south";
  const length = isHorizontal ? room.width : room.height;
  const stairs = Math.ceil(GALLERY_HEIGHT / PIT_STEP);
  /* along runs over the length of the wall, depth goes from the wall into the room. */
  const tileOn = (along: number, depth: number): Point => {
    if (side === "north") return { x: room.x + along, y: room.y + depth };
    if (side === "south") return { x: room.x + along, y: room.y + room.height - 1 - depth };
    if (side === "west") return { x: room.x + depth, y: room.y + along };
    return { x: room.x + room.width - 1 - depth, y: room.y + along };
  };

  for (let along = 0; along < length; along++) {
    const isStairs = along < stairs - 1;
    const height = isStairs ? ((along + 1) / stairs) * GALLERY_HEIGHT : GALLERY_HEIGHT;
    for (let depth = 0; depth < GALLERY_DEPTH; depth++) {
      const { x, y } = tileOn(along, depth);
      raise(builder, x, y, room.base + height, isStairs ? "step" : "platform");
    }
  }
  builder.treasures.push(tileOn(length - 1, 0));

  /* A ventilator in the floor, for people who don't like stairs. */
  const besideGallery = tileOn(length - 2, GALLERY_DEPTH);
  raise(builder, besideGallery.x, besideGallery.y, room.base, "fan");
  const maxHeight = room.base + GALLERY_HEIGHT + 0.5;
  builder.fans.push(createUpdraft(besideGallery, 0.5, maxHeight));
}

/* Air that blows up. */
export function createUpdraft(tile: Point, halfSize: number, maxHeight: number): Fan {
  const x = tile.x + 0.5;
  const y = tile.y + 0.5;
  const area = {
    left: x - halfSize,
    right: x + halfSize,
    back: y - halfSize,
    front: y + halfSize,
  };
  return { kind: "up", area, maxHeight };
}

/* A high ledge in the middle of the room. The lift beside it is the only way up. */
function buildTower(builder: Builder, room: Room) {
  const middle = middleOf(room);
  const high = room.base + TOWER_HEIGHT;
  for (let y = middle.y - 1; y <= middle.y + 1; y++) {
    for (let x = middle.x - 1; x <= middle.x + 1; x++) raise(builder, x, y, high, "platform");
  }
  const tiles = [
    { x: middle.x - 1, y: middle.y + 2 },
    { x: middle.x, y: middle.y + 2 },
  ];
  for (const { x, y } of tiles) raise(builder, x, y, room.base, "lift");
  builder.level.lifts.push({ tiles, low: room.base, high, state: "low", waitTime: 0 });
  builder.treasures.push({ x: middle.x + 1, y: middle.y - 1 }, middle);
}
