/* The inside of an apartment block: nine floors, the stairs between them, and the kitchens that can be
   walked into.

   A level only has one floor per tile, so nothing can be on top of anything else. That's why the stairs
   run through the map like a snake: every floor lies south of the one below it. Nobody can tell, because
   from any place only one landing can be seen.

       kitchen   doors   landing    stairs    halfway, with a window
       x 3-6     x 7     x 8-10     x 11-13   x 14-15                                                    */

import { flatsOfStairwell, hasRoom } from "./flats";
import { createLevel, setTile, tileIndex, type Level, type Surface } from "./level";
import type { Flat, Point, Prop } from "./types";
import { PANELKI } from "./specialConfig";

const WIDTH = 17;
/* From one floor to the next, on the map and in height. */
const PITCH = 6;
const STEP = 0.2;
const STEPS_PER_FLIGHT = 4;
export const STOREY_HEIGHT = STEP * STEPS_PER_FLIGHT * 2;
const HEIGHT = PANELKI.storeys * PITCH + 1;
/* The player's eyes are at 0.62, so that is what 1.65 metres looks like in here. */
export const DOOR_HEIGHT = 0.9;
const HEADROOM = 1.35;
const ROOM_HEIGHT = 1.25;

export const DOOR_COLUMN = 7;
const LANDING = { left: 8, right: 10 };
const STAIRS = { left: 11, right: 13 };
const HALFWAY = { left: 14, right: 15 };
export const WINDOW_COLUMN = 16;
/* Three rows deep, with the door in one of them. */
const KITCHEN = { left: 3, right: DOOR_COLUMN - 1, depth: 3 };
/* The lift that nobody takes is between the two flights of stairs. */
export const BLOCK_LIFT_COLUMN = STAIRS.left;

/* Where the player comes in, and the front door behind them. */
export const HALL: Point = { x: 14.3, y: 2 };
export const FRONT_DOOR_INSIDE: Point = { x: 15.7, y: 2 };

/* The first row of a landing. It is five rows deep. */
export const landingRow = (storey: number) => 1 + storey * PITCH;
export const storeyOfRow = (row: number) => Math.floor((row - 1) / PITCH);
export const windowRow = (storey: number) => landingRow(storey) + 5;
export const blockLiftRow = (storey: number) => landingRow(storey) + 2;

/* Somebody who looks at the doors looks west, so the left one is in the south. */
export function doorTile({ storey, side }: Pick<Flat, "storey" | "side">): Point {
  return { x: DOOR_COLUMN, y: landingRow(storey) + (2 - side) * 2 };
}

/* In front of the door. */
export function doorFront(flat: Pick<Flat, "storey" | "side">): Point {
  return { x: LANDING.left, y: doorTile(flat).y + 0.5 };
}

const kitchenTop = ({ storey, side }: Pick<Flat, "storey" | "side">) => {
  return landingRow(storey) + 2 - side;
};

export function kitchenMiddle(flat: Pick<Flat, "storey" | "side">): Point {
  return { x: (KITCHEN.left + DOOR_COLUMN) / 2, y: kitchenTop(flat) + KITCHEN.depth / 2 };
}

export interface Stairwell {
  level: Level;
  props: Prop[];
}

interface TileArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface TileLook {
  floor: number;
  room: number;
  surface: Surface;
  light: number;
}

function openArea(level: Level, { left, right, top, bottom }: TileArea, look: TileLook) {
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      setTile(level, x, y, ".");
      const index = tileIndex(level, x, y);
      level.floors[index] = look.floor;
      level.ceilings[index] = look.floor + look.room;
      level.surfaces[index] = look.surface;
      level.light[index] = look.light;
    }
  }
}

export function createStairwell(
  flats: (Flat | null)[],
  stairwellIndex: number,
  random: () => number,
): Stairwell {
  const level = createLevel(WIDTH, HEIGHT);
  const props: Prop[] = [{ kind: "hallDoor", ...FRONT_DOOR_INSIDE }];
  const stairwell: Stairwell = { level, props };
  /* The light in the hall always works. */
  openArea(
    level,
    { left: STAIRS.left, right: HALFWAY.right, top: 1, bottom: 2 },
    { floor: 0, room: HEADROOM, surface: "stairwell", light: PANELKI.stairLight },
  );
  for (let storey = 0; storey < PANELKI.storeys; storey++) {
    const hasLight = storey === 0 || random() < PANELKI.lampsThatWork;
    addLanding(level, storey, hasLight);
    if (storey < PANELKI.storeys - 1) addStairs(stairwell, storey, hasLight, random);
  }
  for (const flat of flatsOfStairwell({ flats }, stairwellIndex)) {
    addDoor(level, flat);
    if (hasRoom(flat)) addKitchen(stairwell, flat);
    if (flat.neighbour === "child") {
      const { x, y } = doorFront(flat);
      props.push({ kind: "sled", x: x + 0.35, y: y + 0.75 });
    }
  }
  return stairwell;
}

function addLanding(level: Level, storey: number, hasLight: boolean) {
  const top = landingRow(storey);
  openArea(
    level,
    { ...LANDING, top, bottom: top + 4 },
    {
      floor: storey * STOREY_HEIGHT,
      room: HEADROOM,
      surface: "stairwell",
      light: hasLight ? PANELKI.stairLight : PANELKI.darkStairs,
    },
  );
}

const hasRadiator = (storey: number) => storey % PANELKI.radiatorEvery === 1;
const radiatorSpot = (storey: number): Point => {
  return { x: HALFWAY.right + 0.62, y: landingRow(storey) + 3.9 };
};

/* Where there could be a radiator, but there isn't. Null where there is a real one. */
export function falseRadiatorSpot(storey: number): Point | null {
  const hasWindow = storey < PANELKI.storeys - 1;
  return hasWindow && !hasRadiator(storey) ? radiatorSpot(storey) : null;
}

/* Up to the window, around the corner, and up again. */
function addStairs({ level, props }: Stairwell, storey: number, hasLight: boolean, random: () => number) {
  const top = landingRow(storey);
  const bottomFloor = storey * STOREY_HEIGHT;
  const light = hasLight ? PANELKI.stairLight * 0.7 : PANELKI.darkStairs;
  const look = { room: HEADROOM, surface: "stairwell" as Surface, light };
  const halfway = bottomFloor + STOREY_HEIGHT / 2;
  const nextLanding = landingRow(storey + 1);

  /* The last step is the landing itself. */
  for (let step = 1; step < STEPS_PER_FLIGHT; step++) {
    const up = STAIRS.left + step - 1;
    const upAgain = STAIRS.right - step + 1;
    const firstFlight = { left: up, right: up, top: top + 3, bottom: top + 4 };
    const secondFlight = { left: upAgain, right: upAgain, top: nextLanding, bottom: nextLanding + 1 };
    openArea(level, firstFlight, { ...look, floor: bottomFloor + step * STEP });
    openArea(level, secondFlight, { ...look, floor: halfway + step * STEP });
  }
  openArea(level, { ...HALFWAY, top: top + 3, bottom: nextLanding + 1 }, { ...look, floor: halfway });

  if (random() < PANELKI.brokenWindows) blowSnowIn(level, storey);
  if (hasRadiator(storey)) props.push({ kind: "radiator", ...radiatorSpot(storey) });
}

/* The window is broken: there is snow on the floor, and a bit of light from outside. */
function blowSnowIn(level: Level, storey: number) {
  const row = windowRow(storey);
  for (let y = row - 1; y <= row + 1; y++) {
    for (let x = HALFWAY.left; x <= HALFWAY.right; x++) {
      const isNearWindow = x === HALFWAY.right || y === row;
      const index = tileIndex(level, x, y);
      if (isNearWindow) level.surfaces[index] = "snow";
      level.light[index] = Math.max(level.light[index], 0.2);
    }
  }
}

export function isWindowBroken(level: Level, storey: number): boolean {
  return level.surfaces[tileIndex(level, HALFWAY.right, windowRow(storey))] === "snow";
}

/* ---------- doors and kitchens ---------- */

function addDoor(level: Level, flat: Flat) {
  const { x, y } = doorTile(flat);
  const index = tileIndex(level, x, y);
  const floor = flat.storey * STOREY_HEIGHT;
  setTile(level, x, y, "A");
  level.floors[index] = floor;
  level.ceilings[index] = floor + DOOR_HEIGHT + 0.03;
  level.surfaces[index] = "stairwell";
  level.light[index] = flat.isLit ? PANELKI.kitchenLight : PANELKI.darkStairs;
}

export function openDoorTile(level: Level, flat: Flat) {
  const { x, y } = doorTile(flat);
  setTile(level, x, y, ".");
}

function addKitchen({ level, props }: Stairwell, flat: Flat) {
  const top = kitchenTop(flat);
  const bottom = top + KITCHEN.depth;
  openArea(
    level,
    { left: KITCHEN.left, right: KITCHEN.right, top, bottom: bottom - 1 },
    {
      floor: flat.storey * STOREY_HEIGHT,
      room: ROOM_HEIGHT,
      surface: "linoleum",
      light: flat.isLit ? PANELKI.kitchenLight : PANELKI.darkStairs,
    },
  );
  const { y } = kitchenMiddle(flat);
  const table = { x: KITCHEN.left + 0.95, y };
  props.push(
    { kind: "stove", x: KITCHEN.left + 0.3, y: top + 0.35 },
    { kind: "kitchenTable", ...table },
    { kind: "chair", x: table.x - 0.1, y: y - 0.62 },
    { kind: "chair", x: table.x - 0.45, y: y + 0.6 },
  );
  if (flat.isLit) props.push({ kind: "radiator", x: KITCHEN.left + 0.2, y: bottom - 0.45 });
  if (flat.kind === "caretaker") props.push({ kind: "key", x: table.x + 0.05, y: y + 0.05 });
}

/* The apartment whose kitchen this point is in. */
export function kitchenAt(
  flats: (Flat | null)[],
  stairwellIndex: number,
  { x, y }: Point,
): Flat | null {
  if (x >= DOOR_COLUMN) return null;
  const storey = storeyOfRow(Math.floor(y));
  const flat = flatsOfStairwell({ flats }, stairwellIndex).find((candidate) => {
    return candidate.storey === storey && hasRoom(candidate);
  });
  return flat ?? null;
}
