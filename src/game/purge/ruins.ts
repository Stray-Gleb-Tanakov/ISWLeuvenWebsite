/* Makes the first floor as old as it is: one half of it is frozen, most of the lamps are dead, pipes run under the
   ceiling, and nobody has picked anything up. Only what it looks like. The rooms come from levelGenerator.ts. */

import { isTaken, reachOf } from "./elbowRoom";
import { createRandom, distanceBetween, shuffle, wallBeside } from "./geometry";
import {
  isSolid,
  surfaceAt,
  tileAt,
  tileIndex,
  type Level,
  type OldBuilding,
  type SignKind,
  type WallSign,
} from "./level";
import type { GeneratedLevel } from "./levelGenerator";
import type { Room } from "./rooms";
import type { Point, Prop } from "./types";

const DARK = 0.018;
/* The lamps that still work, and how far their light gets. */
const LAMPS = { count: 4, light: 0.34, range: 4.6, apart: 13 };
/* From the line in the middle of the building it takes this many tiles to get really cold. */
const GETS_COLD_WITHIN = 7;
const PIPES = [
  { below: 0.2, fromWall: 0.14, radius: 0.075 },
  { below: 0.42, fromWall: 0.12, radius: 0.05 },
];

/* A building from the time when it was still new. */
export function createOldBuilding(level: Level, wear: number): OldBuilding {
  return { wear, frost: new Float32Array(level.width * level.height), signs: [] };
}

/* The clock in the office hangs on a wall of its own. */
export function clearWallBehindClock({ signs }: OldBuilding, props: Prop[]) {
  const clock = props.find(({ kind }) => kind === "clock");
  if (!clock) return;
  const openX = Math.floor(clock.x);
  for (const beside of [-1, 0, 1]) {
    const y = Math.floor(clock.y) + beside;
    signs.push({ kind: null, x: openX + 1, y, openX, openY: y });
  }
}

/* Adds the furniture that is only there to be looked at. */
export function ruinFloor({ level, rooms, start, exit }: GeneratedLevel, props: Prop[], seed: number) {
  const random = createRandom(seed * 23 + 5);
  const old = createOldBuilding(level, 1);
  level.old = old;
  const isColdInWest = random() < 0.5;
  freeze(level, old, isColdInWest);
  const solidRooms = rooms.filter((room) => !room.isIsland);
  for (const room of solidRooms) layPipes(level, room);
  putOutLamps(level, rooms, start, random);
  clearWallBehindClock(old, props);
  putUpSigns(level, old, solidRooms, start, random);
  for (const room of solidRooms) props.push(...litter({ level, old, room, start, exit, random, props }));
}

/* ---------- cold and dark ---------- */

/* The office is in the north, between the two halves, and still has a roof that works. */
function freeze(level: Level, { frost }: OldBuilding, isColdInWest: boolean) {
  const middle = level.width / 2;
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const isOffice = x < middle && y < level.height / 3;
      const into = isColdInWest ? middle - x : x - middle;
      if (isOffice || into <= 0) continue;
      const uneven = 0.75 + Math.sin(x * 0.6) * Math.sin(y * 0.5 + 1) * 0.35;
      frost[tileIndex(level, x, y)] = Math.min(1, into / GETS_COLD_WITHIN) * uneven;
    }
  }
}

function putOutLamps(level: Level, rooms: Room[], start: Point, random: () => number) {
  level.light.fill(DARK);
  /* The first one is at the other end of the office, so there is something to walk to. */
  const [office] = rooms;
  const lamps: Point[] = [{ x: office.x + office.width - 5, y: start.y }];
  const middles = rooms.slice(1).map(({ x, y, width, height }) => ({ x: x + width / 2, y: y + height / 2 }));
  const places = shuffle(middles, random);
  for (const place of places) {
    if (lamps.length >= LAMPS.count) break;
    if (lamps.every((lamp) => distanceBetween(lamp, place) > LAMPS.apart)) lamps.push(place);
  }
  for (const lamp of lamps) shineOn(level, lamp, LAMPS);
}

export function shineOn(level: Level, lamp: Point, { light, range }: { light: number; range: number }) {
  for (let y = Math.floor(lamp.y - range); y <= lamp.y + range; y++) {
    for (let x = Math.floor(lamp.x - range); x <= lamp.x + range; x++) {
      if (x < 0 || y < 0 || x >= level.width || y >= level.height) continue;
      const share = 1 - Math.hypot(x + 0.5 - lamp.x, y + 0.5 - lamp.y) / range;
      const index = tileIndex(level, x, y);
      level.light[index] = Math.max(level.light[index], light * share);
    }
  }
}

/* ---------- on the walls ---------- */

/* Along the north wall of every room, just under the ceiling. */
export function layPipes(level: Level, { x, y, width }: Pick<Room, "x" | "y" | "width">) {
  const ceiling = level.ceilings[tileIndex(level, x, y)];
  for (const { below, fromWall, radius } of PIPES) {
    const z = ceiling - below;
    const at = (pipeX: number) => ({ x: pipeX, y: y + fromWall, z });
    level.pipes.push({ from: at(x), to: at(x + width), radius });
  }
}

/* Spread over the floor. Most of them are there twice. */
const ONCE_EACH: SignKind[] = ["keepOut", "quiet", "floor", "exit"];
const SIGNS: SignKind[] = [...ONCE_EACH, "warm", ...ONCE_EACH];
const SIGNS_APART = 6;

function putUpSigns(level: Level, old: OldBuilding, rooms: Room[], start: Point, random: () => number) {
  /* Left of the lift, on the first wall anybody sees. It points at the other wall. */
  const firstSign = { x: Math.floor(start.x) + 3, y: rooms[0].y };
  const places = shuffle(rooms.slice(1).flatMap((room) => wallsOf(level, room)), random);
  addSign(level, old.signs, firstSign, "exit");
  for (const kind of SIGNS) {
    const place = places.find((candidate) => {
      return old.signs.every((sign) => Math.hypot(sign.openX - candidate.x, sign.openY - candidate.y) > SIGNS_APART);
    });
    if (place) addSign(level, old.signs, place, kind);
  }
}

export function addSign(level: Level, signs: WallSign[], open: Point, kind: SignKind) {
  const wall = wallBeside(level, open);
  if (wall) signs.push({ kind, x: open.x + wall.x, y: open.y + wall.y, openX: open.x, openY: open.y });
}

/* The tiles of a room that have a painted wall next to them. */
export function wallsOf(level: Level, { x, y, width, height }: Room): Point[] {
  const places: Point[] = [];
  for (let tileY = y; tileY < y + height; tileY++) {
    for (let tileX = x; tileX < x + width; tileX++) {
      const place = { x: tileX, y: tileY };
      const wall = tileAt(level, tileX, tileY) === "." ? wallBeside(level, place) : null;
      if (wall && surfaceAt(level, tileX + wall.x, tileY + wall.y) !== "cabinet") places.push(place);
    }
  }
  return places;
}

/* ---------- on the floor, and under the ceiling ---------- */

interface Place {
  level: Level;
  old: OldBuilding;
  room: Room;
  start: Point;
  exit: Point;
  random: () => number;
  props: Prop[];
}

interface Litter {
  kind: Prop["kind"];
  /* From the ceiling to its lower edge. Undefined for things on the floor. */
  hangs?: number;
  isAgainstWall?: boolean;
  /* Only where it's cold, or only where it isn't. */
  needs?: "frost" | "thaw";
}

const LITTER: Litter[] = [
  { kind: "fallenDesk" },
  { kind: "fallenChair" },
  { kind: "rubble" },
  { kind: "rubble", isAgainstWall: true },
  { kind: "filingCabinet", isAgainstWall: true },
  { kind: "filingCabinet", isAgainstWall: true },
  { kind: "hangingCables", hangs: 1.15 },
  { kind: "hangingCables", hangs: 1.15 },
  { kind: "hangingLamp", hangs: 0.95 },
  { kind: "bucket", needs: "thaw" },
  { kind: "tea" },
  { kind: "icicles", hangs: 0.52, isAgainstWall: true, needs: "frost" },
  { kind: "icicles", hangs: 0.52, needs: "frost" },
  { kind: "icicles", hangs: 0.52, isAgainstWall: true, needs: "frost" },
];
const TILES_PER_PIECE = 13;
const ATTEMPTS = 12;
const LITTER_APART = 1.4;
const TO_WALL = 0.26;

export function litter(place: Place): Prop[] {
  const { room, random } = place;
  const added: Prop[] = [];
  const count = Math.round((room.width * room.height) / TILES_PER_PIECE);
  for (let index = 0; index < count; index++) {
    const piece = LITTER[Math.floor(random() * LITTER.length)];
    const spot = findSpot(place, piece, added);
    if (spot) added.push(spot);
  }
  return added;
}

function isOpenAround(level: Level, x: number, y: number): boolean {
  const steps = [-1, 0, 1];
  return steps.every((stepX) => steps.every((stepY) => !isSolid(level, x + stepX, y + stepY)));
}

function findSpot(place: Place, piece: Litter, added: Prop[]): Prop | null {
  const { level, old, room, start, exit, random, props } = place;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const x = room.x + Math.floor(random() * room.width);
    const y = room.y + Math.floor(random() * room.height);
    const spot = { x: x + 0.5, y: y + 0.5 };
    const isFree = !isSolid(level, x, y) && surfaceAt(level, x, y) === "ground";
    const isCold = old.frost[tileIndex(level, x, y)] > 0.35;
    const isWrongWeather = piece.needs !== undefined && isCold !== (piece.needs === "frost");
    const wall = wallBeside(level, spot);
    const isLeaning = piece.isAgainstWall === true;
    /* Something this big needs the tiles around it too. */
    const isStuck = reachOf(piece.kind) > 0.5 && !isOpenAround(level, x, y);
    const isWrongPlace = isLeaning ? wall === null : isStuck;
    const others = [...props, ...added];
    const isCrowded = others.some((other) => distanceBetween(other, spot) < LITTER_APART);
    const isInside = isTaken(others, spot, reachOf(piece.kind));
    const lift = { x: exit.x + 0.5, y: exit.y + 0.5 };
    const isInTheWay = distanceBetween(start, spot) < 2.5 || distanceBetween(lift, spot) < 2;
    if (!isFree || isWrongWeather || isWrongPlace || isCrowded || isInside || isInTheWay) continue;

    const toWall = isLeaning && wall ? wall : { x: 0, y: 0 };
    /* Along the wall it can be anywhere, but not in it. */
    const beside = (isTowardsWall: boolean) => (random() - 0.5) * (isTowardsWall ? 0.04 : 0.3);
    const index = tileIndex(level, x, y);
    const above = piece.hangs === undefined ? 0 : level.ceilings[index] - level.floors[index] - piece.hangs;
    const lies = { x: spot.x + toWall.x * TO_WALL, y: spot.y + toWall.y * TO_WALL };
    return { kind: piece.kind, x: lies.x + beside(toWall.x !== 0), y: lies.y + beside(toWall.y !== 0), above };
  }
  return null;
}
