/* Where things in the level end up on the screen, and how much light falls on them. */

import { TORCH } from "./config";
import type { Effects } from "./effects";
import { CELL_HEIGHT, CELL_WIDTH, COLUMNS, ROWS, type Screen } from "./screen";
import type { Game, Point, Point3 } from "./types";

/* Half the width of the view at one tile away. 0.95 is a field of view of about 87 degrees. */
export const HALF_VIEW = 0.95;
/* During a long fall the view gets a bit wider, which feels faster. */
const RUSH_EXTRA_VIEW = 0.12;

/* The level is drawn column by column, and that only works for somebody who looks straight ahead: then every
   wall stands upright in the picture. For somebody who looks up or down, the picture is made in two steps.
   First every column looks another way to the side, and every row another way up, just as they would
   through a tilted camera. Then straightenPicture() gives every row its right width. */
export interface Camera extends Point3 {
  /* Straight ahead, and to the right. Both are level, and one tile long. */
  directionX: number;
  directionY: number;
  rightX: number;
  rightY: number;
  /* How far the middle of every column looks to the right, and how far the middle of every row looks up,
     for every tile ahead. */
  sides: Float32Array;
  slopes: Float32Array;
  /* The same for the edges between them. */
  sideEdges: Float32Array;
  slopeEdges: Float32Array;
  /* How much narrower a row sees the world than a row through the middle of a level camera. */
  stretch: Float32Array;
  /* How far the camera is tilted, in radians. Up is positive. slant is the same as a slope. */
  tilt: number;
  slant: number;
  /* Half the width of the view at one tile away. */
  halfView: number;
  /* The size of something one tile big, one tile away, in the middle of the picture. */
  rowsPerTile: number;
  columnsPerTile: number;
}

/* Where somebody looks from who doesn't decide that any more. z is the height of the eyes. */
export interface HeldView extends Point3 {
  angle: number;
  pitch: number;
}

export function createCamera(game: Game, effects: Effects): Camera {
  /* Eaten, or shaken. */
  const held = effects.swallowed ?? effects.shaken;
  const eyes = held ?? { ...game.player, z: effects.eyeHeight };
  const isHeld = held !== null;
  const shake = effects.reducedMotion || isHeld ? 0 : effects.shake;
  const angle = eyes.angle + (Math.random() - 0.5) * shake * 0.018;
  const directionX = Math.cos(angle);
  const directionY = Math.sin(angle);
  const halfView = HALF_VIEW + (effects.reducedMotion ? 0 : effects.rush * RUSH_EXTRA_VIEW);
  const rowsPerTile = (COLUMNS * CELL_WIDTH) / (2 * halfView) / CELL_HEIGHT;
  const lookingUp = Math.atan(eyes.pitch - (isHeld ? 0 : leanForward(game, effects)));
  const tilt = lookingUp + (isHeld ? 0 : viewMovement(effects, shake) / rowsPerTile);
  return {
    x: eyes.x,
    y: eyes.y,
    z: eyes.z,
    directionX,
    directionY,
    rightX: -directionY,
    rightY: directionX,
    ...createGrid(tilt, halfView, rowsPerTile),
    tilt,
    slant: Math.tan(tilt),
    halfView,
    rowsPerTile,
    columnsPerTile: COLUMNS / (2 * halfView),
  };
}

/* From this tilt on the columns are spread evenly over all the directions. Below it they are closer to the
   ones of a level camera, so that nothing gets blurred there. In radians. */
const FULLY_SPREAD = 0.35;
/* A row can't look straight down. */
const LEAST_STRETCH = 0.1;

type Grid = Pick<Camera, "sides" | "slopes" | "sideEdges" | "slopeEdges" | "stretch">;

function createGrid(tilt: number, halfView: number, rowsPerTile: number): Grid {
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const stretchAt = (row: number) => {
    return Math.max(LEAST_STRETCH, cos - ((ROWS / 2 - row) / rowsPerTile) * sin);
  };
  const slopeAt = (row: number) => (sin + ((ROWS / 2 - row) / rowsPerTile) * cos) / stretchAt(row);

  /* The row that sees the most of the world decides how far the columns have to look to the side. */
  const furthest = halfView / Math.min(stretchAt(0), stretchAt(ROWS));
  const furthestAngle = Math.atan(furthest);
  const spread = Math.min(1, Math.abs(tilt) / FULLY_SPREAD);
  const sideAt = (column: number) => {
    const share = (2 * column) / COLUMNS - 1;
    return share * furthest * (1 - spread) + Math.tan(share * furthestAngle) * spread;
  };
  return {
    sides: listOf(COLUMNS, (column) => sideAt(column + 0.5)),
    slopes: listOf(ROWS, (row) => slopeAt(row + 0.5)),
    sideEdges: listOf(COLUMNS + 1, sideAt),
    slopeEdges: listOf(ROWS + 1, slopeAt),
    stretch: listOf(ROWS, (row) => stretchAt(row + 0.5)),
  };
}

/* Float32Array.from() does the same, but it's ten times slower, and this happens for every picture. */
function listOf(length: number, numberAt: (index: number) => number): Float32Array {
  const list = new Float32Array(length);
  for (let index = 0; index < length; index++) list[index] = numberAt(index);
  return list;
}

/* The way a column looks. For one tile ahead, so columns at the side go a longer way. */
export function columnDirection(camera: Camera, column: number): Point {
  const side = camera.sides[column];
  return {
    x: camera.directionX + camera.rightX * side || 1e-9,
    y: camera.directionY + camera.rightY * side || 1e-9,
  };
}

/* Which column looks this far to the side. 2.5 is in the middle between the edges 2 and 3. */
export function columnOfSide({ sideEdges }: Camera, side: number): number {
  let low = 0;
  let high = sideEdges.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (sideEdges[middle] <= side) low = middle;
    else high = middle;
  }
  const from = sideEdges[low];
  return low + (side - from) / (sideEdges[low + 1] - from);
}


/* The stuck lift leans over, and so does the bus on its long legs. With reduced motion only a little. */
const CALM_LEAN = 0.2;

function leanAlong({ stuckLift, busRide }: Game, effects: Effects, angle: number): number {
  const leaning = stuckLift ?? busRide;
  if (!leaning) return 0;
  const share = effects.reducedMotion ? CALM_LEAN : 1;
  return (leaning.leanX * Math.cos(angle) + leaning.leanY * Math.sin(angle)) * share;
}

/* How far the floor goes down in front of the player, and on their right side. As slopes. */
export function leanForward(game: Game, effects: Effects): number {
  return leanAlong(game, effects, game.player.angle);
}

export function leanSideways(game: Game, effects: Effects): number {
  return leanAlong(game, effects, game.player.angle + Math.PI / 2);
}

/* Down with every step, and slowly up again. */
const bobInBoots = (walkCycle: number) => 1.1 - Math.abs(Math.sin(walkCycle * 2)) ** 1.5 * 2.6;

/* The view bobs while running, dips on landing and kicks when shooting. */
function viewMovement(effects: Effects, shake: number): number {
  if (effects.reducedMotion) return 0;
  const bob = bobInBoots(effects.walkCycle);
  const jolt = (Math.random() - 0.5) * shake * 3.2;
  return bob + jolt + effects.recoil * 2 - effects.landing * 6;
}

export interface CameraPosition {
  /* Straight ahead, in tiles. Negative is behind the player. */
  depth: number;
  /* To the right, in tiles. */
  side: number;
  column: number;
}

const NOWHERE = -10_000;

export function project(camera: Camera, point: Point): CameraPosition {
  const offsetX = point.x - camera.x;
  const offsetY = point.y - camera.y;
  const depth = offsetX * camera.directionX + offsetY * camera.directionY;
  const side = offsetX * camera.rightX + offsetY * camera.rightY;
  return { depth, side, column: depth > 0 ? columnOfSide(camera, side / depth) : NOWHERE };
}

/* The column of something this far to the right. */
export function columnAtSide(camera: Camera, side: number, depth: number): number {
  return columnOfSide(camera, side / depth);
}

/* Further away from the picture than this is all the same. */
const FAR_OUTSIDE = 5000;

export function rowAtHeight(camera: Camera, height: number, depth: number): number {
  return rowOfSlope(camera, (height - camera.z) / depth);
}

/* The opposite of slopeAt() in createGrid(). This is asked thousands of times per picture. */
export function rowOfSlope(camera: Camera, slope: number): number {
  const slant = camera.slant;
  const ahead = 1 + slope * slant;
  /* Behind the plane of the picture. */
  if (ahead <= 0) return slope < 0 ? FAR_OUTSIDE : -FAR_OUTSIDE;
  const row = ROWS / 2 - ((slope - slant) / ahead) * camera.rowsPerTile;
  return Math.max(-FAR_OUTSIDE, Math.min(FAR_OUTSIDE, row));
}

/* The opposite of rowAtHeight: how high something on this row is. */
export function heightAtRow(camera: Camera, row: number, depth: number): number {
  return camera.z + camera.slopes[row] * depth;
}

/* How far away a row meets a floor or a ceiling at this height. */
export function distanceAtRow(camera: Camera, row: number, height: number): number {
  return (height - camera.z) / camera.slopes[row];
}

/* How many columns and rows something is big that is one tile big and one tile away, at this place. */
export function scaleAt({ sideEdges, slopeEdges }: Camera, column: number, row: number) {
  const x = Math.max(0, Math.min(COLUMNS - 1, Math.floor(column)));
  const y = Math.max(0, Math.min(ROWS - 1, Math.floor(row)));
  return {
    columns: 1 / (sideEdges[x + 1] - sideEdges[x]),
    rows: 1 / (slopeEdges[y] - slopeEdges[y + 1]),
  };
}

/* ---------- the second step ---------- */

/* Below this nobody sees a difference. */
const LEVEL = 0.002;

/* Gives every row the width that it has through a tilted camera. */
export function straightenPicture(screen: Screen, camera: Camera) {
  if (Math.abs(camera.tilt) < LEVEL) return;
  const { sideEdges, stretch, halfView } = camera;
  const { glyphs, ink, paper } = screen;
  for (let row = 0; row < ROWS; row++) {
    const start = row * COLUMNS;
    rowOf.glyphs.set(glyphs.subarray(start, start + COLUMNS));
    rowOf.ink.set(ink.subarray(start, start + COLUMNS));
    rowOf.paper.set(paper.subarray(start, start + COLUMNS));
    const perColumn = (2 * halfView) / COLUMNS / stretch[row];
    let source = 0;
    for (let column = 0; column < COLUMNS; column++) {
      const side = (column + 0.5 - COLUMNS / 2) * perColumn;
      while (source < COLUMNS - 1 && sideEdges[source + 1] <= side) source++;
      if (source === column) continue;
      glyphs[start + column] = rowOf.glyphs[source];
      ink[start + column] = rowOf.ink[source];
      paper[start + column] = rowOf.paper[source];
    }
  }
}

/* The row that is being straightened, as it was before. */
const rowOf = {
  glyphs: new Uint8Array(COLUMNS),
  ink: new Uint32Array(COLUMNS),
  paper: new Uint32Array(COLUMNS),
};

/* Where something is in the finished picture. Only for what is drawn after straightenPicture(). */
export function placeInPicture(camera: Camera, point: Point3) {
  const { depth, side } = project(camera, point);
  const slope = (point.z - camera.z) / depth;
  const cos = Math.cos(camera.tilt);
  const sin = Math.sin(camera.tilt);
  const ahead = cos + slope * sin;
  return {
    /* Along the way the camera looks. */
    depth: depth * ahead,
    column: COLUMNS / 2 + (side / depth / ahead) * camera.columnsPerTile,
    row: ROWS / 2 - ((slope * cos - sin) / ahead) * camera.rowsPerTile,
  };
}

/* ---------- light ---------- */

/* From this share of the circle on, the light gets weaker towards the edge. */
const SOFT_EDGE = 0.55;

/* The flashlight is a small circle in the middle of the screen. This is its strength in every cell. */
const TORCH_BEAM = createTorchBeam();

function createTorchBeam(): Float32Array {
  const heightRatio = (ROWS * CELL_HEIGHT) / (COLUMNS * CELL_WIDTH);
  const beam = new Float32Array(COLUMNS * ROWS);
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const x = (column / COLUMNS) * 2 - 1;
      const y = ((row / ROWS) * 2 - 1) * heightRatio;
      const fromCentre = Math.hypot(x, y) / TORCH.beamRadius;
      const outside = Math.max(0, Math.min(1, (fromCentre - SOFT_EDGE) / (1 - SOFT_EDGE)));
      beam[row * COLUMNS + column] = 1 - outside * outside * (3 - 2 * outside);
    }
  }
  return beam;
}

const ROOM_LIGHT_RANGE = 30;
/* Without any light the player still sees a little of what's right next to them. */
const CLOSE_LIGHT = 0.09;
const CLOSE_RANGE = 2.2;
const FLASH_RANGE = 12;

/* The same circle, but for a picture that hasn't been straightened yet. */
function beamThrough({ tilt, sides, stretch, halfView }: Camera): Float32Array {
  if (Math.abs(tilt) < LEVEL) return TORCH_BEAM;
  tiltedBeam.fill(0);
  for (let row = FIRST_LIT_ROW; row < ROWS - FIRST_LIT_ROW; row++) {
    const scale = stretch[row] / halfView;
    for (let column = 0; column < COLUMNS; column++) {
      const share = sides[column] * scale;
      if (share < -TORCH.beamRadius) continue;
      if (share > TORCH.beamRadius) break;
      const shownColumn = Math.floor(((share + 1) / 2) * COLUMNS);
      tiltedBeam[row * COLUMNS + column] = TORCH_BEAM[row * COLUMNS + shownColumn];
    }
  }
  return tiltedBeam;
}

/* Only the latest picture needs it. */
const tiltedBeam = new Float32Array(COLUMNS * ROWS);
/* Above this row, and as far from the bottom, there is nothing but darkness. */
const FIRST_LIT_ROW = Math.floor(TORCH_BEAM.findIndex((share) => share > 0) / COLUMNS);

/* How bright something is, from 0 (black) to about 1. */
export interface LightSource {
  at(cell: number, distance: number, roomLight: number): number;
  /* For many cells at the same distance. */
  onWall(distance: number, roomLight: number): WallLight;
}

/* The light in a cell is fixed + torch * beam[cell], but at most BRIGHTEST. */
export interface WallLight {
  fixed: number;
  torch: number;
  beam: Float32Array;
}

export const BRIGHTEST = 1.05;
const NO_BEAM = new Float32Array(COLUMNS * ROWS);

/* For the courtyard, as seen from a window. The flashlight doesn't get that far. */
export const MOONLIGHT: LightSource = {
  at: (_cell, distance, roomLight) => Math.min(BRIGHTEST, roomLight * fadeWithDistance(distance, ROOM_LIGHT_RANGE)),
  onWall: (distance, roomLight) => {
    return { fixed: roomLight * fadeWithDistance(distance, ROOM_LIGHT_RANGE), torch: 0, beam: NO_BEAM };
  },
};

export class Light implements LightSource {
  private readonly beam: Float32Array;
  private readonly torch: number;
  /* Shots and sudo light up everything for a moment. */
  private readonly flash: number;

  constructor(effects: Effects, camera: Camera) {
    this.beam = beamThrough(camera);
    this.torch = effects.torch * TORCH.strength;
    this.flash = effects.muzzleFlash * 0.45 + effects.sudoGlow * 0.6;
  }

  /* roomLight is how bright that place is by itself. */
  at(cell: number, distance: number, roomLight: number): number {
    let light = this.withoutTorch(distance, roomLight);
    const beam = this.torch * this.beam[cell];
    if (beam > 0) light += beam * fadeWithDistance(distance, TORCH.range);
    return light < BRIGHTEST ? light : BRIGHTEST;
  }

  onWall(distance: number, roomLight: number): WallLight {
    const torch = this.torch * fadeWithDistance(distance, TORCH.range);
    return { fixed: this.withoutTorch(distance, roomLight), torch, beam: this.beam };
  }

  /* Most cells are in the dark, and nothing times something doesn't have to be worked out. */
  private withoutTorch(distance: number, roomLight: number): number {
    let light = roomLight > 0 ? roomLight * fadeWithDistance(distance, ROOM_LIGHT_RANGE) : 0;
    if (distance < CLOSE_RANGE) light += CLOSE_LIGHT * fadeWithDistance(distance, CLOSE_RANGE);
    if (this.flash > 0) light += this.flash * fadeWithDistance(distance, FLASH_RANGE);
    return light;
  }
}

function fadeWithDistance(distance: number, range: number): number {
  const closeness = 1 - distance / range;
  return closeness > 0 ? closeness * Math.sqrt(closeness) : 0;
}
