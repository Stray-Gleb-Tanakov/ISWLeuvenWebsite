/* The inside of an apartment block: nine floors above each other, the stairs between them, and the kitchens
   that can be walked into. One tile is about a metre and a half in here.

   Every storey is a layer of twelve rows, see seam.ts:

       row 1-3         kitchen on the far right
       row 4                   its door
       row 5   door    landing   stairs from below   corner
       row 6           landing   the lift            corner, with the window
       row 7   door    landing   stairs to the next  corner
       row 8                   the door of the kitchen on the far left
       row 9-11        kitchen on the far left

   The two doors in the west wall lead to kitchens that would overlap, but there is never more than one kitchen per
   storey. The seam is between row 5 and 6 of the corner: row 5 still belongs to the storey below. */

import { flatsOfStairwell, hasRoom } from "./flats";
import { createLevel, isSolid, setTile, STAIR_RISE, tileIndex, type Level, type Surface } from "./level";
import type { Flat, Point, Prop } from "./types";
import { boxAround, STOVE } from "./wallFurniture";
import { HOUSE_SCALE, PANELKI } from "./specialConfig";

const PITCH = 12;
const WIDTH = 13;
const HEIGHT = PANELKI.storeys * PITCH + 1;
const LANDING = { left: 7, right: 8 };
const STAIRS = { left: 9, right: 10 };
const CORNER = 11;
export const WINDOW_COLUMN = 12;
const NORTH_ROW = 5;
const MIDDLE_ROW = 6;
const SOUTH_ROW = 7;

const FLIGHT_HEIGHT = STAIR_RISE * (STAIRS.right - STAIRS.left + 1);
export const STOREY_HEIGHT = FLIGHT_HEIGHT * 2;
/* As high as in the drawings in houseView.ts, where the player's eyes are at 0.62. */
export const DOOR_HEIGHT = 0.9;
const HEADROOM = 1.25 * HOUSE_SCALE;
const ROOM_HEIGHT = 1.2 * HOUSE_SCALE;
/* A kitchen is this many tiles wide and deep. */
const KITCHEN_SIZE = 3;

export const layerTop = (storey: number) => storey * PITCH;
export const storeyOfRow = (row: number) => Math.floor(row / PITCH);
/* From 0 to 11. */
export const rowInLayer = (row: number) => row - storeyOfRow(row) * PITCH;
export const layersBetween = (from: Point, to: Point) => {
  return storeyOfRow(Math.floor(to.y)) - storeyOfRow(Math.floor(from.y));
};
/* How far the same spot one storey up is, on the map. */
export const LAYER_DISTANCE = PITCH;

/* Where the player comes in, and the front door behind them. */
export const HALL: Point = { x: STAIRS.right + 0.1, y: NORTH_ROW + 0.5 };
export const FRONT_DOOR_INSIDE: Point = { x: STAIRS.right + 0.85, y: NORTH_ROW + 0.5 };
/* Where nobody is in the way: in front of the lift. */
export const HALL_CORNER: Point = { x: LANDING.right + 0.62, y: MIDDLE_ROW + 0.5 };

export const landingMiddle = (storey: number): Point => {
  return { x: LANDING.right, y: layerTop(storey) + MIDDLE_ROW + 0.5 };
};
export const isWindowTile = (x: number, y: number) => x === WINDOW_COLUMN && rowInLayer(y) === MIDDLE_ROW;
/* The lift that nobody takes is between the two flights of stairs. */
export const isLiftTile = (x: number, y: number) => x === STAIRS.left && rowInLayer(y) === MIDDLE_ROW;
export const liftFront = (storey: number): Point => {
  return { x: STAIRS.left, y: layerTop(storey) + MIDDLE_ROW + 0.5 };
};

/* ---------- doors ---------- */

type Door = Pick<Flat, "storey" | "side">;

/* From left to right, for somebody who comes up the stairs: where the tile is in its layer, and the way somebody
   walks who goes in. The two in the middle are next to each other in the west wall. */
const DOORS = [
  { x: LANDING.right, row: SOUTH_ROW + 1, into: { x: 0, y: 1 } },
  { x: LANDING.left - 1, row: SOUTH_ROW, into: { x: -1, y: 0 } },
  { x: LANDING.left - 1, row: NORTH_ROW, into: { x: -1, y: 0 } },
  { x: LANDING.right, row: NORTH_ROW - 1, into: { x: 0, y: -1 } },
];
const FAR_LEFT = 0;
const LEFT = 1;
const RIGHT = 2;
const FAR_RIGHT = 3;

export function doorTile({ storey, side }: Door): Point {
  const { x, row } = DOORS[side];
  return { x, y: layerTop(storey) + row };
}

export const intoFlat = ({ side }: Pick<Flat, "side">): Point => DOORS[side].into;

/* To the right, for somebody who goes in. */
export function rightOfDoor(door: Pick<Flat, "side">): Point {
  const { x, y } = intoFlat(door);
  return { x: -y, y: x };
}

/* The storey and the side of the door on this tile. Null if there can't be one. */
export function doorAtTile(tileX: number, tileY: number): Door | null {
  const row = rowInLayer(tileY);
  const side = DOORS.findIndex((door) => door.x === tileX && door.row === row);
  return side < 0 ? null : { storey: storeyOfRow(tileY), side };
}

/* A spot in the kitchen: this far in, and this far to the right of the door. */
export function placeInKitchen(door: Door, depth: number, beside: number): Point {
  const tile = doorTile(door);
  const into = intoFlat(door);
  const right = rightOfDoor(door);
  return {
    x: tile.x + 0.5 + into.x * (0.5 + depth) + right.x * beside,
    y: tile.y + 0.5 + into.y * (0.5 + depth) + right.y * beside,
  };
}

/* A steel door in the north wall of the hall, with stairs down behind it. */
const BASEMENT_COLUMN = STAIRS.left;
export const BASEMENT_DOOR: Point = { x: BASEMENT_COLUMN + 0.5, y: NORTH_ROW + 0.15 };
export const isBasementDoorTile = (x: number, y: number) => x === BASEMENT_COLUMN && y === NORTH_ROW - 1;

/* The wall with the front door in it. */
export function isFrontDoorTile(tileX: number, tileY: number): boolean {
  return tileX === STAIRS.right + 1 && tileY === NORTH_ROW;
}

/* Right in front of the door, on the landing. */
export function doorFront(door: Door): Point {
  return placeInKitchen(door, -1.02, 0);
}

export const kitchenMiddle = (door: Door): Point => placeInKitchen(door, KITCHEN_SIZE / 2, 0);

/* The door of the kitchen this tile is in, or null. */
export function kitchenSideAt(level: Level, tileX: number, tileY: number): number | null {
  const row = rowInLayer(tileY);
  if (row >= 1 && row < NORTH_ROW - 1) return FAR_RIGHT;
  if (row > SOUTH_ROW + 1) return FAR_LEFT;
  if (tileX >= LANDING.left - 1) return null;
  /* Both kitchens in the west have the middle row, but only the left one goes further south. */
  const isLeftBuilt = !isSolid(level, tileX, tileY - row + SOUTH_ROW + 1);
  return isLeftBuilt ? LEFT : RIGHT;
}

/* ---------- building ---------- */

export interface Stairwell {
  level: Level;
  props: Prop[];
}

interface TileLook {
  floor: number;
  room: number;
  surface: Surface;
  light: number;
}

function openTile(level: Level, x: number, y: number, look: TileLook) {
  setTile(level, x, y, ".");
  const index = tileIndex(level, x, y);
  level.floors[index] = look.floor;
  level.ceilings[index] = look.floor + look.room;
  level.surfaces[index] = look.surface;
  level.light[index] = look.light;
}

export function createStairwell(
  flats: Flat[],
  stairwellIndex: number,
  random: () => number,
): Stairwell {
  const level = createLevel(WIDTH, HEIGHT);
  level.seam = { column: CORNER, row: MIDDLE_ROW, pitch: PITCH };
  const props: Prop[] = [];
  const stairwell: Stairwell = { level, props };
  addHall(level);
  for (let storey = 0; storey < PANELKI.storeys; storey++) {
    const hasLight = storey === 0 || random() < PANELKI.lampsThatWork;
    addLanding(level, storey, hasLight);
    if (storey < PANELKI.storeys - 1) addStairs(stairwell, storey, hasLight, random);
  }
  for (const flat of flatsOfStairwell({ flats }, stairwellIndex)) {
    addDoor(level, flat);
    if (hasRoom(flat)) addKitchen(stairwell, flat);
    if (flat.neighbour === "child") props.push({ kind: "sled", ...placeInKitchen(flat, -1.2, 0.5) });
  }
  return stairwell;
}

/* Where the stairs from below would be, if there was anything below. The light always works. */
function addHall(level: Level) {
  const look = { floor: 0, room: HEADROOM, surface: "stairwell" as Surface, light: PANELKI.stairLight };
  for (let x = STAIRS.left; x <= STAIRS.right; x++) openTile(level, x, NORTH_ROW, look);
}

function addLanding(level: Level, storey: number, hasLight: boolean) {
  const light = hasLight ? PANELKI.stairLight : PANELKI.darkStairs;
  const floor = storey * STOREY_HEIGHT;
  for (let row = NORTH_ROW; row <= SOUTH_ROW; row++) {
    for (let x = LANDING.left; x <= LANDING.right; x++) {
      openTile(level, x, layerTop(storey) + row, { floor, room: HEADROOM, surface: "stairwell", light });
    }
  }
}

/* East up to the corner with the window, and then west to the next landing. */
function addStairs({ level, props }: Stairwell, storey: number, hasLight: boolean, random: () => number) {
  const top = layerTop(storey);
  const nextTop = layerTop(storey + 1);
  const bottom = storey * STOREY_HEIGHT;
  const halfway = bottom + FLIGHT_HEIGHT;
  const isBroken = random() < PANELKI.brokenWindows;
  const lampLight = hasLight ? PANELKI.stairLight * 0.75 : PANELKI.darkStairs;
  const light = isBroken ? Math.max(lampLight, PANELKI.brokenWindowLight) : lampLight;
  const look = { room: HEADROOM, light };

  for (let x = STAIRS.left; x <= STAIRS.right; x++) {
    const climbed = (x - STAIRS.left) * STAIR_RISE;
    openTile(level, x, top + SOUTH_ROW, { ...look, floor: bottom + climbed, surface: "stairEast" });
    const climbedAgain = (STAIRS.right - x) * STAIR_RISE;
    openTile(level, x, nextTop + NORTH_ROW, { ...look, floor: halfway + climbedAgain, surface: "stairWest" });
  }
  const surface: Surface = isBroken ? "snow" : "stairwell";
  for (const row of [top + MIDDLE_ROW, top + SOUTH_ROW, nextTop + NORTH_ROW]) {
    openTile(level, CORNER, row, { ...look, floor: halfway, surface });
  }
  if (hasRadiator(storey)) props.push({ kind: "radiator", ...radiatorSpot(storey) });
}

const hasRadiator = (storey: number) => storey % PANELKI.radiatorEvery === 1;
/* Under the window. */
const radiatorSpot = (storey: number): Point => {
  return { x: CORNER + 0.62, y: layerTop(storey) + MIDDLE_ROW + 0.5 };
};

/* Where there could be a radiator, but there isn't. Null where there is a real one. */
export function falseRadiatorSpot(storey: number): Point | null {
  const hasWindow = storey < PANELKI.storeys - 1;
  return hasWindow && !hasRadiator(storey) ? radiatorSpot(storey) : null;
}

/* There is snow on the floor in front of it. */
export function isWindowBroken(level: Level, storey: number): boolean {
  return level.surfaces[tileIndex(level, CORNER, layerTop(storey) + MIDDLE_ROW)] === "snow";
}

function addDoor(level: Level, flat: Flat) {
  const { x, y } = doorTile(flat);
  openTile(level, x, y, {
    floor: flat.storey * STOREY_HEIGHT,
    room: DOOR_HEIGHT * HOUSE_SCALE + 0.05,
    surface: "linoleum",
    light: flat.isLit ? PANELKI.kitchenLight : PANELKI.darkStairs,
  });
  setTile(level, x, y, "A");
}

export function openDoorTile(level: Level, flat: Flat) {
  const { x, y } = doorTile(flat);
  setTile(level, x, y, ".");
}

function addKitchen({ level, props }: Stairwell, flat: Flat) {
  const look: TileLook = {
    floor: flat.storey * STOREY_HEIGHT,
    room: ROOM_HEIGHT,
    surface: "linoleum",
    light: flat.isLit ? PANELKI.kitchenLight : PANELKI.darkStairs,
  };
  for (let depth = 0; depth < KITCHEN_SIZE; depth++) {
    for (const beside of [-1, 0, 1]) {
      const { x, y } = placeInKitchen(flat, depth + 0.5, beside);
      openTile(level, Math.floor(x), Math.floor(y), look);
    }
  }
  const stove = placeInKitchen(flat, 2.72, 1.12);
  const table = placeInKitchen(flat, 2.25, -0.2);
  props.push(
    { kind: "stove", ...stove },
    { kind: "kitchenTable", ...table },
    { kind: "chair", ...placeInKitchen(flat, 1.5, -0.6) },
    { kind: "chair", ...placeInKitchen(flat, 2.6, -0.95) },
  );
  level.obstacles.push(boxAround(stove, STOVE.width, STOVE.width), boxAround(table, 0.62, 0.62));
  if (flat.isLit) props.push({ kind: "radiator", ...placeInKitchen(flat, 1.5, 1.4) });
  if (flat.kind === "caretaker") props.push({ kind: "key", ...placeInKitchen(flat, 2.19, -0.15) });
}

/* The apartment whose kitchen this point is in. */
export function kitchenAt(level: Level, flats: Flat[], stairwellIndex: number, { x, y }: Point): Flat | null {
  const side = kitchenSideAt(level, Math.floor(x), Math.floor(y));
  if (side === null) return null;
  const storey = storeyOfRow(Math.floor(y));
  const flat = flatsOfStairwell({ flats }, stairwellIndex).find((candidate) => {
    return candidate.storey === storey && candidate.side === side && hasRoom(candidate);
  });
  return flat ?? null;
}
