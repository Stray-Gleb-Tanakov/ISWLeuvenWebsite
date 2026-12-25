/* Small helpers for walking and looking around on a floor map. */

import type { GameState } from "@/game/types";

export interface Tile {
  x: number;
  y: number;
}

const SOLID_TILES = "#D▓";
const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/* One number per tile, to use in sets and maps. */
export const tileKey = (x: number, y: number) => y * 1000 + x;

function isSolid(map: string[], x: number, y: number): boolean {
  const tile = map[y]?.[x];
  return tile === undefined || SOLID_TILES.includes(tile);
}

/* True if there is no wall between two tiles. */
export function hasClearLine(map: string[], from: Tile, to: Tile): boolean {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  for (let step = 1; step < steps; step++) {
    const x = Math.round(from.x + ((to.x - from.x) * step) / steps);
    const y = Math.round(from.y + ((to.y - from.y) * step) / steps);
    if (isSolid(map, x, y)) return false;
  }
  return true;
}

/* Every tile that can be walked to, with the number of steps. Locked doors block the way. */
export function walkingDistances(map: string[], start: Tile): Map<number, number> {
  const distances = new Map([[tileKey(start.x, start.y), 0]]);
  const queue = [start];
  for (let next = 0; next < queue.length; next++) {
    const { x, y } = queue[next];
    const distance = distances.get(tileKey(x, y))!;
    for (const [offsetX, offsetY] of NEIGHBOURS) {
      const neighbour = { x: x + offsetX, y: y + offsetY };
      const key = tileKey(neighbour.x, neighbour.y);
      if (isSolid(map, neighbour.x, neighbour.y) || distances.has(key)) continue;
      distances.set(key, distance + 1);
      queue.push(neighbour);
    }
  }
  return distances;
}

/* The distance to the closest walkable tile next to a wall, or null if there is none. */
export function distanceToWall(distances: Map<number, number>, wall: Tile): number | null {
  const besides = NEIGHBOURS.map(([x, y]) => distances.get(tileKey(wall.x + x, wall.y + y)));
  const reachable = besides.filter((distance) => distance !== undefined);
  return reachable.length > 0 ? Math.min(...reachable) : null;
}

/* Tiles that already have something standing or lying on them. */
export function occupiedTiles(state: GameState, floor: number): Set<number> {
  const things = [
    ...state.enemies.filter((enemy) => enemy.alive),
    ...state.npcs,
    ...state.merchants,
    ...state.uplinks,
    ...state.puzzles,
    ...state.traps,
    ...state.groundItems.filter((item) => !item.picked),
  ];
  const onFloor = things.filter((thing) => thing.floor === floor);
  return new Set(onFloor.map((thing) => tileKey(thing.x, thing.y)));
}
