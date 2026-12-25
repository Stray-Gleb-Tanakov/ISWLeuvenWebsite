/* Where things in the level end up on the screen, and how much light falls on them. */

import { TORCH } from "./config";
import type { Effects } from "./effects";
import { CELL_HEIGHT, CELL_WIDTH, COLUMNS, ROWS } from "./screen";
import type { Game, Point, Point3 } from "./types";

/* Half the width of the view at one tile away. 0.95 is a field of view of about 87 degrees. */
const HALF_VIEW = 0.95;
/* A dash makes the view a bit wider for a moment, which feels faster. */
const DASH_EXTRA_VIEW = 0.12;

export interface Camera extends Point3 {
  directionX: number;
  directionY: number;
  /* Points to the right edge of the view. */
  sideX: number;
  sideY: number;
  /* The row of things that are as high as the camera. Looking up moves it down. */
  horizon: number;
  /* The size of something one tile big, one tile away. */
  rowsPerTile: number;
  columnsPerTile: number;
}

export function createCamera(game: Game, effects: Effects): Camera {
  const { player } = game;
  const shake = effects.reducedMotion ? 0 : effects.shake;
  const angle = player.angle + (Math.random() - 0.5) * shake * 0.018;
  const directionX = Math.cos(angle);
  const directionY = Math.sin(angle);
  const halfView = HALF_VIEW + (effects.reducedMotion ? 0 : effects.dashBlur * DASH_EXTRA_VIEW);
  const rowsPerTile = (COLUMNS * CELL_WIDTH) / (2 * halfView) / CELL_HEIGHT;
  return {
    x: player.x,
    y: player.y,
    z: effects.eyeHeight,
    directionX,
    directionY,
    sideX: -directionY * halfView,
    sideY: directionX * halfView,
    horizon:
      ROWS / 2 +
      (player.pitch - leanForward(game, effects)) * rowsPerTile +
      viewMovement(effects, shake),
    rowsPerTile,
    columnsPerTile: COLUMNS / (2 * halfView),
  };
}

/* The stuck lift leans over. With reduced motion only a little. */
const CALM_LEAN = 0.2;

function leanAlong({ stuckLift }: Game, effects: Effects, angle: number): number {
  if (!stuckLift) return 0;
  const share = effects.reducedMotion ? CALM_LEAN : 1;
  return (stuckLift.leanX * Math.cos(angle) + stuckLift.leanY * Math.sin(angle)) * share;
}

/* How far the floor goes down in front of the player, and on their right side. As slopes. */
export function leanForward(game: Game, effects: Effects): number {
  return leanAlong(game, effects, game.player.angle);
}

export function leanSideways(game: Game, effects: Effects): number {
  return leanAlong(game, effects, game.player.angle + Math.PI / 2);
}

/* The view bobs while running, dips on landing and kicks when shooting. */
function viewMovement(effects: Effects, shake: number): number {
  if (effects.reducedMotion) return 0;
  const bob = Math.sin(effects.walkCycle * 2) * 0.9;
  const jolt = (Math.random() - 0.5) * shake * 3.2;
  return bob + jolt + effects.recoil * 2 - effects.landing * 6;
}

export interface CameraPosition {
  /* Straight ahead, in tiles. Negative is behind the player. */
  depth: number;
  column: number;
}

export function project(camera: Camera, point: Point): CameraPosition {
  const offsetX = point.x - camera.x;
  const offsetY = point.y - camera.y;
  const depth = offsetX * camera.directionX + offsetY * camera.directionY;
  const sideways = offsetY * camera.directionX - offsetX * camera.directionY;
  const column = COLUMNS / 2 + (sideways / depth) * camera.columnsPerTile;
  return { depth, column };
}

export function rowAtHeight(camera: Camera, height: number, depth: number): number {
  return camera.horizon + ((camera.z - height) * camera.rowsPerTile) / depth;
}

/* The opposite of rowAtHeight: how high something on this row is. */
export function heightAtRow(camera: Camera, row: number, depth: number): number {
  return camera.z - ((row + 0.5 - camera.horizon) * depth) / camera.rowsPerTile;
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

export class Light {
  private readonly torch: number;
  /* Shots and sudo light up everything for a moment. */
  private readonly flash: number;

  constructor(effects: Effects) {
    this.torch = effects.torch * TORCH.strength;
    this.flash = effects.muzzleFlash * 0.45 + effects.sudoGlow * 0.6;
  }

  /* From 0 (black) to about 1. roomLight is how bright that place is by itself. */
  at(cell: number, distance: number, roomLight: number): number {
    const fromRoom = roomLight * fadeWithDistance(distance, ROOM_LIGHT_RANGE);
    const fromTorch = this.torch * TORCH_BEAM[cell] * fadeWithDistance(distance, TORCH.range);
    const close = CLOSE_LIGHT * fadeWithDistance(distance, CLOSE_RANGE);
    const fromFlash = this.flash * fadeWithDistance(distance, FLASH_RANGE);
    return Math.min(1.05, fromRoom + fromTorch + close + fromFlash);
  }
}

function fadeWithDistance(distance: number, range: number): number {
  const closeness = 1 - distance / range;
  return closeness > 0 ? closeness * Math.sqrt(closeness) : 0;
}
