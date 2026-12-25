/* Opens up a part of a level: the walls between its rooms fall away into the void. The rooms stay
   behind as islands and the hallways as bridges. */

import { VOID } from "./config";
import { angleTo } from "./geometry";
import { isSolid, isVoid, setTile, tileIndex, type FanArea, type Level } from "./level";
import { createUpdraft, type Builder, type Room } from "./rooms";
import type { Point } from "./types";

/* In tiles. right and bottom are just outside of it. */
export interface TileArea {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/* A hallway between two rooms, before it became a bridge. */
export interface Hallway {
  x: number;
  y: number;
  width: number;
  height: number;
  isHorizontal: boolean;
}

function isInside(area: TileArea, { x, y }: Point): boolean {
  return x >= area.left && x < area.right && y >= area.top && y < area.bottom;
}

export function isRoomInside(area: TileArea, room: Room): boolean {
  const lastTile = { x: room.x + room.width - 1, y: room.y + room.height - 1 };
  return isInside(area, room) && isInside(area, lastTile);
}

export function carveVoid(builder: Builder, rooms: Room[], hallways: Hallway[], area: TileArea) {
  const { level } = builder;
  const islands = rooms.filter((room) => isRoomInside(area, room));
  const isInRoom = (x: number, y: number) =>
    islands.some((room) => {
      return x >= room.x && y >= room.y && x < room.x + room.width && y < room.y + room.height;
    });

  for (let y = area.top; y < area.bottom; y++) {
    for (let x = area.left; x < area.right; x++) {
      const index = tileIndex(level, x, y);
      level.ceilings[index] = VOID.ceiling;
      if (level.tiles[y][x] === "#") makeVoid(level, x, y);
      else if (!isInRoom(x, y)) makeBridge(level, x, y);
    }
  }
  for (const room of islands) room.isIsland = true;
  addVentilators(builder, hallways.filter((hallway) => isInside(area, hallway)));
  addPillars(builder, area);
  addUpdrafts(builder, area);
}

function makeVoid(level: Level, x: number, y: number) {
  const index = tileIndex(level, x, y);
  setTile(level, x, y, ".");
  level.floors[index] = VOID.floor;
  level.surfaces[index] = "void";
}

function makeBridge(level: Level, x: number, y: number) {
  setTile(level, x, y, ".");
  level.surfaces[tileIndex(level, x, y)] = "bridge";
}

/* Takes two tiles out of the middle of a catwalk. Crossing it takes a jump, a dash or the hook. */
export function breakCatwalk(level: Level, hallway: Hallway) {
  const { x, y, width, height, isHorizontal } = hallway;
  const length = isHorizontal ? width : height;
  if (length < 4) return;
  const middle = Math.floor(length / 2) - 1;
  for (let step = middle; step < middle + 2; step++) {
    if (isHorizontal) makeVoid(level, x + step, y);
    else makeVoid(level, x, y + step);
  }
}

/* ---------- things in the void ---------- */

function isVoidAround(level: Level, x: number, y: number, distance: number): boolean {
  for (let tileY = y - distance; tileY <= y + distance; tileY++) {
    for (let tileX = x - distance; tileX <= x + distance; tileX++) {
      const isOpen = !isSolid(level, tileX, tileY);
      if (!isOpen || !isVoid(level, tileX, tileY)) return false;
    }
  }
  return true;
}

/* A big ventilator beside a bridge. Every few seconds it blows everything off. */
function addVentilators({ level, random, fans }: Builder, bridges: Hallway[]) {
  for (const bridge of bridges) {
    if (random() > VOID.ventilatorChance) continue;
    const { isHorizontal } = bridge;
    const centre = { x: bridge.x + bridge.width / 2, y: bridge.y + bridge.height / 2 };
    const halfWidth = (isHorizontal ? bridge.height : bridge.width) / 2;
    const side = random() < 0.5 ? 1 : -1;
    const offset = side * (halfWidth + 1.4);
    const machine = isHorizontal
      ? { x: centre.x, y: centre.y + offset }
      : { x: centre.x + offset, y: centre.y };
    if (!isVoid(level, machine.x, machine.y)) continue;

    /* It blows away from itself, across the bridge. */
    const blowsTo = angleTo(machine, centre);
    fans.push({
      kind: "side",
      area: areaAround(centre, isHorizontal ? 3 : 2, isHorizontal ? 2 : 3),
      angle: blowsTo,
      phase: random() * 10,
      machine: { ...machine, z: level.floors[tileIndex(level, centre.x, centre.y)] + 0.5 },
    });
  }
}

function areaAround(centre: Point, halfWidth: number, halfHeight: number): FanArea {
  return {
    left: centre.x - halfWidth,
    right: centre.x + halfWidth,
    back: centre.y - halfHeight,
    front: centre.y + halfHeight,
  };
}

function findOpenVoid({ level, random }: Builder, area: TileArea, distance: number): Point | null {
  const spots: Point[] = [];
  for (let y = area.top + distance; y < area.bottom - distance; y++) {
    for (let x = area.left + distance; x < area.right - distance; x++) {
      if (isVoidAround(level, x, y, distance)) spots.push({ x, y });
    }
  }
  return spots[Math.floor(random() * spots.length)] ?? null;
}

/* Lonely pillars with something good on top. Only the hook gets there. */
function addPillars(builder: Builder, area: TileArea) {
  const { level, random, treasures } = builder;
  for (let count = 0; count < VOID.pillars; count++) {
    const spot = findOpenVoid(builder, area, 1);
    if (!spot) return;
    const index = tileIndex(level, spot.x, spot.y);
    level.floors[index] = 1.4 + random() * 1.8;
    level.surfaces[index] = "platform";
    treasures.push(spot);
  }
}

/* Air that blows up out of the void. Falling into it is lucky. */
function addUpdrafts(builder: Builder, area: TileArea) {
  for (let count = 0; count < VOID.updrafts; count++) {
    const spot = findOpenVoid(builder, area, 1);
    if (!spot) return;
    builder.fans.push(createUpdraft(spot, 1.5, VOID.updraftTop));
  }
}
