/* Everything on a floor that nobody walks through, and how to get around it. Robots walk around it as well, but if
   there's no way around, they climb over it: they must never get stuck.

   Neither may the player. Whatever would close the only way past it doesn't stop anybody (waysPast.ts), and whoever is
   enclosed anyway can squeeze out after a moment (makingRoom.ts). */

import { PLAYER } from "./config";
import { angleTo, distanceBetween } from "./geometry";
import { isInHouse } from "./indoors";
import { isSolid, type Level } from "./level";
import { furnitureIn } from "./modelOf";
import { bodyOf } from "./player";
import { ELBOWS, gapTo, isAtHeight, solidFrom, type SolidThing } from "./solidBoxes";
import { HOUSE_SCALE } from "./specialConfig";
import type { Game, Point, Prop } from "./types";
import { closesTheWay, DETOUR, fitsBetweenWalls, wander } from "./waysPast";

interface Furniture {
  props: Game["props"];
  count: number;
  things: SolidThing[];
  /* These would close the only way, so everybody can walk through them. */
  letThrough: SolidThing[];
}

const known = new WeakMap<Level, Furniture>();

export function solidThingsIn(game: Game): SolidThing[] {
  const { level, props } = game;
  const before = known.get(level);
  /* Whoever is in a locker doesn't see it from outside. */
  const isUpToDate = before?.props === props && before.count === props.length;
  if (before && (isUpToDate || game.hiding)) return before.things;
  const scale = isInHouse(game) ? HOUSE_SCALE : 1;
  const all = furnitureIn(game).flatMap((placed) => solidFrom(placed, scale) ?? []);
  const things = all.filter((thing) => !hidesLoot(game, thing));
  /* A chair rather than a cupboard. */
  const smallFirst = [...things].sort((first, second) => sizeOf(first) - sizeOf(second));
  for (const thing of smallFirst) {
    if (closesTheWay(level, thing, things)) things.splice(things.indexOf(thing), 1);
  }
  const letThrough = all.filter((thing) => !things.includes(thing));
  known.set(level, { props, count: props.length, things, letThrough });
  return things;
}

/* Nobody misses one of these. */
const SPARE: Prop["kind"][] = ["filingCabinet", "fallenDesk", "chair"];

/* A 1 for every tile with something in the middle of it. */
export function crowdedTiles(game: Game): Uint8Array {
  const { width, height } = game.level;
  const crowded = new Uint8Array(width * height);
  for (const thing of solidThingsIn(game)) {
    const reach = Math.ceil(Math.max(-thing.left, thing.right, -thing.back, thing.front) * 1.5);
    for (let y = Math.floor(thing.y) - reach; y <= thing.y + reach; y++) {
      for (let x = Math.floor(thing.x) - reach; x <= thing.x + reach; x++) {
        const isInside = x >= 0 && y >= 0 && x < width && y < height;
        if (isInside && gapTo(thing, { x: x + 0.5, y: y + 0.5 }) < ELBOWS) crowded[y * width + x] = 1;
      }
    }
  }
  return crowded;
}

/* Called once for every new floor. */
export function clearTheWay(game: Game) {
  solidThingsIn(game);
  const { letThrough } = known.get(game.level)!;
  const isInTheWay = ({ x, y }: Point) => letThrough.some((thing) => thing.x === x && thing.y === y);
  game.props = game.props.filter((prop) => !SPARE.includes(prop.kind) || !isInTheWay(prop));
}

const sizeOf = ({ left, right, back, front }: SolidThing): number => (right - left) * (front - back);

/* Loot that nobody could reach any more. */
function hidesLoot({ items }: Game, thing: SolidThing): boolean {
  return items.some((item) => gapTo(thing, item) < ELBOWS - PLAYER.itemReach + 0.1);
}

/* Something that fell down in the middle of a table can still be reached. */
export function depthInThings(game: Game, place: Point): number {
  return Math.max(0, ...solidThingsIn(game).map((thing) => ELBOWS - gapTo(thing, place)));
}

/* ---------- around it ---------- */

/* The way of the player to somewhere close by. Null if there is none. */
export function wayFrom(game: Game, hasFound: (place: Point) => boolean): Point[] | null {
  const { player, level } = game;
  const near = solidThingsIn(game).filter((thing) => {
    return distanceBetween(thing, player) < DETOUR * 2 && isAtHeight(thing, player.z, bodyOf(player).height);
  });
  const isFree = (place: Point) => {
    return fitsBetweenWalls(level, place) && !near.some((thing) => gapTo(thing, place) < ELBOWS);
  };
  return wander(level, player, isFree, hasFound);
}

/* Whether there is furniture within this distance. */
export const isAmongThings = (game: Game, place: Point, distance: number): boolean => {
  return solidThingsIn(game).some((thing) => gapTo(thing, place) < distance);
};

/* How far ahead it looks, and which ways it tries, in radians. */
const LOOKS_AHEAD = 0.55;
const WAYS_AROUND = [0.5, 0.95, 1.4];
const NARROW = 0.16;

/* The same angle, or the closest one that goes around whatever stands there. */
export function wayAround(game: Game, { x, y, z }: Point & { z: number }, angle: number): number {
  const near = solidThingsIn(game).filter((thing) => {
    return isAtHeight(thing, z, 0.6) && gapTo(thing, { x, y }) < LOOKS_AHEAD + NARROW;
  });
  if (near.length === 0) return angle;
  const isBlocked = (way: number) => {
    return near.some((thing) => {
      const now = gapTo(thing, { x, y });
      const step = LOOKS_AHEAD * 0.6;
      const then = gapTo(thing, { x: x + Math.cos(way) * step, y: y + Math.sin(way) * step });
      return then < NARROW && then < now;
    });
  };
  if (!isBlocked(angle)) return angle;
  /* On the side where there is less of it, and always on the same one. */
  const thing = near.reduce((first, second) => (gapTo(first, { x, y }) < gapTo(second, { x, y }) ? first : second));
  const beside = Math.sin(angleTo({ x, y }, thing) - angle);
  const first = beside > 0 ? -1 : 1;
  for (const turn of WAYS_AROUND) {
    for (const side of [first, -first]) {
      const way = angle + turn * side;
      const isWall = isSolid(game.level, x + Math.cos(way) * LOOKS_AHEAD, y + Math.sin(way) * LOOKS_AHEAD);
      if (!isWall && !isBlocked(way)) return way;
    }
  }
  return angle;
}
