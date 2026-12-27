/* What goes by outside line 2: the same snow that the player has just walked through, seen from the height of a
   house. The bus walks in a big circle past everything there is, for as long as it takes. */

import { bobOf, INSIDE } from "./busRide";
import type { Camera } from "./camera";
import { createGame } from "./game";
import { heightOfBus } from "./modelsStreet";
import { parkingPlace, findBusStop } from "./busStop";
import { enterSpecialFloor } from "./specialFloors";
import { terrainHeight } from "./terrain";
import type { BusRide, Game, Point, SnowPlace } from "./types";

/* ---------- the place ---------- */

let world: { seed: number; game: Game; road: Road } | null = null;

/* It takes a moment to build, so it's only built once. */
function worldOf({ seed, levelSeed }: Game) {
  if (world?.seed === levelSeed) return world;
  const game = createGame(seed, 1);
  game.levelSeed = levelSeed;
  enterSpecialFloor(game, "snow");
  Object.assign(game, { robots: [], items: [], events: [] });
  world = { seed: levelSeed, game, road: layRoad(game) };
  return world;
}

/* The outside at this moment. Seen from far above, so the snowman has time to wave. */
export function outsideOfBus(game: Game, camera: Camera): Game {
  const { game: outside } = worldOf(game);
  const ride = game.busRide!;
  const { x, y, angle } = placeOnRoad(game, ride);
  const player = { ...outside.player, x: camera.x, y: camera.y, z: camera.z, torchOn: false };
  const stop = { phase: "waiting" as const, time: 0, kneels: 1 - ride.height, wasSeen: true };
  const bus = { ...outside.snow!.bus, x, y, angle, isHere: true, isAroundPlayer: true, walked: ride.walked, stop };
  return { ...outside, time: game.time, player, snow: { ...outside.snow!, bus, storm: ride.storm } };
}

/* ---------- the road ---------- */

interface Road {
  points: Point[];
  /* How far it is from the start to each of them, and all the way around. */
  distances: number[];
  length: number;
}

const POINTS_BETWEEN = 24;

function layRoad(game: Game): Road {
  const placeOf = (id: SnowPlace["id"]) => game.snow!.places.find((place) => place.id === id)!;
  const start = parkingPlace(findBusStop(game)!);
  const [crash, lake, racks, generator] = (["crash", "lake", "racks", "generator"] as const).map(placeOf);
  /* It starts to the west, because that's where it looked at the stop. */
  const corners: Point[] = [
    start,
    { x: start.x - 13, y: start.y },
    { x: crash.x - 2, y: crash.y + 1 },
    { x: racks.x - 14, y: racks.y },
    { x: racks.x + 10, y: racks.y + 2 },
    { x: 80, y: 48 },
    { x: generator.x + 4, y: generator.y - 4 },
    { x: lake.x + 2, y: lake.y + 1 },
    { x: start.x + 24, y: start.y - 5 },
    { x: start.x + 11, y: start.y },
  ].map(({ x, y }) => ({ x: Math.max(9, Math.min(87, x)), y: Math.max(9, Math.min(87, y)) }));
  const count = corners.length;
  const points = corners.flatMap((_, index) => {
    const around = [-1, 0, 1, 2].map((offset) => corners[(index + offset + count) % count]);
    return Array.from({ length: POINTS_BETWEEN }, (_, step) => bend(around, step / POINTS_BETWEEN));
  });
  const distances = [0];
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    distances.push(distances[index] + Math.hypot(next.x - point.x, next.y - point.y));
  });
  return { points, distances, length: distances[points.length] };
}

/* A curve from the second of four points to the third. */
function bend([before, from, to, after]: Point[], share: number): Point {
  const mix = (a: number, b: number, c: number, d: number) => {
    const cube = share * share * share;
    const straight = 2 * b + (c - a) * share;
    const curved = (2 * a - 5 * b + 4 * c - d) * share * share + (3 * b - a - 3 * c + d) * cube;
    return 0.5 * (straight + curved);
  };
  return { x: mix(before.x, from.x, to.x, after.x), y: mix(before.y, from.y, to.y, after.y) };
}

function pointAt({ points, distances, length }: Road, walked: number): Point {
  const wanted = ((walked % length) + length) % length;
  const index = distances.findIndex((distance) => distance > wanted) - 1;
  const [from, to] = [points[index], points[(index + 1) % points.length]];
  const share = (wanted - distances[index]) / (distances[index + 1] - distances[index]);
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}

/* The bus is eight tiles long, so it doesn't feel every corner. */
function placeOnRoad(game: Game, { walked }: BusRide): Point & { angle: number } {
  const { road } = worldOf(game);
  const [behind, ahead] = [pointAt(road, walked - 3), pointAt(road, walked + 3)];
  const { x, y } = walked === 0 ? road.points[0] : { x: (behind.x + ahead.x) / 2, y: (behind.y + ahead.y) / 2 };
  return { x, y, angle: walked === 0 ? Math.PI : Math.atan2(ahead.y - behind.y, ahead.x - behind.x) };
}

/* ---------- the eyes ---------- */

/* The same view, but out there. */
export function cameraOutsideBus(game: Game, camera: Camera): Camera {
  const { game: outside } = worldOf(game);
  const ride = game.busRide!;
  const { x, y, angle } = placeOnRoad(game, ride);
  const terrain = outside.level.terrain!;
  const heightAt = (along: number) => {
    return terrainHeight(terrain, x + Math.cos(angle) * along, y + Math.sin(angle) * along);
  };
  const under = [-3, 0, 3].map(heightAt);
  const ground = under.reduce((sum, height) => sum + height, 0) / under.length;
  /* The front of the bus is in the north. */
  const turn = angle + Math.PI / 2;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const turned = (sideways: number, down: number): Point => {
    return { x: sideways * cos - down * sin, y: sideways * sin + down * cos };
  };
  const offset = turned(camera.x - INSIDE.middle.x, camera.y - INSIDE.middle.y);
  const direction = turned(camera.directionX, camera.directionY);
  const right = turned(camera.rightX, camera.rightY);
  return {
    ...camera,
    x: x + offset.x,
    y: y + offset.y,
    z: ground + heightOfBus(1 - ride.height) + bobOf(ride) * ride.height + camera.z,
    directionX: direction.x,
    directionY: direction.y,
    rightX: right.x,
    rightY: right.y,
  };
}
