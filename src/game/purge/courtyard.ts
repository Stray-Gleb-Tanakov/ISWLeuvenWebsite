/* The courtyard: six apartment blocks around a playground, and streets around all of it. Between the houses
   there are gaps, and there is a kiosk across the street. The heating pipe comes in from the west. */

import { buildBlock, buildHouse, createHouse, isLengthways, type HousePlan } from "./blocks";
import { createRandom, distanceBetween } from "./geometry";
import { tileIndex, type Level, type Obstacle, type Platform } from "./level";
import { layPipe, type PipePoint } from "./pipes";
import { createSnowTiles, flatten, lightUp } from "./snowLevel";
import { distanceToRoad, ROAD_WIDTH, STREETS } from "./streets";
import { KIOSK } from "./streetView";
import { createTerrain, type Terrain } from "./terrain";
import type { House, Point, Prop } from "./types";
import { FLATS, SNOW_FLOOR } from "./specialConfig";

export const YARD_WIDTH = 124;
export const YARD_HEIGHT = 84;
const ROAD_HEIGHT = 4;
/* Where the pipe comes out of the storm, and where it crosses the street in the west. */
const PIPE_ROW = 38;
const START: Point = { x: 3.2, y: PIPE_ROW + 1.2 };
/* Around the corner of the first house, where the whole yard can be seen for the first time. */
const CORNER: Point = { x: 25.5, y: 28.5 };
/* The pipe lies on two heaps of snow, one on each side of the street. From one heap to the other it can be
   walked on. */
const HEAPS: Point[] = [
  { x: 8.3, y: PIPE_ROW },
  { x: 16.9, y: PIPE_ROW },
];
const HEAP = { top: ROAD_HEIGHT + 2.3, flat: 1.3, slope: 0.42 };
const PIPE_MIDDLE = HEAP.top - 0.24;
const CROSSING: Platform = {
  left: 8.6,
  right: 16.5,
  top: PIPE_ROW - 0.46,
  bottom: PIPE_ROW + 0.46,
  height: HEAP.top,
};
/* Where it comes down to the heap, it's too low to walk under. */
const TOO_LOW: Obstacle = { left: 6.4, right: 7.7, top: PIPE_ROW - 0.45, bottom: PIPE_ROW + 0.45 };
/* High above the snow. */
const OVERHEAD = HEAP.top + 1.1;
/* From the storm, over the street, and into the back of the house. */
const PIPE_IN: PipePoint[] = [
  { x: 0, y: PIPE_ROW, z: ROAD_HEIGHT + 2.1 },
  { x: 3, y: PIPE_ROW, z: ROAD_HEIGHT + 2.1 },
  { x: 6, y: PIPE_ROW, z: OVERHEAD, isFree: true },
  { x: 8, y: PIPE_ROW, z: PIPE_MIDDLE, isFree: true },
  { x: 19, y: PIPE_ROW, z: PIPE_MIDDLE, isFree: true },
];
/* It comes out again next to it, and goes around the corner to the front. */
const PIPE_OUT: PipePoint[] = [
  { x: 19, y: 35, z: OVERHEAD, isFree: true },
  { x: 18, y: 35, z: OVERHEAD },
  { x: 18, y: 31 },
  { x: 18, y: 27 },
  { x: 27, y: 27 },
  { x: 27, y: 38 },
  { x: 23, y: 38 },
];
const PLAYGROUND: Point = { x: 62.5, y: 44.5 };

/* Two in the north, two in the south, and one at each short end. The long rows can be up to two tiles
   further along the yard. */
const HOUSES: HousePlan[] = [
  { number: 0, left: 30, top: 19, front: "south" },
  { number: 1, left: 65, top: 19, front: "south" },
  { number: 2, left: 31, top: 61, front: "north" },
  { number: 3, left: 66, top: 61, front: "north" },
  { number: 4, left: 19, top: 29, front: "east" },
  { number: 5, left: 101, top: 29, front: "west" },
];
const MOST_SHIFT = 2;

/* Empty blocks on the other side of the streets, so there is a city. */
const FAR_HOUSES = [
  { left: 16, top: 2, width: 22, depth: 4 },
  { left: 43, top: 1, width: 18, depth: 4 },
  { left: 68, top: 2, width: 34, depth: 4 },
  { left: 17, top: 78, width: 26, depth: 4 },
  { left: 69, top: 79, width: 34, depth: 4 },
  { left: 2, top: 17, width: 4, depth: 18 },
  { left: 1, top: 40, width: 4, depth: 26 },
  { left: 118, top: 18, width: 4, depth: 24 },
  { left: 119, top: 47, width: 4, depth: 20 },
];
const POLES: Point[] = [
  { x: 35.5, y: 31.5 },
  { x: 49.5, y: 29.5 },
  { x: 72.5, y: 30.5 },
  { x: 88.5, y: 32.5 },
  { x: 38.5, y: 54.5 },
  { x: 55.5, y: 56.5 },
  { x: 80.5, y: 54.5 },
  { x: 93.5, y: 47.5 },
];
/* Between two lamps along a street. */
const STREET_LAMP_DISTANCE = 18;
const BIRCHES = 18;
/* A full yard gets fewer birches. */
const MOST_ATTEMPTS = 600;
/* No birches on the first and last tiles, that's where the streets are. */
const BIRCH_MARGIN = 16;

export interface Courtyard {
  level: Level;
  houses: House[];
  start: Point;
  /* The first place from where the whole yard can be seen. */
  corner: Point;
  playground: Point;
  /* In front of its window. */
  kiosk: Point;
  props: Prop[];
}

export function createCourtyard(seed: number): Courtyard {
  const random = createRandom(seed * 53 + 11);
  const houses = HOUSES.map((plan) => placeHouse(plan, random));
  const kiosk = { x: KIOSK.left + KIOSK.width / 2, y: KIOSK.top - 0.8 };
  const entrances = houses.flatMap((house) => house.entrances);
  const terrain = createYardGround(random);
  for (const place of [CORNER, PLAYGROUND, ...entrances]) flatten(terrain, place, 3);
  for (const pole of POLES) flatten(terrain, pole, 1);
  makeRoadsFlat(terrain);
  for (const heap of HEAPS) shovelHeap(terrain, heap);

  const level = createSnowTiles(terrain);
  paveRoads(level);
  for (const house of houses) buildHouse(level, house);
  const farRoof = ROAD_HEIGHT + FLATS.floors * FLATS.floorHeight;
  for (const block of FAR_HOUSES) buildBlock(level, block, farRoof, "farHouse");
  buildBlock(level, KIOSK, ROAD_HEIGHT + KIOSK.height, "kiosk");
  layPipe(level, PIPE_IN);
  layPipe(level, PIPE_OUT);
  level.platforms.push(CROSSING);
  level.obstacles.push(TOO_LOW);

  const heater = { x: PLAYGROUND.x + 2.5, y: PLAYGROUND.y + 1.5 };
  const poles = [...POLES, ...streetLamps()];
  for (const warmPlace of [heater, kiosk]) {
    lightUp(level, warmPlace, SNOW_FLOOR.heaterLight, SNOW_FLOOR.heaterRange);
  }
  for (const pole of poles) lightUp(level, pole, SNOW_FLOOR.lampLight, SNOW_FLOOR.lampRange);
  for (const entrance of entrances) lightUp(level, entrance, SNOW_FLOOR.lampLight, 4);

  const places = [START, CORNER, PLAYGROUND, kiosk, ...PIPE_IN, ...PIPE_OUT, ...entrances];
  const props: Prop[] = [
    { kind: "swing", ...PLAYGROUND },
    { kind: "heater", ...heater },
    ...poles.map((pole): Prop => ({ kind: "pole", ...pole })),
    ...placeBirches(level, places, poles, random),
  ];
  const points = { start: START, corner: CORNER, playground: PLAYGROUND, kiosk };
  return { level, houses, ...points, props };
}

function placeHouse(plan: HousePlan, random: () => number): House {
  const shift = Math.floor(random() * (MOST_SHIFT * 2 + 1)) - MOST_SHIFT;
  return createHouse(isLengthways(plan.front) ? { ...plan, left: plan.left + shift } : plan);
}

/* ---------- the ground ---------- */

/* Low and round, with heaps where somebody has shovelled. */
function createYardGround(random: () => number): Terrain {
  const terrain = createTerrain(YARD_WIDTH, YARD_HEIGHT);
  const shift = random() * 50;
  for (let y = 0; y <= YARD_HEIGHT; y++) {
    for (let x = 0; x <= YARD_WIDTH; x++) {
      const hills =
        Math.sin((x + shift) * 0.17) * 0.5 +
        Math.sin((y - shift) * 0.21 + x * 0.05) * 0.5 +
        Math.max(0, Math.sin(x * 0.55 + shift) * Math.sin(y * 0.48 - shift) - 0.55) * 1.6;
      terrain.corners[y * (YARD_WIDTH + 1) + x] = ROAD_HEIGHT + 0.4 + hills + random() * 0.14;
    }
  }
  return terrain;
}

/* The snow goes down to the road over this many tiles. */
const VERGE = 4;
/* From the playground to the road somebody has shovelled a path, between the two houses in the south. That
   way the light of the kiosk can be seen from the yard. */
const PATH = { left: 59, right: 66, top: 49 };

function distanceToPath({ x, y }: Point): number {
  const beside = Math.max(0, PATH.left - x, x - PATH.right);
  return Math.hypot(beside, Math.max(0, PATH.top - y));
}

function makeRoadsFlat(terrain: Terrain) {
  for (let y = 0; y <= YARD_HEIGHT; y++) {
    for (let x = 0; x <= YARD_WIDTH; x++) {
      const isInSouth = y > YARD_HEIGHT / 2;
      const fromPath = isInSouth ? distanceToPath({ x, y }) : Infinity;
      const share = Math.min(1, distanceToRoad({ x, y }) / VERGE, 0.08 + fromPath / VERGE);
      const index = y * (YARD_WIDTH + 1) + x;
      terrain.corners[index] = ROAD_HEIGHT + (terrain.corners[index] - ROAD_HEIGHT) * share;
    }
  }
}

/* Never on the road itself: the ploughs keep that clean. */
function shovelHeap(terrain: Terrain, heap: Point) {
  for (let y = 0; y <= YARD_HEIGHT; y++) {
    for (let x = 0; x <= YARD_WIDTH; x++) {
      if (distanceToRoad({ x, y }) === 0) continue;
      const beyondTop = Math.max(0, distanceBetween(heap, { x, y }) - HEAP.flat);
      const index = y * (YARD_WIDTH + 1) + x;
      terrain.corners[index] = Math.max(terrain.corners[index], HEAP.top - beyondTop * HEAP.slope);
    }
  }
}

function paveRoads(level: Level) {
  for (let y = 0; y < YARD_HEIGHT; y++) {
    for (let x = 0; x < YARD_WIDTH; x++) {
      const isRoad = distanceToRoad({ x: x + 0.5, y: y + 0.5 }) === 0;
      if (isRoad) level.surfaces[tileIndex(level, x, y)] = "road";
    }
  }
}

/* On the side of the courtyard, and never on another road. */
function streetLamps(): Point[] {
  return STREETS.flatMap(({ isHorizontal, start }) => {
    const length = isHorizontal ? YARD_WIDTH : YARD_HEIGHT;
    const width = isHorizontal ? YARD_HEIGHT : YARD_WIDTH;
    const isFirst = start < width / 2;
    const beside = isFirst ? start + ROAD_WIDTH + 0.8 : start - 0.8;
    const count = Math.floor(length / STREET_LAMP_DISTANCE);
    const lamps = Array.from({ length: count }, (_, index): Point => {
      const position = (index + 0.5) * STREET_LAMP_DISTANCE;
      return isHorizontal ? { x: position, y: beside } : { x: beside, y: position };
    });
    return lamps.filter((lamp) => distanceToRoad(lamp) > 0.5);
  });
}

function placeBirches(level: Level, places: Point[], poles: Point[], random: () => number): Prop[] {
  const birches: Prop[] = [];
  for (let attempt = 0; attempt < MOST_ATTEMPTS && birches.length < BIRCHES; attempt++) {
    const x = BIRCH_MARGIN + Math.floor(random() * (YARD_WIDTH - BIRCH_MARGIN * 2)) + 0.5;
    const y = BIRCH_MARGIN + Math.floor(random() * (YARD_HEIGHT - BIRCH_MARGIN * 2)) + 0.5;
    const isInTheWay = [...places, ...birches].some((place) => distanceBetween(place, { x, y }) < 4.5);
    const isInPole = poles.some((pole) => distanceBetween(pole, { x, y }) < 1.5);
    const isOnSnow = level.surfaces[tileIndex(level, x, y)] === "snow";
    if (!isInTheWay && !isInPole && isOnSnow) birches.push({ kind: "birch", x, y });
  }
  return birches;
}
