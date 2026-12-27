/* Who worked in which room of the fourth floor, and what has grown there since. Every storey has a greenhouse. From
   there the moss has gone everywhere, and the roots have found the holes. */

import { distanceBetween, wallBeside } from "./geometry";
import type { LabLook } from "./labView";
import { isSolid, surfaceAt, tileIndex, type Level } from "./level";
import type { Room } from "./rooms";
import { STOREYS } from "./storeyConfig";
import { isHole, isUnderHole } from "./storeys";
import type { Point, Prop } from "./types";

export const GARDEN = {
  /* How much moss there is, from 0 to 1: in a greenhouse, around the shaft, and everywhere else. */
  greenhouse: 0.95,
  shaft: 0.62,
  elsewhere: 0.26,
  /* In tiles, from the middle of a greenhouse. */
  spreads: 13,
  /* The shares of the walls and of the edges where something hangs down. */
  vines: 0.5,
  vinesInHall: 0.2,
  roots: 0.4,
  /* The lamps over the seedlings. Some of them have died as well. */
  brokenLamps: 0.3,
  lampReaches: 5.4,
  lampLight: 1,
};

type StoreyRoom = "greenhouse" | "laboratory" | "store" | "archive";
export const ROOMS_OF_A_STOREY: StoreyRoom[] = ["greenhouse", "laboratory", "store", "archive"];

/* Where it is in the level, and what it is. */
export interface NamedRoom {
  room: Pick<Room, "x" | "y" | "width" | "height">;
  kind: StoreyRoom | "hall";
}

const middleOf = ({ x, y, width, height }: NamedRoom["room"]): Point => ({ x: x + width / 2, y: y + height / 2 });
const isInRoom = ({ room }: NamedRoom, x: number, y: number): boolean => {
  return x >= room.x && x < room.x + room.width && y >= room.y && y < room.y + room.height;
};

export function growEverywhere(level: Level, rooms: NamedRoom[], benches: Prop[], random: () => number): Prop[] {
  level.lab = lookOf(level, rooms, benches);
  return [...hangVines(level, rooms, random), ...hangRoots(level, random)];
}

/* ---------- moss and tiles ---------- */

function lookOf(level: Level, rooms: NamedRoom[], benches: Prop[]): LabLook {
  const { width, height } = level;
  const size = width * height;
  const violet = shineOver(level, rooms, benches);
  const look = { moss: new Float32Array(size), tiled: new Float32Array(size), violet };
  const greenhouses = rooms.filter(({ kind }) => kind === "greenhouse");
  for (let y = 0; y < STOREYS.count * STOREYS.pitch; y++) {
    const storey = Math.floor(y / STOREYS.pitch);
    const [closest] = greenhouses.filter(({ room }) => Math.floor(room.y / STOREYS.pitch) === storey);
    for (let x = 0; x < width; x++) {
      const index = tileIndex(level, x, y);
      const home = rooms.find((room) => isInRoom(room, x, y));
      const away = closest ? distanceBetween({ x: x + 0.5, y: y + 0.5 }, middleOf(closest.room)) : Infinity;
      const spread = Math.max(0, 1 - away / GARDEN.spreads) * GARDEN.greenhouse;
      const own = home?.kind === "hall" ? GARDEN.shaft * nearnessToHole(level, x, y) : GARDEN.elsewhere;
      look.moss[index] = home?.kind === "greenhouse" ? GARDEN.greenhouse : Math.max(own, spread * 0.8);
      look.tiled[index] = home?.kind === "laboratory" || home?.kind === "greenhouse" ? 1 : 0;
    }
  }
  return look;
}

/* Only in the room with the lamp. The walls around it get as much as the floor in front of them. */
function shineOver(level: Level, rooms: NamedRoom[], benches: Prop[]): Float32Array {
  const violet = new Float32Array(level.width * level.height);
  for (const bench of benches.filter(({ isEmpty }) => !isEmpty)) {
    const home = rooms.find((room) => isInRoom(room, Math.floor(bench.x), Math.floor(bench.y)));
    if (!home) continue;
    const { x: left, y: top, width, height } = home.room;
    for (let y = top - 1; y <= top + height; y++) {
      for (let x = left - 1; x <= left + width; x++) {
        const inside = {
          x: Math.max(left, Math.min(left + width - 1, x)) + 0.5,
          y: Math.max(top, Math.min(top + height - 1, y)) + 0.5,
        };
        const share = Math.max(0, 1 - distanceBetween(inside, bench) / GARDEN.lampReaches);
        const index = tileIndex(level, x, y);
        violet[index] = Math.max(violet[index], share ** 1.6 * GARDEN.lampLight);
      }
    }
  }
  return violet;
}

function nearnessToHole(level: Level, x: number, y: number): number {
  for (let away = 0; away < 4; away++) {
    for (const [stepX, stepY] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [atX, atY] = [x + stepX * away, y + stepY * away];
      if (isHole(level, atX, atY) || isUnderHole(level, atX, atY)) return 1 - away * 0.2;
    }
  }
  return 0.35;
}

/* ---------- what hangs down ---------- */

function hangVines(level: Level, rooms: NamedRoom[], random: () => number): Prop[] {
  const props: Prop[] = [];
  for (const { room, kind } of rooms) {
    const share = kind === "greenhouse" ? GARDEN.vines : kind === "hall" ? GARDEN.vinesInHall : 0;
    for (let y = room.y; y < room.y + room.height; y++) {
      for (let x = room.x; x < room.x + room.width; x++) {
        const place = { x: x + 0.5, y: y + 0.5 };
        const wall = isSolid(level, x, y) ? null : wallBeside(level, place);
        if (!wall || surfaceAt(level, x, y) !== "ground" || random() >= share) continue;
        const index = tileIndex(level, x, y);
        props.push({
          kind: "vines",
          x: place.x + wall.x * 0.44,
          y: place.y + wall.y * 0.44,
          angle: Math.atan2(-wall.y, -wall.x),
          above: level.ceilings[index] - level.floors[index],
        });
      }
    }
  }
  return props;
}

const BESIDE = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/* From the edges of a hole down into the storey below. Not where the air would blow them away. */
function hangRoots(level: Level, random: () => number): Prop[] {
  const props: Prop[] = [];
  for (let y = STOREYS.pitch; y < STOREYS.count * STOREYS.pitch; y++) {
    const storey = Math.floor(y / STOREYS.pitch);
    for (let x = 0; x < level.width; x++) {
      const isWindy = surfaceAt(level, x, y - STOREYS.pitch) === "fan";
      if (!isHole(level, x, y) || isWindy) continue;
      for (const [offsetX, offsetY] of BESIDE) {
        const beside = surfaceAt(level, x + offsetX, y + offsetY);
        const isEdge = beside !== "hole" && beside !== "bridge";
        if (!isEdge || random() >= GARDEN.roots) continue;
        props.push({
          kind: "roots",
          x: x + 0.5 + offsetX * 0.43,
          y: y + 0.5 + offsetY * 0.43 - STOREYS.pitch,
          angle: Math.atan2(-offsetY, -offsetX),
          above: storey * STOREYS.rise - level.floors[tileIndex(level, x, y - STOREYS.pitch)],
        });
      }
    }
  }
  return props;
}
