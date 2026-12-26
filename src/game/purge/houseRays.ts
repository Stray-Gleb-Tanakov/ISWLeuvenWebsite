/* Draws a stairwell. Like world.ts it follows one ray per column of the screen from tile to tile, but it can
   do three things more: go through the seam to the next storey, draw small steps inside of a tile, and draw
   doors that stand open. */

import {
  columnDirection,
  distanceAtRow,
  heightAtRow,
  rowAtHeight,
  type Camera,
} from "./camera";
import { isSlats } from "./basement";
import { paintBasementCeiling, paintBasementFloor, paintBasementWall, slatsOn } from "./basementView";
import { flatsOfStairwell } from "./flats";
import { isInBasement } from "./indoors";
import { DOOR_LEAF, doorAngle, JAMB_WIDTH, LEAF_THICKNESS } from "./doorLeaf";
import { lookThrough } from "./frontDoor";
import { furnitureOnTheWalls } from "./wallFurniture";
import {
  paintClosedDoor,
  paintDoorBack,
  paintDoorEdge,
  paintDoorFrame,
  paintDoorFront,
  paintHallDoor,
  paintHouseCeiling,
  paintHouseFloor,
  paintHouseStep,
  paintHouseWall,
} from "./houseView";
import {
  ceilingAt,
  floorAt,
  isSolid,
  isStair,
  smoothFloorAt,
  STAIR_STEPS,
  tileAt,
  tileIndex,
  type Level,
} from "./level";
import { Panes } from "./outsideView";
import { COLUMNS, ROWS } from "./screen";
import { shiftAtSeam } from "./seam";
import { DOOR_HEIGHT, doorTile, intoFlat, isFrontDoorTile, rightOfDoor } from "./stairwell";
import { lightOfTile } from "./torch";
import type { Flat, Game, Point } from "./types";
import type { Paint } from "./walls";
import { drawPaint, type WorldView } from "./world";
import { HOUSE_SCALE } from "./specialConfig";

const MAX_TILES = 40;
/* Walls that face north or south are a bit darker, so that corners stand out. */
const SIDE_SHADE = 0.76;
const ALMOST = 1e-4;

interface HouseView extends WorldView {
  panes: Panes;
}

/* A ray on its way through the house. */
interface HouseRay {
  column: number;
  directionX: number;
  directionY: number;
  /* Where it would have started in the layer it is in now. */
  origin: Point;
  tileX: number;
  tileY: number;
  /* How far it has come. */
  distance: number;
  /* The floor and the ceiling at that point. */
  floor: number;
  ceiling: number;
  /* The rows of the screen that still have to be drawn. */
  top: number;
  bottom: number;
  light: number;
}

/* Something thin that stands upright inside of a tile. */
export interface Panel {
  from: Point;
  to: Point;
  /* In the level. */
  topHeight: number;
  /* across from 0 to 1, starting at "from". */
  paint: (across: number, height: number) => Paint;
  /* Where the player can look through it. */
  hasGap?: (across: number) => boolean;
  /* Only for the sides of a box: what it looks like from above. */
  paintLid?: (x: number, y: number) => Paint;
}

/* Returns the glass in the picture. What's behind it still has to be drawn. */
export function drawHouse(view: WorldView): Panes {
  const house: HouseView = { ...view, panes: new Panes(view.game.level) };
  const panels = findPanels(view.game);
  for (let column = 0; column < COLUMNS; column++) drawColumn(house, column, panels);
  return house.panes;
}

function createRay({ camera, game }: WorldView, column: number): HouseRay {
  const { x, y } = columnDirection(camera, column);
  return {
    column,
    directionX: x,
    directionY: y,
    origin: { x: camera.x, y: camera.y },
    tileX: Math.floor(camera.x),
    tileY: Math.floor(camera.y),
    distance: 0,
    floor: floorAt(game.level, camera.x, camera.y),
    ceiling: ceilingAt(game.level, camera.x, camera.y),
    top: 0,
    bottom: ROWS,
    light: 0,
  };
}

function drawColumn(view: HouseView, column: number, panels: Map<number, Panel[]>) {
  const { level } = view.game;
  const ray = createRay(view, column);
  const stepX = ray.directionX < 0 ? -1 : 1;
  const stepY = ray.directionY < 0 ? -1 : 1;
  const distancePerTileX = Math.abs(1 / ray.directionX);
  const distancePerTileY = Math.abs(1 / ray.directionY);
  const { x, y } = ray.origin;
  let nextX = (stepX < 0 ? x - ray.tileX : ray.tileX + 1 - x) * distancePerTileX;
  let nextY = (stepY < 0 ? y - ray.tileY : ray.tileY + 1 - y) * distancePerTileY;

  for (let count = 0; count < MAX_TILES && ray.top < ray.bottom; count++) {
    const leaving = Math.max(0.02, Math.min(nextX, nextY));
    crossTile(view, ray, leaving, panels.get(tileIndex(level, ray.tileX, ray.tileY)) ?? []);

    const isNorthOrSouth = nextY <= nextX;
    if (isNorthOrSouth) {
      nextY += distancePerTileY;
      const shift = shiftAtSeam(level.seam, ray.tileX, ray.tileY, ray.tileY + stepY);
      ray.tileY += stepY + shift;
      ray.origin = { x, y: ray.origin.y + shift };
    } else {
      nextX += distancePerTileX;
      ray.tileX += stepX;
    }
    if (!isSolid(level, ray.tileX, ray.tileY) || isSlats(tileAt(level, ray.tileX, ray.tileY))) continue;
    drawWall(view, ray, isNorthOrSouth, stepX, stepY);
    return;
  }
}

/* ---------- through one tile ---------- */

function crossTile(view: WorldView, ray: HouseRay, leaving: number, panels: Panel[]) {
  const { level } = view.game;
  ray.light = lightOfTile(view.game, tileIndex(level, ray.tileX, ray.tileY));
  const hits = panels
    .map((panel) => ({ panel, ...hitPanel(ray, panel) }))
    .filter(({ distance }) => distance >= ray.distance - ALMOST && distance <= leaving + ALMOST)
    .sort((first, second) => first.distance - second.distance);
  for (const { panel, distance, across } of hits) {
    if (panel.hasGap?.(across)) continue;
    crossFloor(view, ray, Math.max(ray.distance, distance));
    drawPanel(view, ray, panel, across);
    if (!panel.paintLid) continue;
    /* A box ends at its other side, or at the wall behind it. */
    const otherSide = hits.find((hit) => hit.distance > distance + ALMOST && hit.panel.paintLid);
    drawLid(view, ray, panel, otherSide?.distance ?? leaving);
  }
  crossFloor(view, ray, leaving);
}

/* Up to this distance. On the stairs that is one small step after the other. */
function crossFloor(view: WorldView, ray: HouseRay, until: number) {
  const { level } = view.game;
  const index = tileIndex(level, ray.tileX, ray.tileY);
  if (!isStair(level.surfaces[index])) {
    drawFlatPart(view, ray, level.floors[index], level.ceilings[index], until);
    return;
  }
  for (let count = 0; count <= STAIR_STEPS && ray.distance < until; count++) {
    const edge = Math.min(until, distanceToNextStep(ray));
    const middle = ray.origin.x + ray.directionX * ((ray.distance + edge) / 2);
    const x = Math.max(ray.tileX, Math.min(ray.tileX + 0.9999, middle));
    drawFlatPart(view, ray, floorAt(level, x, ray.tileY), ceilingAt(level, x, ray.tileY), edge);
    if (edge === until) return;
  }
}

/* The steps lie from north to south, so only the way east or west counts. */
function distanceToNextStep({ origin, directionX, tileX, distance }: HouseRay): number {
  const x = origin.x + directionX * distance;
  const isEast = directionX > 0;
  const steps = (x - tileX) * STAIR_STEPS;
  const nextStep = isEast ? Math.floor(steps + ALMOST) + 1 : Math.ceil(steps - ALMOST) - 1;
  return (tileX + nextStep / STAIR_STEPS - origin.x) / directionX;
}

/* A piece of floor and ceiling, and what sticks out in front of it: the front of a step, or the wall over a
   door. */
function drawFlatPart(view: WorldView, ray: HouseRay, floor: number, ceiling: number, until: number) {
  if (floor > ray.floor) drawStepFront(view, ray, floor);
  if (ceiling < ray.ceiling) drawOverhang(view, ray, ceiling);
  ray.floor = floor;
  ray.ceiling = ceiling;
  drawFloorPart(view, ray, until);
  drawCeilingPart(view, ray, until);
  ray.distance = until;
}

function paintGround(game: Game, x: number, y: number): Paint {
  return isInBasement(game) ? paintBasementFloor(x, y) : paintHouseFloor(game.level, x, y);
}

function paintAbove(game: Game, x: number, y: number): Paint {
  return isInBasement(game) ? paintBasementCeiling(game.level, x, y) : paintHouseCeiling(game.level, x, y);
}

/* The first row whose middle is below this height. */
function rowBelow(camera: Camera, height: number, distance: number): number {
  return Math.ceil(rowAtHeight(camera, height, Math.max(0.02, distance)) - 0.5);
}

function pointAt({ origin, directionX, directionY }: HouseRay, distance: number): Point {
  return { x: origin.x + directionX * distance, y: origin.y + directionY * distance };
}

function drawFloorPart(view: WorldView, ray: HouseRay, until: number) {
  const { camera, game } = view;
  const start = Math.max(ray.top, rowBelow(camera, ray.floor, until));
  for (let row = start; row < ray.bottom; row++) {
    const distance = distanceAtRow(camera, row, ray.floor);
    const { x, y } = pointAt(ray, distance);
    drawPaint(view, ray.column, row, distance, paintGround(game, x, y), 0.14, ray.light);
  }
  ray.bottom = Math.min(ray.bottom, start);
}

function drawCeilingPart(view: WorldView, ray: HouseRay, until: number) {
  const { camera, game } = view;
  const end = Math.min(ray.bottom, rowBelow(camera, ray.ceiling, until));
  for (let row = ray.top; row < end; row++) {
    const distance = distanceAtRow(camera, row, ray.ceiling);
    const { x, y } = pointAt(ray, distance);
    drawPaint(view, ray.column, row, distance, paintAbove(game, x, y), 0.5, ray.light);
  }
  ray.top = Math.max(ray.top, end);
}

function drawStepFront(view: WorldView, ray: HouseRay, floor: number) {
  const { camera } = view;
  const start = Math.max(ray.top, rowBelow(camera, floor, ray.distance));
  const { y } = pointAt(ray, ray.distance);
  for (let row = start; row < ray.bottom; row++) {
    const belowTop = floor - heightAtRow(camera, row, ray.distance);
    const paint = paintHouseStep(y - Math.floor(y), belowTop);
    drawPaint(view, ray.column, row, ray.distance, paint, 0.5, ray.light);
  }
  ray.bottom = Math.min(ray.bottom, start);
}

function drawOverhang(view: WorldView, ray: HouseRay, ceiling: number) {
  const { camera, game } = view;
  const end = Math.min(ray.bottom, rowBelow(camera, ceiling, ray.distance));
  const { x, y } = pointAt(ray, ray.distance);
  for (let row = ray.top; row < end; row++) {
    const paint = paintAbove(game, x, y);
    const shaded = { ...paint, brightness: paint.brightness * 0.85 };
    drawPaint(view, ray.column, row, ray.distance, shaded, 0.5, ray.light);
  }
  ray.top = Math.max(ray.top, end);
}

/* ---------- walls ---------- */

function drawWall(view: HouseView, ray: HouseRay, isNorthOrSouth: boolean, stepX: number, stepY: number) {
  const { camera, game, panes } = view;
  const { level } = game;
  const hit = pointAt(ray, ray.distance);
  const position = isNorthOrSouth ? hit.x : hit.y;
  const fromWestOrNorth = position - Math.floor(position);
  const isMirrored = isNorthOrSouth ? stepY > 0 : stepX < 0;
  const across = isMirrored ? 1 - fromWestOrNorth : fromWestOrNorth;
  const isDoor = tileAt(level, ray.tileX, ray.tileY) === "A";
  /* The seam is never right in front of a wall, so this is the tile the ray came from. */
  const openX = isNorthOrSouth ? ray.tileX : ray.tileX - stepX;
  const openY = isNorthOrSouth ? ray.tileY - stepY : ray.tileY;
  const spot = { tileX: ray.tileX, tileY: ray.tileY, openX, openY, across, isNorthOrSouth };
  /* Beside the stairs the paint on the wall goes up in a straight line, not in steps. */
  const floor = smoothFloorAt(level, openX, openY, hit.x);

  const isFrontDoor = isFrontDoorTile(ray.tileX, ray.tileY) && !isNorthOrSouth;
  const look = lookThrough({ ...ray, isVerticalSide: isNorthOrSouth });
  const { basement } = game.panelki!;
  const paintAt = (row: number, aboveFloor: number) => {
    if (basement !== null) return paintBasementWall(basement, spot, aboveFloor, isNorthOrSouth && stepY < 0);
    if (isDoor) return paintClosedDoor(game, spot, aboveFloor);
    if (!isFrontDoor) return paintHouseWall(game, spot, aboveFloor);
    return paintHallDoor(game, { camera, row, distance: ray.distance, across, ...look }, spot, aboveFloor);
  };

  for (let row = ray.top; row < ray.bottom; row++) {
    /* In the drawings the player's eyes are at 0.62, see HOUSE_SCALE. */
    const aboveFloor = (heightAtRow(camera, row, ray.distance) - floor) / HOUSE_SCALE;
    const paint = paintAt(row, aboveFloor);
    if (paint.seesThrough) panes.add(spot, ray.origin, row * COLUMNS + ray.column, ray.distance);
    const shade = isNorthOrSouth && !paint.glows ? SIDE_SHADE : 1;
    const shaded = { ...paint, brightness: paint.brightness * shade };
    drawPaint(view, ray.column, row, ray.distance, shaded, 0.5, ray.light);
  }
  ray.top = ray.bottom;
}

/* ---------- open doors ---------- */

function findPanels(game: Game): Map<number, Panel[]> {
  const panelki = game.panelki!;
  if (panelki.stairwell === null) return findSlats(game.level);
  const openFlats = flatsOfStairwell(panelki, panelki.stairwell!).filter((flat) => flat.door !== "shut");
  const panels = new Map(
    openFlats.map((flat): [number, Panel[]] => {
      const { x, y } = doorTile(flat);
      return [tileIndex(game.level, x, y), panelsOfDoor(game, flat, x, y)];
    }),
  );
  for (const { place, sides } of furnitureOnTheWalls(game)) {
    panels.set(tileIndex(game.level, place.x, place.y), sides);
  }
  return panels;
}

const slatsByLevel = new WeakMap<Level, Map<number, Panel[]>>();

/* The cages in the basement. They never change, so once per level is enough. */
function findSlats(level: Level): Map<number, Panel[]> {
  const known = slatsByLevel.get(level);
  if (known) return known;
  const slats = new Map<number, Panel[]>();
  level.tiles.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (isSlats(tile)) slats.set(tileIndex(level, x, y), slatsOn(level, x, y));
    });
  });
  slatsByLevel.set(level, slats);
  return slats;
}

/* The door itself, on its hinges on the left, and the frame on both sides of it. Nobody ever sees the side
   with the hinges, so that one is left out. */
function panelsOfDoor(game: Game, flat: Flat, tileX: number, tileY: number): Panel[] {
  const into = intoFlat(flat);
  const right = rightOfDoor(flat);
  const floor = floorAt(game.level, tileX, tileY);
  const onFront = (beside: number): Point => ({
    x: tileX + 0.5 - into.x * 0.5 + right.x * beside,
    y: tileY + 0.5 - into.y * 0.5 + right.y * beside,
  });
  const angle = doorAngle(game, flat);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hinge = onFront(-DOOR_LEAF / 2);
  /* A corner of the door: how far from the hinges, and how far from the side with the padding. */
  const corner = (fromHinge: number, fromFront: number): Point => ({
    x: hinge.x + (right.x * cos + into.x * sin) * fromHinge + (into.x * cos - right.x * sin) * fromFront,
    y: hinge.y + (right.y * cos + into.y * sin) * fromHinge + (into.y * cos - right.y * sin) * fromFront,
  });
  const side = (from: Point, to: Point, paint: Panel["paint"]): Panel => {
    const inDrawing = (height: number) => (height - floor) / HOUSE_SCALE;
    return {
      from,
      to,
      topHeight: floor + DOOR_HEIGHT * HOUSE_SCALE,
      paint: (across, height) => paint(across, inDrawing(height)),
    };
  };
  const leaf = [
    side(corner(0, 0), corner(DOOR_LEAF, 0), (across, height) => paintDoorFront(game, flat, across, height)),
    side(corner(0, LEAF_THICKNESS), corner(DOOR_LEAF, LEAF_THICKNESS), paintDoorBack),
    side(corner(DOOR_LEAF, 0), corner(DOOR_LEAF, LEAF_THICKNESS), paintDoorEdge),
  ];
  const frame = (beside: number): Panel => ({
    from: onFront(beside),
    to: onFront(beside + JAMB_WIDTH),
    topHeight: Infinity,
    paint: () => paintDoorFrame(),
  });
  return [...leaf, frame(-0.5), frame(0.5 - JAMB_WIDTH)];
}

/* Where the ray goes through a panel. Infinity if it doesn't. */
function hitPanel({ origin, directionX, directionY }: HouseRay, { from, to }: Panel) {
  const panelX = to.x - from.x;
  const panelY = to.y - from.y;
  const cross = directionX * panelY - directionY * panelX;
  const missed = { distance: Infinity, across: 0 };
  if (Math.abs(cross) < 1e-9) return missed;
  const offsetX = from.x - origin.x;
  const offsetY = from.y - origin.y;
  const distance = (offsetX * panelY - offsetY * panelX) / cross;
  const across = (offsetX * directionY - offsetY * directionX) / cross;
  if (across < 0 || across > 1) return missed;
  return { distance, across };
}

function drawLid(view: WorldView, ray: HouseRay, { topHeight, paintLid }: Panel, until: number) {
  const { camera } = view;
  if (camera.z <= topHeight) return;
  const start = Math.max(ray.top, rowBelow(camera, topHeight, until));
  for (let row = start; row < ray.bottom; row++) {
    const distance = distanceAtRow(camera, row, topHeight);
    const { x, y } = pointAt(ray, distance);
    drawPaint(view, ray.column, row, distance, paintLid!(x, y), 0.5, ray.light);
  }
  ray.bottom = Math.min(ray.bottom, start);
}

function drawPanel(view: WorldView, ray: HouseRay, panel: Panel, across: number) {
  const { camera } = view;
  const topRow = panel.topHeight === Infinity ? 0 : rowBelow(camera, panel.topHeight, ray.distance);
  const start = Math.max(ray.top, topRow);
  for (let row = start; row < ray.bottom; row++) {
    const height = heightAtRow(camera, row, Math.max(0.02, ray.distance));
    const paint = panel.paint(across, height);
    drawPaint(view, ray.column, row, ray.distance, paint, 0.5, ray.light);
  }
  ray.bottom = Math.min(ray.bottom, start);
}
