/* The hyper beam: white in the middle, pink around it, and violet at the edge. Every layer is a row of
   discs from the sword to where it ends. */

import { project, rowAtHeight, type Camera } from "./camera";
import { COLUMNS, ROWS, type Color, type Screen } from "./screen";
import type { Point3 } from "./types";

export const BEAM_TIME = 0.42;
/* From the outside to the inside. thickness is a share of the whole beam. */
const LAYERS: { color: Color; thickness: number }[] = [
  { color: [122, 52, 214], thickness: 1 },
  { color: [255, 112, 200], thickness: 0.76 },
  { color: [255, 196, 232], thickness: 0.52 },
  { color: [255, 252, 255], thickness: 0.34 },
];
/* Half as thick as this, in tiles. */
const RADIUS = 0.17;
/* Where it leaves the sword, seen from the player's eyes. */
const TIP = { forward: 0.42, right: 0.2, down: 0.3 };
/* Every disc is this much further away than the one before. */
const NEXT_DISC = 1.05;

/* timeLeft goes from BEAM_TIME to 0: the beam gets thinner and is gone. */
export function drawHyperBeam(
  screen: Screen,
  camera: Camera,
  end: Point3,
  timeLeft: number,
  isCalm: boolean,
) {
  const strength = Math.min(1, timeLeft / (BEAM_TIME * 0.7)) * (isCalm ? 0.5 : 1);
  const sideLength = Math.hypot(camera.sideX, camera.sideY);
  const tip: Point3 = {
    x: camera.x + camera.directionX * TIP.forward + (camera.sideX / sideLength) * TIP.right,
    y: camera.y + camera.directionY * TIP.forward + (camera.sideY / sideLength) * TIP.right,
    z: camera.z - TIP.down,
  };
  const length = Math.hypot(end.x - tip.x, end.y - tip.y);
  for (const { color, thickness } of LAYERS) {
    for (let along = 0.05; along < length; along = along * NEXT_DISC + 0.02) {
      const share = along / length;
      const point = {
        x: tip.x + (end.x - tip.x) * share,
        y: tip.y + (end.y - tip.y) * share,
      };
      const { depth, column } = project(camera, point);
      if (depth < 0.3) continue;
      const row = rowAtHeight(camera, tip.z + (end.z - tip.z) * share, depth);
      drawDisc(screen, camera, { column, row, depth }, RADIUS * strength * thickness, color);
    }
  }
}

interface DiscPlace {
  column: number;
  row: number;
  depth: number;
}

function drawDisc(
  screen: Screen,
  camera: Camera,
  { column: centreColumn, row: centreRow, depth }: DiscPlace,
  radius: number,
  color: Color,
) {
  const radiusX = Math.max(0.6, (radius * camera.columnsPerTile) / depth);
  const radiusY = Math.max(0.5, (radius * camera.rowsPerTile) / depth);
  const firstRow = Math.max(0, Math.ceil(centreRow - radiusY));
  const lastRow = Math.min(ROWS - 1, Math.floor(centreRow + radiusY));
  const firstColumn = Math.max(0, Math.ceil(centreColumn - radiusX));
  const lastColumn = Math.min(COLUMNS - 1, Math.floor(centreColumn + radiusX));
  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const cell = row * COLUMNS + column;
      const isHidden = depth > screen.depths[cell] + 0.1;
      const fromMiddle = Math.hypot((column - centreColumn) / radiusX, (row - centreRow) / radiusY);
      if (!isHidden && fromMiddle <= 1) screen.fill(cell, ...color);
    }
  }
}
