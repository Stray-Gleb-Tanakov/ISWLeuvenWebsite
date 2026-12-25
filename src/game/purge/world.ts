/* Draws the level itself: walls, floors, ceilings, stairs, tables and lifts.

   For every column of the screen a ray goes through the level, tile by tile, from close by to far
   away. Each tile adds its floor and ceiling to the rows that are still empty, and a wall or a step
   up fills the rows in between. */

import { heightAtRow, rowAtHeight, type Camera, type Light } from "./camera";
import { CAMERA } from "./config";
import { angleDifference, hasLineOfSight } from "./geometry";
import { paintFlatDoor, paintHouseCeiling, paintHouseFloor, paintHouseStep, paintHouseWall } from "./houseView";
import { isInHouse } from "./indoors";
import {
  floorAt,
  isInside,
  isSolid,
  isVoid,
  tileAt,
  tileIndex,
  type Level,
  type MetalDoor,
} from "./level";
import { paintLiftCeiling, paintLiftFloor, paintLiftWall } from "./liftView";
import { COLUMNS, ROWS, type Screen } from "./screen";
import { isFreeFalling } from "./shaft";
import { areLampsOff, lightOfTile } from "./torch";
import type { Game, SecurityCamera, Vent } from "./types";
import {
  hashTile,
  paintCeiling,
  paintDoor,
  paintGround,
  paintMetalDoor,
  paintRiser,
  paintShaftWall,
  paintVent,
  paintVoidEdge,
  paintWall,
  type Paint,
} from "./walls";

const MAX_TILES = 90;
const LAMP_RANGE = 17;
const LAMP_STRENGTH = 0.62;
/* From this height on the front of something is a cliff, not a stair. */
const CLIFF_HEIGHT = 3;
/* Cameras further away than this don't get their red light drawn. */
const CAMERA_DRAW_DISTANCE = 24;

export interface WorldView {
  game: Game;
  screen: Screen;
  camera: Camera;
  light: Light;
  /* Tile index -> the security cameras that could see that tile. */
  watchedTiles: Map<number, SecurityCamera[]>;
  /* Which side of which wall has a vent, by ventKey(). */
  vents: Map<number, Vent>;
  /* Tile index -> the metal door on it. */
  metalDoors: Map<number, MetalDoor>;
  /* The player asked for less movement and flashing. */
  isCalm: boolean;
}

export function drawWorld(view: WorldView) {
  for (let column = 0; column < COLUMNS; column++) drawColumn(view, column);
}

/* Where a ray is: which tile, how far it has come, and which side of the tile it entered through. */
export interface Ray {
  directionX: number;
  directionY: number;
  tileX: number;
  tileY: number;
  distance: number;
  /* True if it came in from the north or south. */
  isVerticalSide: boolean;
  /* The open tile it came from, and how bright that is by itself. */
  lastTile: number;
  roomLight: number;
}

/* The rows of a column that still have to be drawn. */
interface EmptyRows {
  top: number;
  bottom: number;
}

function drawColumn(view: WorldView, column: number) {
  const { camera, game } = view;
  const { level } = game;
  const offset = (2 * (column + 0.5)) / COLUMNS - 1;
  const directionX = camera.directionX + camera.sideX * offset;
  const directionY = camera.directionY + camera.sideY * offset;
  const stepX = directionX < 0 ? -1 : 1;
  const stepY = directionY < 0 ? -1 : 1;
  const distancePerTileX = Math.abs(1 / (directionX || 1e-9));
  const distancePerTileY = Math.abs(1 / (directionY || 1e-9));

  const ray: Ray = {
    directionX,
    directionY,
    tileX: Math.floor(camera.x),
    tileY: Math.floor(camera.y),
    distance: 0,
    isVerticalSide: false,
    lastTile: 0,
    roomLight: 0,
  };
  let nextX =
    (directionX < 0 ? camera.x - ray.tileX : ray.tileX + 1 - camera.x) * distancePerTileX;
  let nextY =
    (directionY < 0 ? camera.y - ray.tileY : ray.tileY + 1 - camera.y) * distancePerTileY;
  const rows: EmptyRows = { top: 0, bottom: ROWS };

  for (let count = 0; count < MAX_TILES && rows.top < rows.bottom; count++) {
    const leaving = Math.max(0.02, Math.min(nextX, nextY));
    const index = tileIndex(level, ray.tileX, ray.tileY);
    const floor = level.floors[index];
    const ceiling = level.ceilings[index];
    ray.lastTile = index;
    ray.roomLight = lightOfTile(game, index);
    drawFloor(view, column, ray, rows, floor, leaving);
    drawCeiling(view, column, ray, rows, ceiling, leaving);

    ray.distance = leaving;
    ray.isVerticalSide = nextY <= nextX;
    if (ray.isVerticalSide) {
      nextY += distancePerTileY;
      ray.tileY += stepY;
    } else {
      nextX += distancePerTileX;
      ray.tileX += stepX;
    }
    if (isSolid(level, ray.tileX, ray.tileY)) {
      drawWall(view, column, ray, rows, rows.top, rows.bottom);
      return;
    }
    drawStepUp(view, column, ray, rows, floor);
    drawLowerCeiling(view, column, ray, rows, ceiling);
  }
  fillWithDarkness(view, column, rows);
}

/* The first row whose middle is below this position. */
function firstRowBelow(position: number): number {
  return Math.ceil(position - 0.5);
}

function drawFloor(
  view: WorldView,
  column: number,
  ray: Ray,
  rows: EmptyRows,
  floor: number,
  leaving: number,
) {
  const { camera, game } = view;
  const farEdge = firstRowBelow(rowAtHeight(camera, floor, leaving));
  const start = Math.max(rows.top, farEdge);
  if (start >= rows.bottom) return;

  const index = tileIndex(game.level, ray.tileX, ray.tileY);
  const surface = game.level.surfaces[index];
  const watchers = view.watchedTiles.get(index);
  const isIndoors = isInHouse(game);
  const edges = surface === "void" ? [] : findVoidEdges(game.level, ray.tileX, ray.tileY);
  for (let row = start; row < rows.bottom; row++) {
    const distance = ((camera.z - floor) * camera.rowsPerTile) / (row + 0.5 - camera.horizon);
    const x = camera.x + ray.directionX * distance;
    const y = camera.y + ray.directionY * distance;
    const isEdge = edges.some((edge) => isAtEdge(edge, x, y));
    const normalPaint = () => {
      if (game.stuckLift) return paintLiftFloor(x, y, game.stuckLift);
      if (isIndoors) return paintHouseFloor(game.level, x, y);
      return paintGround({ x, y, distance, surface }, game.floor, game.time);
    };
    const paint = isEdge ? paintVoidEdge(x, y) : normalPaint();
    const isWatched = watchers?.some((watcher) => isInView(watcher, x, y));
    drawPaint(view, column, row, distance, isWatched ? inRedLight(paint) : paint, 0.14, ray.roomLight);
  }
  rows.bottom = start;
}

/* Which sides of a tile end in the void, as offsets. */
function findVoidEdges(level: Level, tileX: number, tileY: number): [number, number][] {
  const sides: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  return sides.filter(([offsetX, offsetY]) => {
    const x = tileX + offsetX;
    const y = tileY + offsetY;
    return isInside(level, x, y) && isVoid(level, x, y);
  });
}

const EDGE_WIDTH = 0.09;

function isAtEdge([offsetX, offsetY]: [number, number], x: number, y: number): boolean {
  const insideX = x - Math.floor(x);
  const insideY = y - Math.floor(y);
  if (offsetX !== 0) return offsetX > 0 ? insideX > 1 - EDGE_WIDTH : insideX < EDGE_WIDTH;
  return offsetY > 0 ? insideY > 1 - EDGE_WIDTH : insideY < EDGE_WIDTH;
}

function drawCeiling(
  view: WorldView,
  column: number,
  ray: Ray,
  rows: EmptyRows,
  ceiling: number,
  leaving: number,
) {
  const { camera, game } = view;
  const farEdge = firstRowBelow(rowAtHeight(camera, ceiling, leaving));
  const end = Math.min(rows.bottom, farEdge);
  const isIndoors = isInHouse(game);
  for (let row = rows.top; row < end; row++) {
    const distance = ((ceiling - camera.z) * camera.rowsPerTile) / (camera.horizon - row - 0.5);
    const x = camera.x + ray.directionX * distance;
    const y = camera.y + ray.directionY * distance;
    const isLit = ray.roomLight > 0.1;
    const normalPaint = () => {
      if (game.stuckLift) return paintLiftCeiling(x, y, game.stuckLift);
      if (isIndoors) return paintHouseCeiling(game.level, x, y);
      return paintCeiling(x, y, game.floor, isLit ? game.time : null);
    };
    const paperStrength = isIndoors ? 0.5 : 0.14;
    drawPaint(view, column, row, distance, normalPaint(), paperStrength, ray.roomLight);
  }
  rows.top = Math.max(rows.top, end);
}

/* The front of a stair, a table, a crate or a ledge. */
function drawStepUp(
  view: WorldView,
  column: number,
  ray: Ray,
  rows: EmptyRows,
  currentFloor: number,
) {
  const { camera, game } = view;
  const floor = floorAt(game.level, ray.tileX, ray.tileY);
  if (floor <= currentFloor) return;
  const topEdge = firstRowBelow(rowAtHeight(camera, floor, ray.distance));
  const start = Math.max(rows.top, topEdge);
  const surface = game.level.surfaces[tileIndex(game.level, ray.tileX, ray.tileY)];
  const across = acrossTile(camera, ray);

  for (let row = start; row < rows.bottom; row++) {
    const belowTop = floor - heightAtRow(camera, row, ray.distance);
    const height = floor - currentFloor;
    const heightInLevel = heightAtRow(camera, row, ray.distance);
    const frontPaint = () => {
      if (isInHouse(game)) return paintHouseStep(across, belowTop);
      if (height <= CLIFF_HEIGHT) return paintRiser({ surface, across, belowTop, height }, game.floor);
      return paintWallAt(view, ray, ray.isVerticalSide ? 1 : 0, across, heightInLevel);
    };
    const paint = frontPaint();
    if (ray.isVerticalSide) paint.brightness *= 0.75;
    drawPaint(view, column, row, ray.distance, paint, 0.5, ray.roomLight);
  }
  rows.bottom = Math.min(rows.bottom, start);
}

/* The wall above a doorway into a lower room. */
function drawLowerCeiling(
  view: WorldView,
  column: number,
  ray: Ray,
  rows: EmptyRows,
  currentCeiling: number,
) {
  const { level } = view.game;
  const ceiling = level.ceilings[tileIndex(level, ray.tileX, ray.tileY)];
  if (ceiling >= currentCeiling) return;
  const lowEdge = firstRowBelow(rowAtHeight(view.camera, ceiling, ray.distance));
  const end = Math.min(rows.bottom, lowEdge);
  drawWall(view, column, ray, rows, rows.top, end);
  rows.top = Math.max(rows.top, end);
}

/* The x or the y where the ray came into a tile, whichever runs along that side. */
function positionAlongSide(camera: Camera, ray: Ray): number {
  return ray.isVerticalSide
    ? camera.x + ray.distance * ray.directionX
    : camera.y + ray.distance * ray.directionY;
}

/* Two of the four sides would be mirrored otherwise. */
const isMirrored = (ray: Ray) => (ray.isVerticalSide ? ray.directionY > 0 : ray.directionX < 0);

/* Where along the side of a tile the ray came in, from 0 to 1. */
export function acrossTile(camera: Camera, ray: Ray): number {
  const position = positionAlongSide(camera, ray);
  const across = position - Math.floor(position);
  return isMirrored(ray) ? 1 - across : across;
}

/* The same for a whole metal door, which is several tiles wide. In tiles. */
function acrossDoor(camera: Camera, ray: Ray, { tiles }: MetalDoor): number {
  const starts = tiles.map(({ x, y }) => (ray.isVerticalSide ? x : y));
  const across = positionAlongSide(camera, ray) - Math.min(...starts);
  return isMirrored(ray) ? tiles.length - across : across;
}

function drawWall(
  view: WorldView,
  column: number,
  ray: Ray,
  _rows: EmptyRows,
  start: number,
  end: number,
) {
  const { camera, game } = view;
  const { level } = game;
  const across = acrossTile(camera, ray);
  const tile = tileAt(level, ray.tileX, ray.tileY);
  const isDoor = tile === "D";
  /* From the side there is only the wall it hangs in. */
  const isFlatDoor = tile === "A" && !ray.isVerticalSide;
  const side = ray.isVerticalSide ? 1 : 0;
  const wallTile = tileIndex(level, ray.tileX, ray.tileY);
  const vent = view.vents.get(ventKey(wallTile, ray.lastTile));
  const metalDoor = view.metalDoors.get(wallTile);

  for (let row = start; row < end; row++) {
    const height = heightAtRow(camera, row, ray.distance);
    const ventPaint = vent && paintVent(vent.state, across, height - vent.z, game.time);
    const wallPaint = () => {
      if (metalDoor) {
        const aboveEdge = height - level.floors[wallTile] - metalDoor.gap;
        return paintMetalDoor(metalDoor, acrossDoor(camera, ray, metalDoor), aboveEdge);
      }
      if (isFlatDoor) return paintFlatDoor(game, ray.tileY, across, height);
      if (isDoor) return paintDoor(across, doorPosition(level, ray, height));
      return paintWallAt(view, ray, side, across, height);
    };
    const paint = ventPaint ?? wallPaint();
    /* Walls that face north or south are a bit darker, so that corners stand out. */
    if (ray.isVerticalSide && !paint.glows) paint.brightness *= 0.72;
    drawPaint(view, column, row, ray.distance, paint, 0.5, ray.roomLight);
  }
}

/* With reduced motion the walls seem to go by much slower. */
const CALM_FALL = 0.2;

/* Walls are as many racks high as they need to be. */
export function paintWallAt(
  view: WorldView,
  ray: Ray,
  side: number,
  across: number,
  height: number,
) {
  const { game } = view;
  if (isInHouse(game)) {
    const { tileX, tileY, lastTile, isVerticalSide } = ray;
    const spot = { tileX, tileY, openTile: lastTile, across, height, isNorthOrSouth: isVerticalSide };
    return paintHouseWall(game, spot);
  }
  if (game.stuckLift) {
    return paintLiftWall({ tileX: ray.tileX, tileY: ray.tileY, across, height }, game.stuckLift);
  }
  if (isFreeFalling(game)) {
    const speedShown = view.isCalm ? CALM_FALL : 1;
    const heightInShaft = height - game.shaft!.fallen * speedShown;
    const hash = hashTile(ray.tileX * 2 + side, ray.tileY);
    return paintShaftWall({ hash, across, height: heightInShaft }, game.floor);
  }
  const storey = Math.floor(height);
  const hash = hashTile(ray.tileX * 2 + side + storey * 131, ray.tileY);
  const down = 1 - (height - storey);
  return paintWall({ hash, across, down, distance: ray.distance }, game.floor, game.time);
}

/* From 0 at the top of a door to 1 at the bottom. */
function doorPosition(level: Level, ray: Ray, height: number): number {
  const index = tileIndex(level, ray.tileX, ray.tileY);
  const floor = level.floors[index];
  return 1 - (height - floor) / (level.ceilings[index] - floor);
}

function fillWithDarkness(view: WorldView, column: number, rows: EmptyRows) {
  const nothing: Paint = { glyph: " ", color: [8, 10, 9], brightness: 1, glows: false };
  for (let row = rows.top; row < rows.bottom; row++) {
    drawPaint(view, column, row, LAMP_RANGE * 2, nothing, 1, 0);
  }
}

export function drawPaint(
  view: WorldView,
  column: number,
  row: number,
  distance: number,
  paint: Paint,
  paperStrength: number,
  roomLight: number,
) {
  const cell = row * COLUMNS + column;
  let light = view.light.at(cell, distance, roomLight);
  const isGlowing = paint.glows && !areLampsOff(view.game);
  if (isGlowing) light = Math.max(light, LAMP_STRENGTH * (1 - distance / LAMP_RANGE));
  view.screen.draw(column, row, paint.glyph, paint.color, paint.brightness * light, paperStrength);
  view.screen.depths[cell] = distance;
}

/* ---------- vents ---------- */

/* A side of a wall is a wall tile together with the open tile in front of it. */
function ventKey(wallTile: number, openTile: number): number {
  return wallTile * 10000 + openTile;
}

export function findVentSides({ level, vents }: Game): Map<number, Vent> {
  return new Map(
    vents.map((vent) => {
      const wallTile = tileIndex(level, vent.wallX, vent.wallY);
      return [ventKey(wallTile, tileIndex(level, vent.x, vent.y)), vent];
    }),
  );
}

export function findMetalDoors({ level }: Game): Map<number, MetalDoor> {
  return new Map(
    level.metalDoors.flatMap((door) => {
      return door.tiles.map(({ x, y }): [number, MetalDoor] => [tileIndex(level, x, y), door]);
    }),
  );
}

/* ---------- the red light of security cameras ---------- */

export function findWatchedTiles(game: Game): Map<number, SecurityCamera[]> {
  const watched = new Map<number, SecurityCamera[]>();
  const { level, player } = game;
  for (const camera of game.cameras) {
    const isFarAway = Math.hypot(camera.x - player.x, camera.y - player.y) > CAMERA_DRAW_DISTANCE;
    if (camera.isBroken || camera.cooldown > 0 || isFarAway) continue;

    const reach = CAMERA.range;
    for (let y = Math.floor(camera.y - reach); y <= camera.y + reach; y++) {
      for (let x = Math.floor(camera.x - reach); x <= camera.x + reach; x++) {
        if (!isInside(level, x, y) || isSolid(level, x, y) || isVoid(level, x, y)) continue;
        const tile = { x: x + 0.5, y: y + 0.5, z: floorAt(level, x, y) + 0.1 };
        if (!isInView(camera, tile.x, tile.y, 0.25)) continue;
        if (!hasLineOfSight(level, camera, tile)) continue;
        const index = tileIndex(level, x, y);
        watched.set(index, [...(watched.get(index) ?? []), camera]);
      }
    }
  }
  return watched;
}

function isInView(camera: SecurityCamera, x: number, y: number, extraAngle = 0): boolean {
  if (Math.hypot(x - camera.x, y - camera.y) > CAMERA.range) return false;
  const angle = Math.atan2(y - camera.y, x - camera.x);
  return angleDifference(angle, camera.angle) < CAMERA.halfAngle + extraAngle;
}

function inRedLight(paint: Paint): Paint {
  return { ...paint, glyph: "░", color: [255, 52, 44], brightness: 0.75, glows: true };
}
