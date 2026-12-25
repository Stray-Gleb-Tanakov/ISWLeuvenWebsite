/* The courtyard: six apartment blocks around a playground, the door to the basement on the other side, and
   streets around all of it. Between the houses there are gaps, and there is a kiosk across the street. */

import { buildBlock, buildHouse, createHouse, isLengthways, type HousePlan } from "./blocks";
import { createRandom, distanceBetween } from "./geometry";
import { tileIndex, type Level } from "./level";
import { buildBunker, createSnowTiles, flatten, lightUp } from "./snowLevel";
import { distanceToRoad, ROAD_WIDTH, STREETS } from "./streets";
import { KIOSK } from "./streetView";
import { createTerrain, type Terrain } from "./terrain";
import type { House, Point, Prop } from "./types";
import { FLATS, SNOW_FLOOR } from "./specialConfig";

const WIDTH = 112;
const HEIGHT = 78;
const ROAD_HEIGHT = 4;
const START: Point = { x: 31.5, y: 39.5 };
const BASEMENT: Point = { x: 81.5, y: 39.5 };
const PLAYGROUND: Point = { x: 56.5, y: 41.5 };

/* Two in the north, two in the south, and one at each short end. The long rows can be up to two tiles
   further along the yard. */
const HOUSES: HousePlan[] = [
  { number: 0, left: 30, top: 19, front: "south" },
  { number: 1, left: 59, top: 19, front: "south" },
  { number: 2, left: 31, top: 55, front: "north" },
  { number: 3, left: 60, top: 55, front: "north" },
  { number: 4, left: 19, top: 29, front: "east" },
  { number: 5, left: 89, top: 29, front: "west" },
];
const MOST_SHIFT = 2;

/* Empty blocks on the other side of the streets, so there is a city. */
const FAR_HOUSES = [
  { left: 16, top: 2, width: 22, depth: 4 },
  { left: 43, top: 1, width: 18, depth: 4 },
  { left: 66, top: 2, width: 26, depth: 4 },
  { left: 17, top: 72, width: 20, depth: 4 },
  { left: 62, top: 73, width: 30, depth: 4 },
  { left: 2, top: 17, width: 4, depth: 18 },
  { left: 1, top: 40, width: 4, depth: 20 },
  { left: 106, top: 18, width: 4, depth: 22 },
  { left: 107, top: 45, width: 4, depth: 16 },
];
const POLES: Point[] = [
  { x: 34.5, y: 31.5 },
  { x: 46.5, y: 29.5 },
  { x: 66.5, y: 30.5 },
  { x: 78.5, y: 32.5 },
  { x: 38.5, y: 48.5 },
  { x: 51.5, y: 50.5 },
  { x: 72.5, y: 48.5 },
];
/* Between two lamps along a street. */
const STREET_LAMP_DISTANCE = 18;
const BIRCHES = 15;
/* A full yard gets fewer birches. */
const MOST_ATTEMPTS = 600;
/* No birches on the first and last tiles, that's where the streets are. */
const BIRCH_MARGIN = 16;

export interface Courtyard {
  level: Level;
  houses: House[];
  start: Point;
  basement: Point;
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
  for (const place of [START, BASEMENT, PLAYGROUND, ...entrances]) flatten(terrain, place, 3);
  for (const pole of POLES) flatten(terrain, pole, 1);
  makeRoadsFlat(terrain);

  const level = createSnowTiles(terrain);
  paveRoads(level);
  for (const house of houses) buildHouse(level, house);
  const farRoof = ROAD_HEIGHT + FLATS.floors * FLATS.floorHeight;
  for (const block of FAR_HOUSES) buildBlock(level, block, farRoof, "farHouse");
  buildBlock(level, KIOSK, ROAD_HEIGHT + KIOSK.height, "kiosk");
  buildBunker(level, START, "east");
  buildBunker(level, BASEMENT, "west");

  const heater = { x: PLAYGROUND.x + 2.5, y: PLAYGROUND.y + 1.5 };
  const poles = [...POLES, ...streetLamps()];
  for (const warmPlace of [heater, kiosk]) {
    lightUp(level, warmPlace, SNOW_FLOOR.heaterLight, SNOW_FLOOR.heaterRange);
  }
  for (const pole of poles) lightUp(level, pole, SNOW_FLOOR.lampLight, SNOW_FLOOR.lampRange);
  for (const entrance of entrances) lightUp(level, entrance, SNOW_FLOOR.lampLight, 4);

  const places = [START, BASEMENT, PLAYGROUND, kiosk, ...entrances];
  const props: Prop[] = [
    { kind: "swing", ...PLAYGROUND },
    { kind: "heater", ...heater },
    ...poles.map((pole): Prop => ({ kind: "pole", ...pole })),
    ...placeBirches(level, places, random),
  ];
  return { level, houses, start: START, basement: BASEMENT, playground: PLAYGROUND, kiosk, props };
}

function placeHouse(plan: HousePlan, random: () => number): House {
  const shift = Math.floor(random() * (MOST_SHIFT * 2 + 1)) - MOST_SHIFT;
  return createHouse(isLengthways(plan.front) ? { ...plan, left: plan.left + shift } : plan);
}

/* ---------- the ground ---------- */

/* Low and round, with heaps where somebody has shovelled. */
function createYardGround(random: () => number): Terrain {
  const terrain = createTerrain(WIDTH, HEIGHT);
  const shift = random() * 50;
  for (let y = 0; y <= HEIGHT; y++) {
    for (let x = 0; x <= WIDTH; x++) {
      const hills =
        Math.sin((x + shift) * 0.17) * 0.5 +
        Math.sin((y - shift) * 0.21 + x * 0.05) * 0.5 +
        Math.max(0, Math.sin(x * 0.55 + shift) * Math.sin(y * 0.48 - shift) - 0.55) * 1.6;
      terrain.corners[y * (WIDTH + 1) + x] = ROAD_HEIGHT + 0.4 + hills + random() * 0.14;
    }
  }
  return terrain;
}

/* The snow goes down to the road over this many tiles. */
const VERGE = 4;
/* From the playground to the road somebody has shovelled a path, between the two houses in the south. That
   way the light of the kiosk can be seen from the yard. */
const PATH = { left: 53, right: 60, top: 45 };

function distanceToPath({ x, y }: Point): number {
  const beside = Math.max(0, PATH.left - x, x - PATH.right);
  return Math.hypot(beside, Math.max(0, PATH.top - y));
}

function makeRoadsFlat(terrain: Terrain) {
  for (let y = 0; y <= HEIGHT; y++) {
    for (let x = 0; x <= WIDTH; x++) {
      const isInSouth = y > HEIGHT / 2;
      const fromPath = isInSouth ? distanceToPath({ x, y }) : Infinity;
      const share = Math.min(1, distanceToRoad({ x, y }) / VERGE, 0.08 + fromPath / VERGE);
      const index = y * (WIDTH + 1) + x;
      terrain.corners[index] = ROAD_HEIGHT + (terrain.corners[index] - ROAD_HEIGHT) * share;
    }
  }
}

function paveRoads(level: Level) {
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const isRoad = distanceToRoad({ x: x + 0.5, y: y + 0.5 }) === 0;
      if (isRoad) level.surfaces[tileIndex(level, x, y)] = "road";
    }
  }
}

/* On the side of the courtyard, and never on another road. */
function streetLamps(): Point[] {
  return STREETS.flatMap(({ isHorizontal, start }) => {
    const length = isHorizontal ? WIDTH : HEIGHT;
    const width = isHorizontal ? HEIGHT : WIDTH;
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

function placeBirches(level: Level, places: Point[], random: () => number): Prop[] {
  const birches: Prop[] = [];
  for (let attempt = 0; attempt < MOST_ATTEMPTS && birches.length < BIRCHES; attempt++) {
    const x = BIRCH_MARGIN + Math.floor(random() * (WIDTH - BIRCH_MARGIN * 2)) + 0.5;
    const y = BIRCH_MARGIN + Math.floor(random() * (HEIGHT - BIRCH_MARGIN * 2)) + 0.5;
    const isInTheWay = [...places, ...birches].some((place) => distanceBetween(place, { x, y }) < 4.5);
    const isOnSnow = level.surfaces[tileIndex(level, x, y)] === "snow";
    if (!isInTheWay && isOnSnow) birches.push({ kind: "birch", x, y });
  }
  return birches;
}
