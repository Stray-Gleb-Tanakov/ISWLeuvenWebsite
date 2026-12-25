/* A level: a grid of tiles that each have their own floor and ceiling height. */

import type { Seam } from "./seam";
import { terrainHeight, type Terrain } from "./terrain";
import type { Point, Point3 } from "./types";

/* What a tile's floor is made of. It decides how the tile looks and sounds. */
export type Surface =
  | "ground"
  | "step"
  | "table"
  | "crate"
  | "platform"
  | "lift"
  | "bridge"
  | "fan"
  /* Ground covered in printed pages. */
  | "paper"
  | "snow"
  | "ice"
  /* A wall in the snow that isn't a server rack. */
  | "concrete"
  | "boiler"
  | "chimney"
  | "road"
  /* The apartment blocks in the courtyard, and the floors inside of them. */
  | "house"
  /* The ones on the other side of the street. Nobody lives there. */
  | "farHouse"
  | "kiosk"
  | "stairwell"
  | "linoleum"
  /* Small steps that go up to the east or to the west. floors has the height at the bottom of the tile. */
  | "stairEast"
  | "stairWest"
  /* Nothing at all. Falling in is deadly. */
  | "void";

export interface FanArea {
  left: number;
  right: number;
  back: number;
  front: number;
}

/* Blows everything in its area upwards. */
export interface UpFan {
  kind: "up";
  area: FanArea;
  /* It has no effect above this height. */
  maxHeight: number;
}

/* A big ventilator beside a bridge that blows across it every few seconds. */
export interface SideFan {
  kind: "side";
  area: FanArea;
  /* Which way it blows. */
  angle: number;
  phase: number;
  machine: Point3;
}

export type Fan = UpFan | SideFan;

export type LiftState = "low" | "rising" | "high" | "falling";

/* A platform that moves up and down when somebody stands on it. */
export interface Lift {
  tiles: Point[];
  low: number;
  high: number;
  state: LiftState;
  /* Seconds until it moves again. */
  waitTime: number;
}

export interface MetalDoor {
  /* Painted on it. Terminals use it to tell doors apart. */
  number: number;
  tiles: Point[];
  state: "open" | "closed" | "opening" | "closing";
  /* How much room there is under it. */
  gap: number;
}

export interface Level {
  width: number;
  height: number;
  /* One string per row: "#" is a wall, "D" a locked door, "M" a closed metal door, "A" the door of an
     apartment, "." is open. */
  tiles: string[];
  floors: Float32Array;
  ceilings: Float32Array;
  /* How bright a tile is without a flashlight, 0 to 1. */
  light: Float32Array;
  surfaces: Surface[];
  lifts: Lift[];
  metalDoors: MetalDoor[];
  /* Hills instead of flat tiles. Then floors only has the average height of every tile. */
  terrain: Terrain | null;
  /* Only in a stairwell, where the floors are above each other. */
  seam: Seam | null;
  /* Furniture that nobody can walk through. */
  obstacles: Obstacle[];
  pipes: Pipe[];
  posts: Post[];
  platforms: Platform[];
}

/* A straight piece of the heating pipe. The heights are those of its middle. */
export interface Pipe {
  from: Point3;
  to: Point3;
  radius: number;
}

/* A stand under the pipe. */
export interface Post extends Point {
  top: number;
  radius: number;
}

/* Something to walk on, high above the ground. Everything can still pass under it. */
export interface Platform extends Obstacle {
  height: number;
}

/* A box on the floor, seen from above. */
export interface Obstacle {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/* What's left when the lights are off. */
export const DARK = 0.03;
export const LIFT_SPEED = 1.5;
export const LIFT_WAIT = 1.2;

export function createLevel(width: number, height: number): Level {
  const size = width * height;
  return {
    width,
    height,
    tiles: Array<string>(height).fill("#".repeat(width)),
    floors: new Float32Array(size),
    ceilings: new Float32Array(size).fill(2),
    light: new Float32Array(size).fill(DARK),
    surfaces: Array<Surface>(size).fill("ground"),
    lifts: [],
    metalDoors: [],
    terrain: null,
    seam: null,
    obstacles: [],
    pipes: [],
    posts: [],
    platforms: [],
  };
}

export function tileIndex(level: Level, x: number, y: number): number {
  return Math.floor(y) * level.width + Math.floor(x);
}

export function isInside(level: Level, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < level.width && y < level.height;
}

export function tileAt(level: Level, x: number, y: number): string {
  return isInside(level, x, y) ? level.tiles[Math.floor(y)][Math.floor(x)] : "#";
}

export function isSolid(level: Level, x: number, y: number): boolean {
  return tileAt(level, x, y) !== ".";
}

export function floorAt(level: Level, x: number, y: number): number {
  if (level.terrain) return terrainHeight(level.terrain, x, y);
  const index = tileIndex(level, x, y);
  return (level.floors[index] ?? 0) + stepHeight(level.surfaces[index], x);
}

export function ceilingAt(level: Level, x: number, y: number): number {
  const index = tileIndex(level, x, y);
  return (level.ceilings[index] ?? 0) + stepHeight(level.surfaces[index], x);
}

/* ---------- stairs with small steps ---------- */

/* On every tile of a flight of stairs. */
export const STAIR_STEPS = 6;
export const STAIR_RISE = 0.6;

export const isStair = (surface: Surface) => surface === "stairEast" || surface === "stairWest";

/* How much higher the stairs are at this place than at the bottom of the tile, as a straight line. inTile
   goes from 0 in the west to 1 in the east. */
export function stairProgress(surface: Surface, inTile: number): number {
  return (surface === "stairEast" ? inTile : 1 - inTile) * STAIR_RISE;
}

/* The floor of a tile as if stairs were a slope. */
export function smoothFloorAt(level: Level, tileX: number, tileY: number, x: number): number {
  const index = tileIndex(level, tileX, tileY);
  const surface = level.surfaces[index];
  return level.floors[index] + (isStair(surface) ? stairProgress(surface, x - tileX) : 0);
}

function stepHeight(surface: Surface, x: number): number {
  if (!isStair(surface)) return 0;
  const climbed = stairProgress(surface, x - Math.floor(x)) / STAIR_RISE;
  const step = Math.min(STAIR_STEPS, Math.floor(climbed * STAIR_STEPS) + 1);
  return (step / STAIR_STEPS) * STAIR_RISE;
}

export function surfaceAt(level: Level, x: number, y: number): Surface {
  return level.surfaces[tileIndex(level, x, y)] ?? "ground";
}

export function isVoid(level: Level, x: number, y: number): boolean {
  return surfaceAt(level, x, y) === "void";
}

const WALKING_SURFACES: Surface[] = [
  "ground",
  "step",
  "bridge",
  "paper",
  "snow",
  "ice",
  "road",
  "stairwell",
  "linoleum",
  "stairEast",
  "stairWest",
];

/* Surfaces that somebody can normally stand on. */
export function isWalkingSurface(surface: Surface): boolean {
  return WALKING_SURFACES.includes(surface);
}

export function setTile(level: Level, x: number, y: number, tile: string) {
  const row = level.tiles[y];
  level.tiles[y] = row.slice(0, x) + tile + row.slice(x + 1);
}

/* Moves every lift one step. A lift starts when somebody stands on it. */
export function updateLifts(level: Level, riders: Point[], seconds: number): Lift[] {
  const started: Lift[] = [];
  for (const lift of level.lifts) {
    const isMoving = lift.state === "rising" || lift.state === "falling";
    if (isMoving) moveLift(level, lift, seconds);
    else if (waitForRider(lift, riders, seconds)) started.push(lift);
  }
  return started;
}

function hasRider(lift: Lift, riders: Point[]): boolean {
  return riders.some((rider) =>
    lift.tiles.some((tile) => tile.x === Math.floor(rider.x) && tile.y === Math.floor(rider.y)),
  );
}

/* An empty lift at the top goes back down by itself. */
function waitForRider(lift: Lift, riders: Point[], seconds: number): boolean {
  const isWanted = hasRider(lift, riders) || lift.state === "high";
  if (!isWanted) {
    lift.waitTime = LIFT_WAIT / 2;
    return false;
  }
  lift.waitTime -= seconds;
  if (lift.waitTime > 0) return false;
  lift.state = lift.state === "low" ? "rising" : "falling";
  return true;
}

function moveLift(level: Level, lift: Lift, seconds: number) {
  const direction = lift.state === "rising" ? 1 : -1;
  const [first] = lift.tiles;
  const moved = floorAt(level, first.x, first.y) + direction * LIFT_SPEED * seconds;
  const height = Math.max(lift.low, Math.min(lift.high, moved));
  for (const tile of lift.tiles) level.floors[tileIndex(level, tile.x, tile.y)] = height;

  if (height === lift.high && direction > 0) {
    lift.state = "high";
    lift.waitTime = LIFT_WAIT * 3;
  } else if (height === lift.low && direction < 0) {
    lift.state = "low";
    lift.waitTime = LIFT_WAIT;
  }
}
