/* Once per run ISW-Chan prepares a room: pink light, one box in the middle. It holds a gift or a
   trap, and how much she likes the player decides which is more likely. */

import { FLOOR_MAPS } from "@/game/data";
import { occupiedTiles, tileKey, type Tile } from "@/game/grid";
import { moodOf, type Mood } from "@/game/iswchan";
import { GEN_H, GEN_W, roomsOn } from "@/game/mapgen";
import type { GameState } from "@/game/types";

/* The first and the last two floors never have it. */
const FIRST_FLOOR = 1;
const FLOOR_COUNT = 3;
const GIFT_CHANCE: Record<Mood, number> = { cold: 0.2, curious: 0.6, attached: 0.9 };

interface Room extends Tile {
  w: number;
  h: number;
}

export interface GiftRoom {
  room: Room;
  box: Tile;
}

/* A fixed random number from 0 to 1 for this run. */
function runRandom(seed: number, salt: number): number {
  let hash = (seed ^ Math.imul(salt, 0x9e3779b1)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b) >>> 0;
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

function middleOf(room: Room): Tile {
  return { x: room.x + Math.floor(room.w / 2), y: room.y + Math.floor(room.h / 2) };
}

function isQuietRoom(map: string[], room: Room): boolean {
  const rows = map.slice(room.y, room.y + room.h).map((row) => row.slice(room.x, room.x + room.w));
  const isSpecial = rows.some((row) => /[@>▓L]/.test(row));
  const middle = middleOf(room);
  return !isSpecial && map[middle.y]?.[middle.x] === ".";
}

/* Her room on this floor, or null. Always the same one during a run. */
export function giftRoomOn(state: GameState, floor: number): GiftRoom | null {
  const giftFloor = FIRST_FLOOR + Math.floor(runRandom(state.seed, 11) * FLOOR_COUNT);
  const map = state.maps[floor];
  const isGenerated = map?.length === GEN_H && map[0]?.length === GEN_W;
  if (state.talk || state.giftOpened || floor !== giftFloor || !isGenerated) return null;

  const start = FLOOR_MAPS[floor];
  const rooms = roomsOn(floor, state.seed, start).filter((room) => isQuietRoom(map, room));
  const room = rooms[Math.floor(runRandom(state.seed, 23) * rooms.length)];
  return room ? { room, box: middleOf(room) } : null;
}

export function isInRoom({ room }: GiftRoom, { x, y }: Tile): boolean {
  return x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h;
}

/* The tiles her pink light falls on. */
export function pinkTiles(state: GameState): Set<number> {
  const tiles = new Set<number>();
  const gift = giftRoomOn(state, state.player!.floor);
  if (!gift) return tiles;
  const { room } = gift;
  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) tiles.add(tileKey(x, y));
  }
  return tiles;
}

export function isGiftATrap(state: GameState): boolean {
  return runRandom(state.seed, 37) >= GIFT_CHANCE[moodOf(state.iswAffection)];
}

/* Free tiles around the box, for whatever was hiding in the room. */
export function freeTilesAround(state: GameState, floor: number, centre: Tile): Tile[] {
  const occupied = occupiedTiles(state, floor);
  const tiles: Tile[] = [];
  for (let y = centre.y - 2; y <= centre.y + 2; y++) {
    for (let x = centre.x - 2; x <= centre.x + 2; x++) {
      const distance = Math.max(Math.abs(x - centre.x), Math.abs(y - centre.y));
      const isFree = state.maps[floor][y]?.[x] === "." && !occupied.has(tileKey(x, y));
      if (distance === 2 && isFree) tiles.push({ x, y });
    }
  }
  return tiles;
}
