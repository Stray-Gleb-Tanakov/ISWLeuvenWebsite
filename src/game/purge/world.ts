/* Draws the level itself: walls, floors, ceilings, stairs, tables and lifts.

   For every column of the screen a ray goes through the level, tile by tile, from close by to far
   away. Each tile adds its floor and ceiling to the rows that are still empty, and a wall or a step
   up fills the rows in between. */

import {
  isBehindTheScenes,
  paintBetweenStoreys,
  paintCabinCeiling,
  paintCabinsGoingBy,
  paintCabinWall,
  paintEngineRoom,
  paintStoreyNumber,
} from "./cabinView";
import {
  columnDirection,
  distanceAtRow,
  heightAtRow,
  rowAtHeight,
  type Camera,
  type LightSource,
} from "./camera";
import { CAMERA } from "./config";
import { angleDifference, hasLineOfSight } from "./geometry";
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
import {
  paintOldCeiling,
  paintOldCliff,
  paintOldCrate,
  paintOldFloor,
  paintOldStep,
  paintOldWall,
  type OldWallSpot,
} from "./oldWalls";
import { COLUMNS, ROWS, type Screen } from "./screen";
import { isFreeFalling } from "./shaft";
import { SHAFTS, STOREYS } from "./storeyConfig";
import { columnsBehindIce } from "./iceHides";
import {
  faded,
  hasTiles,
  inViolet,
  mossOn,
  overgrow,
  paintLabCeiling,
  paintLabFloor,
  paintLabWall,
  violetAt,
} from "./labView";
import { floorOfStorey, isHole, isUnderHole, storeyOf } from "./storeys";
import { areLampsOff, lightOfTile } from "./torch";
import type { Game, SecurityCamera, Vent } from "./types";
import {
  hashOfWall,
  hashTile,
  paintCeiling,
  paintDoor,
  paintGround,
  paintLip,
  paintMetalDoor,
  paintRiser,
  paintShaftWall,
  paintVent,
  paintVoidEdge,
  paintWall,
  type Paint,
} from "./walls";

/* Every cell of the screen with a window in it, and how far away that is in every column. */
export class Glass {
  readonly cells: number[] = [];
  readonly distances = new Float32Array(COLUMNS).fill(Infinity);

  add(cell: number, distance: number) {
    this.cells.push(cell);
    this.distances[cell % COLUMNS] = distance;
  }
}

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
  light: LightSource;
  /* Tile index -> the security cameras that could see that tile. */
  watchedTiles: Map<number, SecurityCamera[]>;
  /* Which side of which wall has a vent, by ventKey(). */
  vents: Map<number, Vent>;
  /* Tile index -> the metal door on it. */
  metalDoors: Map<number, MetalDoor>;
  /* The player asked for less movement and flashing. */
  isCalm: boolean;
  /* For somebody who looks in through a window or a doorway: how far away that is in every column, Infinity where
     there is none. Nothing in front of it is drawn. */
  glass?: Float32Array;
  /* The window on the first floor ends up in here, see windowBelowView.ts. */
  window?: Glass;
}

export function drawWorld(view: WorldView) {
  const isBehindIce = columnsBehindIce(view.game, view.camera);
  for (let column = 0; column < COLUMNS; column++) {
    if (view.glass?.[column] === Infinity) continue;
    const { x, y } = columnDirection(view.camera, column);
    if (isBehindIce?.(x, y)) {
      for (let row = 0; row < ROWS; row++) view.screen.depths[row * COLUMNS + column] = Infinity;
      continue;
    }
    drawColumn(view, column, view.glass?.[column] ?? 0, { top: 0, bottom: ROWS });
  }
}

/* The same picture from the same place, but one storey higher or lower. */
function viewOfStorey(view: WorldView, up: 1 | -1): WorldView {
  const { camera, game } = view;
  return { ...view, camera: { ...camera, y: camera.y + up * game.level.storeys!.pitch } };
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

/* The way of the column that is being drawn. */
const looks = { x: 0, y: 0 };

/* Nothing closer than startsAt is drawn, and only in these rows. */
function drawColumn(view: WorldView, column: number, startsAt: number, rows: EmptyRows) {
  const { camera, game } = view;
  const { level } = game;
  const { x: directionX, y: directionY } = columnDirection(camera, column);
  looks.x = directionX;
  looks.y = directionY;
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
  const { storeys } = level;
  const storey = storeyOf(level, camera);
  /* Where the ray came to a hole in the floor or in the ceiling. */
  const openings: Openings = { below: null, above: null };

  for (let count = 0; count < MAX_TILES && rows.top < rows.bottom; count++) {
    const leaving = Math.max(0.02, Math.min(nextX, nextY));
    const index = tileIndex(level, ray.tileX, ray.tileY);
    const isOpenBelow = storeys !== null && isHole(level, ray.tileX, ray.tileY);
    const isOpenAbove = storeys !== null && isUnderHole(level, ray.tileX, ray.tileY);
    const floor = isOpenBelow ? floorOfStorey(level, storey) : level.floors[index];
    const ceiling = isOpenAbove ? floorOfStorey(level, storey + 1) - SLAB : level.ceilings[index];
    ray.lastTile = index;
    ray.roomLight = lightOfTile(game, index);
    const isBehindGlass = leaving > startsAt;
    if (isBehindGlass) {
      if (isOpenBelow) openings.below ??= Math.max(startsAt, ray.distance);
      else drawFloor(view, column, ray, rows, floor, leaving);
      if (isOpenAbove) openings.above ??= Math.max(startsAt, ray.distance);
      else drawCeiling(view, column, ray, rows, ceiling, leaving);
    }

    ray.distance = leaving;
    ray.isVerticalSide = nextY <= nextX;
    if (ray.isVerticalSide) {
      nextY += distancePerTileY;
      ray.tileY += stepY;
    } else {
      nextX += distancePerTileX;
      ray.tileX += stepX;
    }
    if (!isBehindGlass) continue;
    if (storeys) lookThrough(view, column, ray, rows, openings, storey);
    if (isSolid(level, ray.tileX, ray.tileY)) {
      drawWall(view, column, ray, rows, rows.top, rows.bottom);
      return;
    }
    drawStepUp(view, column, ray, rows, floor);
    drawLowerCeiling(view, column, ray, rows, ceiling);
  }
  fillWithDarkness(view, column, rows);
}

/* How thick the floor between two storeys is. */
const SLAB = 0.4;

interface Openings {
  below: number | null;
  above: number | null;
}

/* At the far edge of a hole. What can be seen through it is drawn like everything else, only on another storey. */
function lookThrough(
  view: WorldView,
  column: number,
  ray: Ray,
  rows: EmptyRows,
  openings: Openings,
  storey: number,
) {
  const { camera, game } = view;
  const { level } = game;
  const { below, above } = openings;
  const rowOf = (height: number) => firstRowBelow(rowAtHeight(camera, height, ray.distance));
  if (below !== null && !isHole(level, ray.tileX, ray.tileY)) {
    openings.below = null;
    const floor = floorOfStorey(level, storey);
    const edge = Math.max(rows.top, rowOf(floor));
    const underSlab = Math.max(edge, Math.min(rows.bottom, rowOf(floor - SLAB)));
    drawLip(view, column, ray, edge, Math.min(rows.bottom, underSlab), floor);
    if (underSlab < rows.bottom) {
      drawColumn(viewOfStorey(view, -1), column, below, { top: underSlab, bottom: rows.bottom });
    }
    rows.bottom = Math.min(rows.bottom, edge);
  }
  if (above !== null && !isUnderHole(level, ray.tileX, ray.tileY)) {
    openings.above = null;
    const floor = floorOfStorey(level, storey + 1);
    const edge = Math.min(rows.bottom, rowOf(floor - SLAB));
    const overSlab = Math.min(edge, Math.max(rows.top, rowOf(floor)));
    drawLip(view, column, ray, Math.max(rows.top, overSlab), edge, floor);
    if (overSlab > rows.top) {
      drawColumn(viewOfStorey(view, 1), column, above, { top: rows.top, bottom: overSlab });
    }
    rows.top = Math.max(rows.top, edge);
  }
}

/* The edge of the floor itself, with a yellow line on it. */
function drawLip(view: WorldView, column: number, ray: Ray, start: number, end: number, floor: number) {
  const across = acrossTile(view.camera, ray);
  for (let row = start; row < end; row++) {
    const belowTop = floor - heightAtRow(view.camera, row, ray.distance);
    const paint = paintLip(across, belowTop);
    if (ray.isVerticalSide) paint.brightness *= 0.75;
    drawPaint(view, column, row, ray.distance, paint, 0.5, ray.roomLight);
  }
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
  const edges = surface === "void" ? [] : findVoidEdges(game.level, ray.tileX, ray.tileY);
  const { old } = game.level;
  const isOldFloor = surface === "ground" || surface === "step";
  for (let row = start; row < rows.bottom; row++) {
    const distance = distanceAtRow(camera, row, floor);
    const x = camera.x + ray.directionX * distance;
    const y = camera.y + ray.directionY * distance;
    const isEdge = edges.some((edge) => isAtEdge(edge, x, y));
    const normalPaint = () => {
      if (game.stuckLift) return paintLiftFloor(x, y, game.stuckLift);
      if (old && isOldFloor) return paintOldFloor(x, y, surface, old.wear, old.frost[index]);
      const { lab } = game.level;
      if (lab && surface === "ground") return mossOn(lab.moss[index], x, y) ?? paintLabFloor(x, y, distance);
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
    return isInside(level, x, y) && (isVoid(level, x, y) || isHole(level, x, y));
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
  const isCabin = isInCabin(game.level, ray.lastTile);
  for (let row = rows.top; row < end; row++) {
    const distance = distanceAtRow(camera, row, ceiling);
    const x = camera.x + ray.directionX * distance;
    const y = camera.y + ray.directionY * distance;
    const isLit = ray.roomLight > 0.1;
    const { old, lab } = game.level;
    const normalPaint = () => {
      if (game.stuckLift) return paintLiftCeiling(x, y, game.stuckLift);
      if (old) return paintOldCeiling(x, y, isLit, old.wear, game.time);
      if (isCabin) return paintCabinCeiling(x, y);
      if (lab) return mossOn(lab.moss[ray.lastTile] * 0.8, x, y) ?? paintLabCeiling(x, y, isLit);
      return paintCeiling(x, y, game.floor, isLit ? game.time : null);
    };
    drawPaint(view, column, row, distance, normalPaint(), 0.14, ray.roomLight);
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
    const { old } = game.level;
    const isOldStep = old !== null && (surface === "step" || surface === "ground");
    const frontPaint = () => {
      if (surface === "cabin") return paintCabinsGoingBy(across, -belowTop, true);
      if (isInCabin(game.level, ray.lastTile)) return paintBetweenStoreys(across, heightInLevel);
      if (isOldStep && height <= CLIFF_HEIGHT) return paintOldStep(across, belowTop);
      if (old && height > CLIFF_HEIGHT) return paintOldCliff(across, belowTop);
      if (old && surface === "crate") return paintOldCrate(across, belowTop);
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
  if (isInCabin(level, tileIndex(level, ray.tileX, ray.tileY))) drawCabinAbove(view, column, ray, rows.top, end);
  else drawWall(view, column, ray, rows, rows.top, end);
  rows.top = Math.max(rows.top, end);
}

const isInCabin = ({ surfaces }: Level, tile: number): boolean => surfaces[tile] === "cabin";

/* Between the roof of a cabin and the ceiling of the hall. */
function drawCabinAbove(view: WorldView, column: number, ray: Ray, start: number, end: number) {
  const { camera, game } = view;
  const floor = game.level.floors[tileIndex(game.level, ray.tileX, ray.tileY)];
  const across = acrossTile(camera, ray);
  for (let row = start; row < end; row++) {
    const paint = paintCabinsGoingBy(across, heightAtRow(camera, row, ray.distance) - floor, true);
    drawPaint(view, column, row, ray.distance, paint, 0.5, ray.roomLight);
  }
}

/* Only on the wall between the two shafts. */
function paintNumberAt({ game }: WorldView, ray: Ray, across: number, height: number): Paint | null {
  const storey = Math.floor(ray.tileY / STOREYS.pitch);
  const isBetweenShafts = ray.isVerticalSide && ray.tileY === SHAFTS.y + storey * STOREYS.pitch;
  if (!isBetweenShafts) return null;
  return paintStoreyNumber(storey, across, height - floorOfStorey(game.level, storey));
}

/* From the inside, or in the room where the cabins turn around. */
function paintAroundCabin(view: WorldView, ray: Ray, across: number, height: number): Paint {
  const { camera, game } = view;
  const { level } = game;
  const up = height - level.floors[ray.lastTile];
  const row = Math.floor(ray.lastTile / level.width);
  if (!isSolid(level, ray.tileX, ray.tileY)) return paintBetweenStoreys(across, height);
  if (!isBehindTheScenes(row)) return paintCabinWall(across, up, ray.isVerticalSide);
  const x = camera.x + ray.distance * ray.directionX;
  const y = camera.y + ray.distance * ray.directionY;
  return paintEngineRoom({ x, y, up, isVerticalSide: ray.isVerticalSide }, game.time);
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
  const isDoor = tileAt(level, ray.tileX, ray.tileY) === "D";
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
      if (isDoor) return paintDoor(across, doorPosition(level, ray, height));
      if (isInCabin(level, ray.lastTile)) return paintAroundCabin(view, ray, across, height);
      const number = level.storeys && ray.tileX === SHAFTS.sign ? paintNumberAt(view, ray, across, height) : null;
      if (number) return number;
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
  if (game.stuckLift) {
    return paintLiftWall({ tileX: ray.tileX, tileY: ray.tileY, across, height }, game.stuckLift);
  }
  if (isFreeFalling(game)) {
    const speedShown = view.isCalm ? CALM_FALL : 1;
    const heightInShaft = height - game.shaft!.fallen * speedShown;
    const hash = hashTile(ray.tileX * 2 + side, ray.tileY);
    return paintShaftWall({ hash, across, height: heightInShaft }, game.floor);
  }
  const isInHole = game.level.old !== null && game.level.surfaces[ray.lastTile] === "void";
  if (isInHole) return paintOldCliff(across, Math.max(0, -height));
  if (game.level.old) return paintOldWall(game.level.old, oldSpotAt(game.level, ray, across, height), game.time);
  const storey = Math.floor(height);
  const hash = hashOfWall(ray.tileX, ray.tileY, side, height);
  const down = 1 - (height - storey);
  const paint = paintWall({ hash, across, down, distance: ray.distance }, game.floor, game.time);
  const { lab, storeys } = game.level;
  if (!lab) return paint;
  const up = height - floorOfStorey(game.level, Math.floor(ray.tileY / storeys!.pitch));
  /* So that every wall goes on where the one beside it stops. */
  const along = (side === 1 ? ray.tileX : ray.tileY + 31) + across;
  const isTiled = hasTiles(lab, ray.lastTile, hash);
  return overgrow(isTiled ? paintLabWall(along, up) : faded(paint), lab.moss[ray.lastTile], along, up);
}

function oldSpotAt(level: Level, ray: Ray, across: number, height: number): OldWallSpot {
  const { tileX, tileY, lastTile, isVerticalSide } = ray;
  return {
    tileX,
    tileY,
    openX: lastTile % level.width,
    openY: Math.floor(lastTile / level.width),
    isNorthOrSouth: isVerticalSide,
    surface: level.surfaces[tileIndex(level, tileX, tileY)],
    across,
    aboveFloor: height - level.floors[lastTile],
    frost: level.old!.frost[lastTile],
  };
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
  const { level } = view.game;
  if (level.lab && !paint.glows) {
    const { x, y } = view.camera;
    const violet = violetAt(level.lab, level.width, x + looks.x * distance, y + looks.y * distance);
    if (violet > 0.01) {
      paint.color = inViolet(paint.color, violet);
      roomLight += violet * 0.75;
    }
  }
  let light = view.light.at(cell, distance, roomLight);
  const isGlowing = paint.glows && !areLampsOff(view.game);
  if (isGlowing) light = Math.max(light, LAMP_STRENGTH * (1 - distance / LAMP_RANGE));
  view.screen.draw(column, row, paint.glyph, paint.color, paint.brightness * light, paperStrength);
  view.screen.depths[cell] = distance;
  if (paint.seesThrough) view.window?.add(cell, distance);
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
