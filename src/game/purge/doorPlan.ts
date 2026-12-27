/* Decides which hallways of a new level get a metal door. One room can be sealed off completely: the
   only way in is a terminal. All the other closed doors have a way around them. */

import { METAL_DOOR } from "./config";
import { shuffle } from "./geometry";
import { setTile, tileIndex, type Level } from "./level";
import type { Room } from "./rooms";
import type { TileArea } from "./voidRooms";

/* A hallway between two rooms, by their place in the list of rooms. */
export interface RoomConnection {
  from: number;
  to: number;
  hallway: { x: number; y: number; width: number; height: number; isHorizontal: boolean };
}

interface DoorPlan {
  level: Level;
  random: () => number;
  rooms: Room[];
  connections: RoomConnection[];
}

/* Returns the sealed room, or null if this level has none. */
export function placeMetalDoors(plan: DoorPlan): TileArea | null {
  const { level, rooms, random } = plan;
  /* Bridges can't have doors: there is nothing beside them. */
  const usable = plan.connections.filter(({ hallway }) => {
    return level.surfaces[tileIndex(level, hallway.x, hallway.y)] !== "bridge";
  });
  const sealedRoom = pickSealedRoom(plan, usable);
  const isSealed = ({ from, to }: RoomConnection) => from === sealedRoom || to === sealedRoom;

  const closed = usable.filter(isSealed);
  const others = usable.filter((connection) => !isSealed(connection));
  shuffle(others, random);
  for (const connection of others) {
    if (closed.length >= METAL_DOOR.maxClosed) break;
    const isNeeded = !areConnected(plan, sealedRoom, [...closed, connection]);
    if (!isNeeded) closed.push(connection);
  }
  const open = others.filter((connection) => !closed.includes(connection));

  for (const connection of closed) addDoor(level, connection, true);
  for (const connection of open.slice(0, METAL_DOOR.open)) addDoor(level, connection, false);
  if (sealedRoom === null) return null;
  const { x, y, width, height } = rooms[sealedRoom];
  return { left: x, top: y, right: x + width, bottom: y + height };
}

/* Not the first or the last room, not an island, and nobody has to pass through it. */
function pickSealedRoom(plan: DoorPlan, usable: RoomConnection[]): number | null {
  const { rooms, connections, random } = plan;
  const candidates = rooms.flatMap((room, index) => {
    const isEnd = room === rooms[0] || index === rooms.length - 1;
    const its = connections.filter(({ from, to }) => from === index || to === index);
    const canShutAll = its.every((connection) => usable.includes(connection));
    const isPassage = !areConnected(plan, index, its);
    return isEnd || room.isIsland || !canShutAll || isPassage ? [] : [index];
  });
  return candidates[Math.floor(random() * candidates.length)] ?? null;
}

/* Can every room except this one still be reached when these hallways are closed? */
function areConnected(
  { rooms, connections }: DoorPlan,
  without: number | null,
  closed: RoomConnection[],
): boolean {
  const queue = rooms.flatMap((room, index) => (room === rooms[0] ? [index] : []));
  const reached = new Set(queue);
  for (const room of queue) {
    for (const connection of connections) {
      if (closed.includes(connection)) continue;
      const { from, to } = connection;
      if (from !== room && to !== room) continue;
      const next = from === room ? to : from;
      if (reached.has(next) || next === without) continue;
      reached.add(next);
      queue.push(next);
    }
  }
  return reached.size === rooms.length - (without === null ? 0 : 1);
}

/* In the middle of the hallway, from wall to wall. */
function addDoor(level: Level, { hallway }: RoomConnection, isClosed: boolean) {
  const { x, y, width, height, isHorizontal } = hallway;
  const middle = Math.floor((isHorizontal ? width : height) / 2);
  const across = isHorizontal ? height : width;
  const tiles = Array.from({ length: across }, (_, offset) => {
    return isHorizontal ? { x: x + middle, y: y + offset } : { x: x + offset, y: y + middle };
  });
  const gap = isClosed ? 0 : METAL_DOOR.openGap;
  for (const tile of tiles) {
    setTile(level, tile.x, tile.y, isClosed ? "M" : ".");
    const index = tileIndex(level, tile.x, tile.y);
    level.ceilings[index] = level.floors[index] + METAL_DOOR.openGap;
  }
  const number = level.metalDoors.length + 1;
  level.metalDoors.push({ number, tiles, gap, state: isClosed ? "closed" : "open" });
}
