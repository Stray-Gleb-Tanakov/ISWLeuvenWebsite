/* The basement under a house. It runs under all three entrances, with stairs up to each of them, and on both
   sides there are cages of wooden slats where people keep their things. */

import { createLevel, setTile, tileIndex, type Level } from "./level";
import type { Point } from "./types";
import { HOUSE_SCALE, PANELKI } from "./specialConfig";

/* The part under one entrance. # is concrete, W wooden slats, and o the place at the foot of the stairs. */
const SECTION = [
  "###########",
  "#...####...",
  "#...####...",
  "#...#oo#...",
  "#W.W#oo#W.W",
  "...........",
  "...........",
  "#WW.WWWW.WW",
  "#....W.....",
  "#....W.....",
  "#....W.....",
  "###########",
];
const SECTION_WIDTH = SECTION[0].length;
const HEIGHT = SECTION.length;
const WIDTH = SECTION_WIDTH * PANELKI.entrances + 1;
const CORRIDOR = { top: 5, bottom: 6 };
/* Low enough to feel it, even without a helmet. */
const HEADROOM = 0.94 * HOUSE_SCALE;
const LAMP = { light: 0.55, range: 5.4, cageRange: 3.4 };
const DARK = 0.07;
const PIPE = { row: 5.2, below: 0.2, radius: 0.1, apart: 0.24 };

/* The wooden slats can be looked through, but not walked through. */
export const isSlats = (tile: string) => tile === "W";

/* The door at the foot of the stairs, in the wall behind them. */
const DOOR = { column: 5, row: 2 };
export const isStairDoorTile = (x: number, y: number) => y === DOOR.row && x % SECTION_WIDTH === DOOR.column;
export const entranceAt = (x: number) => Math.min(PANELKI.entrances - 1, Math.floor(x / SECTION_WIDTH));
export const footOfStairs = (entrance: number): Point => {
  return { x: entrance * SECTION_WIDTH + DOOR.column + 0.5, y: DOOR.row + 1.7 };
};
/* In front of the door, where people use it. */
export const stairDoor = (entrance: number): Point => {
  return { x: entrance * SECTION_WIDTH + DOOR.column + 0.5, y: DOOR.row + 1 };
};

/* The middles of the four cages of a section. The last one is the biggest. */
const CAGES: Point[] = [
  { x: 2.5, y: 2.3 },
  { x: 9.5, y: 2.3 },
  { x: 3, y: 9.6 },
  { x: 8.5, y: 9.7 },
];
export const cageMiddle = (entrance: number, cage: number): Point => {
  return { x: entrance * SECTION_WIDTH + CAGES[cage].x, y: CAGES[cage].y };
};
export const CAGES_PER_SECTION = CAGES.length;
export const BIGGEST_CAGE = 3;

/* One under every entrance. */
const CORRIDOR_LAMPS = Array.from({ length: PANELKI.entrances }, (_, entrance): Point => ({
  x: entrance * SECTION_WIDTH + DOOR.column + 1,
  y: CORRIDOR.bottom,
}));
/* And somebody always leaves the light on in the cage that's worth looking at. */
const CAGE_LAMP: Point = { x: cageMiddle(1, BIGGEST_CAGE).x, y: cageMiddle(1, BIGGEST_CAGE).y - 0.9 };
export const LAMPS = [...CORRIDOR_LAMPS, CAGE_LAMP];

/* As far away from this entrance as possible. */
export function farEnd(entrance: number): Point {
  const isEast = entrance < PANELKI.entrances / 2;
  return { x: isEast ? WIDTH - 2 : 1, y: CORRIDOR.top };
}

export function createBasement(random: () => number): Level {
  const level = createLevel(WIDTH, HEIGHT);
  level.floors.fill(0);
  level.ceilings.fill(HEADROOM);
  level.surfaces.fill("stairwell");
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH - 1; x++) {
      const tile = SECTION[y][x % SECTION_WIDTH];
      const isOutsideWall = x === 0;
      if (tile !== "#" && !isOutsideWall) setTile(level, x, y, tile === "W" ? "W" : ".");
    }
  }
  /* One of the lamps always needs a new bulb. */
  const broken = Math.floor(random() * PANELKI.entrances);
  CORRIDOR_LAMPS.forEach((lamp, index) => {
    if (index !== broken) lightUp(level, lamp, LAMP.range);
  });
  lightUp(level, CAGE_LAMP, LAMP.cageRange);
  for (let index = 0; index < level.light.length; index++) {
    level.light[index] = Math.max(DARK, level.light[index]);
  }
  addPipes(level);
  return level;
}

function lightUp(level: Level, lamp: Point, range: number) {
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const distance = Math.hypot(x + 0.5 - lamp.x, y + 0.5 - lamp.y);
      const index = tileIndex(level, x, y);
      level.light[index] = Math.max(level.light[index], LAMP.light * (1 - distance / range));
    }
  }
}

/* The same pipe as outside, on its way to all the radiators. Under the ceiling, and much too warm. */
function addPipes(level: Level) {
  const z = HEADROOM - PIPE.below;
  for (const offset of [0, PIPE.apart]) {
    const y = PIPE.row + offset;
    level.pipes.push({ from: { x: 1, y, z }, to: { x: WIDTH - 1, y, z }, radius: PIPE.radius });
  }
}
