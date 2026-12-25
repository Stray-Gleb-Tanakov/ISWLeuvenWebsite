/* Ground with slopes instead of steps. Every corner of every tile has its own height, and every tile
   is two flat triangles. */

import type { Point } from "./types";

export interface Terrain {
  /* In tiles. */
  width: number;
  height: number;
  /* One height per corner: a row has one more corner than it has tiles. */
  corners: Float32Array;
}

/* A flat piece of ground. The height at a point is start + x * slopeX + y * slopeY, with x and y
   measured from the corner of the tile. */
export interface Triangle {
  start: number;
  slopeX: number;
  slopeY: number;
}

export function createTerrain(width: number, height: number): Terrain {
  return { width, height, corners: new Float32Array((width + 1) * (height + 1)) };
}

function cornerHeight({ width, height, corners }: Terrain, x: number, y: number): number {
  const insideX = Math.max(0, Math.min(width, x));
  const insideY = Math.max(0, Math.min(height, y));
  return corners[insideY * (width + 1) + insideX];
}

/* The fold runs the other way on every second tile, which makes the hills look less regular. */
export function hasFallingFold(tileX: number, tileY: number): boolean {
  return ((tileX + tileY) & 1) === 1;
}

/* Which of the two triangles of a tile this point is on. */
export function triangleAt(terrain: Terrain, { x, y }: Point): Triangle {
  const tileX = Math.floor(x);
  const tileY = Math.floor(y);
  const insideX = x - tileX;
  const insideY = y - tileY;
  const topLeft = cornerHeight(terrain, tileX, tileY);
  const topRight = cornerHeight(terrain, tileX + 1, tileY);
  const bottomLeft = cornerHeight(terrain, tileX, tileY + 1);
  const bottomRight = cornerHeight(terrain, tileX + 1, tileY + 1);

  if (hasFallingFold(tileX, tileY)) {
    if (insideX + insideY <= 1) {
      return { start: topLeft, slopeX: topRight - topLeft, slopeY: bottomLeft - topLeft };
    }
    const slopeX = bottomRight - bottomLeft;
    const slopeY = bottomRight - topRight;
    return { start: bottomRight - slopeX - slopeY, slopeX, slopeY };
  }
  if (insideX >= insideY) {
    return { start: topLeft, slopeX: topRight - topLeft, slopeY: bottomRight - topRight };
  }
  return { start: topLeft, slopeX: bottomRight - bottomLeft, slopeY: bottomLeft - topLeft };
}

export function terrainHeight(terrain: Terrain, x: number, y: number): number {
  const { start, slopeX, slopeY } = triangleAt(terrain, { x, y });
  return start + (x - Math.floor(x)) * slopeX + (y - Math.floor(y)) * slopeY;
}
