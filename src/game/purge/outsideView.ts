/* What can be seen through the windows of an apartment block: the real courtyard, as it is right now. The house
   is a level of its own, so every window has a place in the front of the house on the other level. The camera
   is moved there, and the courtyard is drawn a second time, only as wide as the glass. */

import { FRONT_ANGLES } from "./blocks";
import type { Camera } from "./camera";
import { entranceOf, houseOf } from "./flats";
import { tileIndex, type Level } from "./level";
import { COLUMNS, packColor, Screen, unpackColor } from "./screen";
import {
  FRONT_DOOR_INSIDE,
  intoFlat,
  isFrontDoorTile,
  isWindowTile,
  kitchenSideAt,
  placeInKitchen,
  STOREY_HEIGHT,
  storeyOfRow,
} from "./stairwell";
import type { Game, Point } from "./types";
import { FLATS, HOUSE_SCALE } from "./specialConfig";

interface HouseWindow {
  storey: number;
  /* The middle of the glass, and the way out, as an angle. */
  inside: Point;
  insideAngle: number;
  /* How many tiles it is to the right of the front door, for somebody in the courtyard. */
  besideDoor: number;
}

/* A window as it is on the screen in this picture. */
export interface Pane {
  window: HouseWindow;
  /* Where the player would be on the layer of that window. */
  origin: Point;
  cells: number[];
  /* How far away the glass is in every column. Infinity where there is none. */
  distances: Float32Array;
}

const KITCHEN_DEPTH = 3;
/* The kitchens on the far left and right look at the neighbours, if you ask an architect. Nobody does. */
const KITCHEN_OFFSETS = [-3, -2, 2, 3];
const FRONT_DOOR_WALL = Math.ceil(FRONT_DOOR_INSIDE.x);

/* The tile with the window, and the open tile in front of it. */
interface WindowWall {
  tileX: number;
  tileY: number;
  openX: number;
  openY: number;
}

function windowIn(level: Level, { tileX, tileY, openX, openY }: WindowWall): HouseWindow {
  /* Of the room, because a wall in the south can already be on the next layer. */
  const storey = storeyOfRow(openY);
  if (isFrontDoorTile(tileX, tileY)) {
    const inside = { x: FRONT_DOOR_WALL, y: FRONT_DOOR_INSIDE.y };
    return { storey, inside, insideAngle: 0, besideDoor: 0 };
  }
  if (isWindowTile(tileX, tileY)) {
    const inside = { x: tileX, y: tileY + 0.5 };
    return { storey, inside, insideAngle: 0, besideDoor: 0 };
  }
  const side = kitchenSideAt(level, openX, openY)!;
  const door = { storey, side };
  const into = intoFlat(door);
  return {
    storey,
    inside: placeInKitchen(door, KITCHEN_DEPTH, 0),
    insideAngle: Math.atan2(into.y, into.x),
    besideDoor: KITCHEN_OFFSETS[side],
  };
}

/* All the glass the player can see at the moment. */
export class Panes {
  readonly all: Pane[] = [];
  private readonly byWall = new Map<number, Pane>();

  constructor(private readonly level: Level) {}

  add(wall: WindowWall, origin: Point, cell: number, distance: number) {
    const key = wall.tileY * 1000 + wall.tileX;
    let pane = this.byWall.get(key);
    if (!pane) {
      const window = windowIn(this.level, wall);
      pane = { window, origin, cells: [], distances: new Float32Array(COLUMNS).fill(Infinity) };
      this.byWall.set(key, pane);
      this.all.push(pane);
    }
    pane.cells.push(cell);
    pane.distances[cell % COLUMNS] = distance / HOUSE_SCALE;
  }
}

/* The game as it looks from the courtyard: everybody who is in the house is left out. */
export function courtyardOf(game: Game, camera: Camera): Game {
  const panelki = game.panelki!;
  const { level, robots, items, wrecks, props, exit } = panelki.courtyard!;
  return {
    ...game,
    level,
    robots,
    items,
    wrecks,
    props,
    exit,
    panelki: { ...panelki, stairwell: null },
    player: { ...game.player, x: camera.x, y: camera.y, z: camera.z, size: 1, torchOn: false },
    intern: null,
    shots: [],
    passage: null,
  };
}

/* The same view, but from a place in front of the house. */
export function cameraOutside(game: Game, camera: Camera, { window, origin }: Pane): Camera {
  const { houses, stairwell, courtyard } = game.panelki!;
  const { front, entrances, left, top } = houses[houseOf(stairwell!)];
  const entrance = entrances[entranceOf(stairwell!)];
  const angle = FRONT_ANGLES[front];
  const out = { x: Math.cos(angle), y: Math.sin(angle) };
  /* The wall is 0.6 behind where people stand in front of the door. */
  const glass = {
    x: entrance.x - out.x * 0.6 + out.y * window.besideDoor,
    y: entrance.y - out.y * 0.6 - out.x * window.besideDoor,
  };
  const { level } = courtyard!;
  const roof = level.floors[tileIndex(level, left, top)];
  const ground = roof - FLATS.floors * FLATS.floorHeight;

  const turn = angle - window.insideAngle;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const turned = (x: number, y: number): Point => ({ x: x * cos - y * sin, y: x * sin + y * cos });
  const offset = turned(
    (origin.x - window.inside.x) / HOUSE_SCALE,
    (origin.y - window.inside.y) / HOUSE_SCALE,
  );
  const direction = turned(camera.directionX, camera.directionY);
  const right = turned(camera.rightX, camera.rightY);
  const aboveStorey = (camera.z - window.storey * STOREY_HEIGHT) / HOUSE_SCALE;
  return {
    ...camera,
    x: glass.x + offset.x,
    y: glass.y + offset.y,
    z: ground + window.storey * FLATS.floorHeight + aboveStorey,
    directionX: direction.x,
    directionY: direction.y,
    rightX: right.x,
    rightY: right.y,
  };
}

/* The window is always a bit dirty. */
const GLASS_SHARE = 0.9;
const DIRT = 6;

/* Every drawing goes over the last one, so one screen is enough for all windows. */
let outside: Screen | null = null;

export function screenOutside(): Screen {
  outside ??= new Screen();
  return outside;
}

/* The distance of the glass stays, so things in the room are still in front of it. */
export function copyThroughGlass(from: Screen, to: Screen, { cells }: Pick<Pane, "cells">, share = GLASS_SHARE) {
  const behindGlass = (color: number) => {
    const [red, green, blue] = unpackColor(color);
    return packColor(red * share + DIRT, green * share + DIRT, blue * share + DIRT);
  };
  for (const cell of cells) {
    to.glyphs[cell] = from.glyphs[cell];
    to.ink[cell] = behindGlass(from.ink[cell]);
    to.paper[cell] = behindGlass(from.paper[cell]);
  }
}
