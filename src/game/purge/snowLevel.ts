/* The snow outside. Hills instead of rooms, a few places to find, and one door back in. The door has no
   power: a line of dead lamps leads from it to a generator on the other side of the map. */

import { createBus } from "./bus";
import { BUS_STOP } from "./specialConfig";
import { countStepsTo, createRandom, distanceBetween, stepsAt } from "./geometry";
import { buildBoilerHouse } from "./boilerHouse";
import { createLevel, setTile, tileIndex, type Level } from "./level";
import { layPipe } from "./pipes";
import { createRobot, dropItem } from "./spawn";
import { createTerrain, terrainHeight, type Terrain } from "./terrain";
import type { Game, ItemKind, Point, Prop, RobotKind, Snow, SnowPlace } from "./types";
import { SNOW_FLOOR } from "./specialConfig";

const SIZE = 96;
const EDGE = 6;
const MAX_ATTEMPTS = 40;
const LAKE_RADIUS = 7;
const LAMP_DISTANCE = 7;

export interface SnowPlan {
  level: Level;
  start: Point;
  exit: Point;
  mast: Point;
  generator: Point;
  busStop: Point;
  lake: Point;
  racks: Point;
  heaters: Point[];
  /* Along the pipe, from the boiler to where it goes into the storm. */
  lamps: Point[];
}

export function setUpSnow(game: Game) {
  const plan = createSnowLevel(game.levelSeed);
  const { level, start, exit, mast, generator, busStop, heaters, lamps } = plan;
  game.level = level;
  game.exit = { x: Math.floor(exit.x), y: Math.floor(exit.y) };
  Object.assign(game.player, start, { angle: 0 });
  game.props = [
    ...heaters.map((point): Prop => ({ kind: "heater", ...point })),
    ...lamps.map((point): Prop => ({ kind: "pole", ...point })),
    { kind: "mast", ...mast },
    { kind: "generator", ...generator },
    { kind: "busStop", ...busStop, angle: Math.PI / 2 },
    ...bridgeRemains(start),
  ];
  game.snow = createSnow(game, findPlaces(plan), lamps);
  placeSupplies(game, plan);
  placeRobots(game, plan);
}

export function createSnow(game: Game, places: SnowPlace[], lamps: Point[]): Snow {
  const { x, y } = game.player;
  return {
    cold: 0,
    bitesAt: 0,
    killsBefore: game.kills,
    wind: { angle: Math.PI, strength: 0, driftX: 0, driftY: 0 },
    shelter: 0,
    places,
    pulls: 0,
    pulledAt: -Infinity,
    poweredAt: null,
    lamps,
    lampsLit: 0,
    iceCrack: 0,
    shore: { x, y },
    snowman: { x: 0, y: 0, isPlaced: false, isNoticed: false, timesNoticed: 0, movesAt: game.time + 14 },
    bus: createBus(game.time),
  };
}

function findPlaces({ start, exit, generator, busStop, lake, racks }: SnowPlan): SnowPlace[] {
  const place = (id: SnowPlace["id"], { x, y }: Point, radius: number): SnowPlace => {
    return { id, x, y, radius, isFound: false };
  };
  return [
    place("crash", start, 3),
    place("busStop", busStop, 4),
    place("lake", lake, LAKE_RADIUS),
    place("racks", racks, 6),
    place("generator", generator, 3.5),
    /* Found next to any part of the pipe. See snowPlaces.ts. */
    place("pipe", exit, 3),
  ];
}

export function createSnowLevel(seed: number): SnowPlan {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const plan = tryCreateLevel(createRandom(seed * 31 + attempt * 7717 + 5));
    if (isEverythingReachable(plan)) return plan;
  }
  throw new Error("no way through the snow");
}

function isEverythingReachable(plan: SnowPlan): boolean {
  const { level, start, exit, generator, busStop, lake, racks, heaters } = plan;
  const steps = countStepsTo(level, start);
  const intoTheStorm = { x: SIZE - 5.5, y: exit.y + 1 };
  const goals = [exit, intoTheStorm, generator, busStop, lake, racks, ...heaters];
  return goals.every((goal) => stepsAt(level, steps, goal) >= 0);
}

function tryCreateLevel(random: () => number): SnowPlan {
  const around = (x: number, y: number, spread: number): Point => ({
    x: Math.floor(x + (random() - 0.5) * spread) + 0.5,
    y: Math.floor(y + (random() - 0.5) * spread) + 0.5,
  });
  /* The boiler is south and the pipe goes north, or the other way around. */
  const isPipeNorth = random() < 0.5;
  const northOrSouth = (north: number, south: number) => (isPipeNorth ? north : south);
  const start = around(14, 48, 14);
  const exit = around(80, northOrSouth(23, 73), 6);
  const mast = around(60, northOrSouth(76, 20), 8);
  const generator = { x: mast.x + 2, y: mast.y + 1 };
  const busStop = around(34, northOrSouth(65, 31), 6);
  const lake = around(47, 48, 5);
  const racks = around(53, northOrSouth(24, 72), 6);
  const lamps = lineOfLamps(generator, exit, random);
  const heaters = [
    { x: start.x + 3, y: start.y - 1 },
    { x: busStop.x + 2, y: busStop.y - 1 },
    { x: racks.x, y: racks.y + 1 },
    { x: mast.x - 2, y: mast.y + 1 },
    around((generator.x + exit.x) / 2 + 3, (generator.y + exit.y) / 2, 3),
  ];

  const terrain = createHills(random);
  for (const place of [start, busStop, mast, generator, exit]) flatten(terrain, place, 3);
  /* Something as big as a bus has to be able to kneel there. */
  flatten(terrain, { x: busStop.x, y: busStop.y + BUS_STOP.inFront }, 5);
  flatten(terrain, lake, LAKE_RADIUS + 1);
  flatten(terrain, racks, 4);
  for (const point of [...heaters, ...lamps]) flatten(terrain, point, 1);
  for (let x = exit.x; x < SIZE - 2; x += 3) flatten(terrain, { x, y: exit.y }, 2);

  const level = createSnowTiles(terrain);
  const plan = { level, start, exit, mast, generator, busStop, lake, racks, heaters, lamps };
  freezeLake(level, lake, random);
  placeRacks(plan, random);
  const pipeStart = buildBoilerHouse(level, generator, isPipeNorth);
  layPipe(level, [pipeStart, ...besideLamps(lamps), cornerOf(exit), { x: SIZE, y: Math.floor(exit.y) }]);
  for (const heater of heaters) lightUp(level, heater, SNOW_FLOOR.heaterLight, SNOW_FLOOR.heaterRange);
  return plan;
}

/* Not perfectly straight. */
function lineOfLamps(from: Point, to: Point, random: () => number): Point[] {
  const distance = distanceBetween(from, to);
  const count = Math.round(distance / LAMP_DISTANCE);
  const sideX = -(to.y - from.y) / distance;
  const sideY = (to.x - from.x) / distance;
  return Array.from({ length: count }, (_, index) => {
    const share = (index + 0.6) / count;
    const beside = (random() - 0.5) * 3;
    return {
      x: Math.floor(from.x + (to.x - from.x) * share + sideX * beside) + 0.5,
      y: Math.floor(from.y + (to.y - from.y) * share + sideY * beside) + 0.5,
    };
  });
}

const cornerOf = ({ x, y }: Point): Point => ({ x: Math.floor(x), y: Math.floor(y) });

/* The lamps stand along the pipe, not in it. Every second one is enough for its bends. */
function besideLamps(lamps: Point[]): Point[] {
  return lamps.filter((_, index) => index % 2 === 1).map(({ x, y }) => cornerOf({ x: x - 1, y }));
}

/* ---------- hills ---------- */

/* Smooth random heights: random values on a coarse grid, blended in between. */
function createNoise(random: () => number, cellSize: number): (x: number, y: number) => number {
  const cells = Math.ceil(SIZE / cellSize) + 2;
  const values = Array.from({ length: cells * cells }, () => random());
  const smooth = (share: number) => share * share * (3 - 2 * share);
  return (x, y) => {
    const cellX = Math.floor(x / cellSize);
    const cellY = Math.floor(y / cellSize);
    const shareX = smooth(x / cellSize - cellX);
    const shareY = smooth(y / cellSize - cellY);
    const valueAt = (offsetX: number, offsetY: number) =>
      values[(cellY + offsetY) * cells + cellX + offsetX];
    const top = valueAt(0, 0) + (valueAt(1, 0) - valueAt(0, 0)) * shareX;
    const bottom = valueAt(0, 1) + (valueAt(1, 1) - valueAt(0, 1)) * shareX;
    return top + (bottom - top) * shareY;
  };
}

function createHills(random: () => number): Terrain {
  const terrain = createTerrain(SIZE, SIZE);
  const hills = createNoise(random, 11);
  const heaps = createNoise(random, 4);
  const drifts = createNoise(random, 2);
  for (let y = 0; y <= SIZE; y++) {
    for (let x = 0; x <= SIZE; x++) {
      /* Too steep to climb at the edge of the world. */
      const fromEdge = Math.min(x, y, SIZE - x, SIZE - y);
      const mountain = Math.max(0, EDGE - fromEdge) ** 1.4 * 1.3;
      const ground = hills(x, y) * 5 + heaps(x, y) * 1.9 + drifts(x, y) * 0.4;
      terrain.corners[y * (SIZE + 1) + x] = ground + mountain;
    }
  }
  return terrain;
}

export function flatten(terrain: Terrain, place: Point, radius: number) {
  const height = terrainHeight(terrain, place.x, place.y);
  const reach = radius + 3;
  for (let y = 0; y <= terrain.height; y++) {
    for (let x = 0; x <= terrain.width; x++) {
      const distance = distanceBetween(place, { x, y });
      if (distance > reach) continue;
      const share = Math.min(1, (reach - distance) / 3);
      const index = y * (terrain.width + 1) + x;
      terrain.corners[index] += (height - terrain.corners[index]) * share;
    }
  }
}

/* The tiles carry the average height, for finding routes. */
export function createSnowTiles(terrain: Terrain): Level {
  const { width, height } = terrain;
  const level = createLevel(width, height);
  level.terrain = terrain;
  level.ceilings.fill(SNOW_FLOOR.sky);
  level.light.fill(SNOW_FLOOR.moonlight);
  level.surfaces.fill("snow");
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      setTile(level, x, y, ".");
      level.floors[tileIndex(level, x, y)] = terrainHeight(terrain, x + 0.5, y + 0.5);
    }
  }
  return level;
}

function freezeLake(level: Level, lake: Point, random: () => number) {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const distance = distanceBetween(lake, { x: x + 0.5, y: y + 0.5 });
      if (distance > LAKE_RADIUS - random() * 1.2) continue;
      level.surfaces[tileIndex(level, x, y)] = "ice";
    }
  }
}

/* ---------- what sticks out of the snow ---------- */

/* On a wall tile, floors holds the height of its top. */
function placeBlock(level: Level, x: number, y: number, height: number) {
  const index = tileIndex(level, x, y);
  const ground = level.floors[index];
  setTile(level, x, y, "#");
  level.floors[index] = ground + height;
}

/* Server racks that somebody left outside: a field of them in one place, and a few strays. */
const FIELD_ROWS = [-3, 0, 3];
const FIELD_COLUMNS = [-4, -2, 2, 4];
const STRAY_RACKS = 38;

function placeRacks(plan: SnowPlan, random: () => number) {
  const { level, start, exit, generator, busStop, lake, racks, heaters, lamps } = plan;
  for (const offsetY of FIELD_ROWS) {
    for (const offsetX of FIELD_COLUMNS) {
      if (random() < 0.25) continue;
      const x = Math.floor(racks.x) + offsetX;
      placeBlock(level, x, Math.floor(racks.y) + offsetY, 1.2 + random() * 0.8);
    }
  }
  const important = [start, exit, generator, busStop, ...heaters, ...lamps];
  for (let count = 0; count < STRAY_RACKS; count++) {
    const x = EDGE + Math.floor(random() * (SIZE - EDGE * 2));
    const y = EDGE + Math.floor(random() * (SIZE - EDGE * 2));
    const isInTheWay = important.some((place) => distanceBetween(place, { x, y }) < 5);
    const isElsewhere = distanceBetween(lake, { x, y }) < 11 || distanceBetween(racks, { x, y }) < 9;
    if (isInTheWay || isElsewhere) continue;
    const height = 0.9 + random() * 1.8;
    placeBlock(level, x, y, height);
    if (random() < 0.4) placeBlock(level, x + 1, y, height * 0.8);
  }
}

export function lightUp(level: Level, place: Point, brightness: number, range: number) {
  const left = Math.max(0, Math.floor(place.x - range));
  const top = Math.max(0, Math.floor(place.y - range));
  for (let y = top; y <= Math.min(level.height - 1, place.y + range); y++) {
    for (let x = left; x <= Math.min(level.width - 1, place.x + range); x++) {
      const distance = distanceBetween(place, { x: x + 0.5, y: y + 0.5 });
      const glow = brightness * Math.max(0, 1 - distance / range);
      const index = tileIndex(level, x, y);
      level.light[index] = Math.max(level.light[index], SNOW_FLOOR.moonlight + glow);
    }
  }
}

/* What fell down together with the player. */
function bridgeRemains({ x, y }: Point): Prop[] {
  return [
    { kind: "chair", x: x + 1.6, y: y + 1.7 },
    { kind: "chair", x: x - 1.3, y: y + 2.2 },
    { kind: "laptop", x: x + 2.4, y: y + 0.6 },
    { kind: "chair", x: x - 2.1, y: y - 1.4 },
  ];
}

/* ---------- robots and supplies ---------- */

function placeSupplies(game: Game, { start, busStop, lake, racks, mast }: SnowPlan) {
  const drop = (kind: ItemKind, { x, y }: Point, offsetX: number, offsetY: number) => {
    dropItem(game, kind, { x: x + offsetX, y: y + offsetY });
  };
  drop("heal", start, -1, -1);
  drop("battery", start, 0.5, 2.5);
  drop("heal", busStop, 1, 1.2);
  drop("heal", busStop, -1, 1.4);
  drop("staples", busStop, 0, 1.6);
  /* Worth walking onto the ice for. */
  drop("plate", lake, 0, 0);
  drop("pings", lake, 0.8, 0.5);
  drop("pings", lake, -0.7, 0.6);
  drop("toner", racks, 1, 0);
  drop("toner", racks, -1, 0.4);
  drop("heal", racks, 0, -1);
  drop("heal", mast, -1, -1.2);
  drop("staples", mast, 0, 2);
}

function findSpot(game: Game, isSuitable: (spot: Point) => boolean): Point | null {
  const { level, random } = game;
  for (let attempt = 0; attempt < 60; attempt++) {
    const x = EDGE + Math.floor(random() * (SIZE - EDGE * 2));
    const y = EDGE + Math.floor(random() * (SIZE - EDGE * 2));
    const spot = { x: x + 0.5, y: y + 0.5 };
    if (level.tiles[y][x] === "." && isSuitable(spot)) return spot;
  }
  return null;
}

/* There aren't many. Most of the time there is only the wind. */
function placeRobots(game: Game, { start, racks }: SnowPlan) {
  /* One of these racks isn't a rack. */
  game.robots.push(createRobot(game, "walker", { x: racks.x + 1, y: racks.y - 2 }, "asleep"));
  game.robots.push(createRobot(game, "walker", { x: racks.x - 3, y: racks.y + 2 }, "asleep"));
  const counts = Object.entries(SNOW_FLOOR.robots) as [RobotKind, number][];
  for (const [kind, count] of counts) {
    for (let index = 0; index < count; index++) {
      const spot = findSpot(game, (candidate) => {
        const isApart = game.robots.every((robot) => distanceBetween(robot, candidate) > 9);
        return isApart && distanceBetween(candidate, start) > 16;
      });
      if (spot) game.robots.push(createRobot(game, kind, spot));
    }
  }
}
