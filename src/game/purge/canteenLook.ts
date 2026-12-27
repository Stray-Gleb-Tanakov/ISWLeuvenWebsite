/* Makes the second floor as old as the first one. It's the same building and the same paint, only in blue, and the
   cold comes from the lift. Cables hang everywhere, and somebody has left the chairs the way they fell. */

import { CANTEEN_LIGHT as LIGHT } from "./canteenConfig";
import { createRandom, distanceBetween, wallBeside } from "./geometry";
import { isSolid, surfaceAt, tileIndex, type Level, type OldBuilding, type SignKind } from "./level";
import type { GeneratedLevel } from "./levelGenerator";
import type { CanteenTheme, Room } from "./rooms";
import { addSign, createOldBuilding, layPipes, litter, shineOn, wallsOf } from "./ruins";
import type { Point, Prop } from "./types";

export function ruinCanteen(generated: GeneratedLevel, seed: number) {
  const { level, rooms, start, exit, props } = generated;
  const random = createRandom(seed * 29 + 11);
  const old: OldBuilding = { ...createOldBuilding(level, 1), paint: "blue" };
  level.old = old;
  const roomOf = (theme: CanteenTheme) => rooms.find((room) => room.theme === theme)!;
  freeze(level, old, middleOf(roomOf("cloakroom")));
  for (const room of rooms) layPipes(level, room);
  lightUp(level, rooms);
  putUpSigns(level, old, rooms, random);
  props.push(...chairsAround(level, roomOf("canteen"), random));
  for (const room of rooms.filter(({ theme }) => theme !== "servers")) {
    props.push(...litter({ level, old, room, start, exit, random, props }));
  }
  props.push(...hangCables(level, props, start, random));
}

const middleOf = ({ x, y, width, height }: Room): Point => ({ x: x + width / 2, y: y + height / 2 });

/* It snows a few metres further down. Nobody up here knows that. */
function freeze(level: Level, { frost }: OldBuilding, coldest: Point) {
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const share = 1 - distanceBetween({ x: x + 0.5, y: y + 0.5 }, coldest) / LIGHT.coldWithin;
      const uneven = 0.75 + Math.sin(x * 0.7) * Math.sin(y * 0.6 + 2) * 0.35;
      if (share > 0) frost[tileIndex(level, x, y)] = share * uneven;
    }
  }
}

function lightUp(level: Level, rooms: Room[]) {
  level.light.fill(LIGHT.dark);
  for (const room of rooms) {
    const middle = middleOf(room);
    if (room.theme === "lobby") shineOn(level, middle, LIGHT.lobby);
    /* Only one of the two lamps. */
    if (room.theme === "canteen") shineOn(level, { x: room.x + 3.5, y: middle.y }, LIGHT.canteen);
    if (room.theme === "servers") shineOn(level, middle, LIGHT.servers);
    if (room.theme === "copyRoom") shineOn(level, middle, LIGHT.copier);
  }
}

/* ---------- signs ---------- */

const SIGNS: Partial<Record<CanteenTheme, SignKind[]>> = {
  lobby: ["secondFloor"],
  canteen: ["canteen", "lunchBreak", "quiet"],
  kitchen: ["keepOut"],
  servers: ["dontTouch"],
  copyRoom: ["dontTouch"],
};

function putUpSigns(level: Level, old: OldBuilding, rooms: Room[], random: () => number) {
  for (const room of rooms) {
    const places = wallsOf(level, room);
    for (const kind of SIGNS[room.theme as CanteenTheme] ?? []) {
      const [place] = places.splice(Math.floor(random() * places.length), 1);
      if (place) addSign(level, old.signs, place, kind);
    }
  }
  /* The first thing anybody sees of the canteen is that it's closed: these hang in the corridors around it. */
  const canteen = rooms.find(({ theme }) => theme === "canteen")!;
  const outside = [
    { x: canteen.x - 2, y: canteen.y + 1 },
    { x: canteen.x + canteen.width + 1, y: canteen.y + canteen.height - 2 },
  ];
  for (const place of outside) if (!isSolid(level, place.x, place.y)) addSign(level, old.signs, place, "lunchBreak");
}

/* ---------- things ---------- */

const SITS_AWAY = 0.95;
const CHAIR_CHANCE = 0.42;

/* On both sides of the long tables. */
function chairsAround(level: Level, room: Room, random: () => number): Prop[] {
  const chairs: Prop[] = [];
  for (let y = room.y; y < room.y + room.height; y++) {
    for (let x = room.x; x < room.x + room.width; x++) {
      if (surfaceAt(level, x, y) !== "table") continue;
      for (const side of [-1, 1]) {
        if (random() > CHAIR_CHANCE) continue;
        const hasFallen = random() < 0.35;
        const place = { x: x + 0.5 + (random() - 0.5) * 0.3, y: y + 0.5 + side * SITS_AWAY };
        chairs.push({ kind: hasFallen ? "fallenChair" : "chair", ...place });
      }
    }
  }
  return chairs;
}

const CABLES_APART = 3.4;
const HANGS = 1.15;
const CABLE_CHANCE = 0.34;

/* Out of the ceiling, all over the maze. */
function hangCables(level: Level, props: Prop[], start: Point, random: () => number): Prop[] {
  const cables: Prop[] = [];
  for (let y = 1; y < level.height - 1; y++) {
    for (let x = 1; x < level.width - 1; x++) {
      const spot = { x: x + 0.5, y: y + 0.5 };
      const isOpen = !isSolid(level, x, y) && surfaceAt(level, x, y) === "ground";
      if (!isOpen || random() > CABLE_CHANCE || distanceBetween(spot, start) < 2) continue;
      if ([...props, ...cables].some((other) => distanceBetween(other, spot) < CABLES_APART)) continue;
      const wall = wallBeside(level, spot) ?? { x: 0, y: 0 };
      const above = level.ceilings[tileIndex(level, x, y)] - HANGS;
      cables.push({ kind: "hangingCables", x: spot.x + wall.x * 0.2, y: spot.y + wall.y * 0.2, above });
    }
  }
  return cables;
}
