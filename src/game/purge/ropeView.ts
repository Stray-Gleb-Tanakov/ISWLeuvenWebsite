/* What the player sees while they hang there: a network cable that goes up into the light, and their own two
   hands. */

import type { Camera } from "./camera";
import { handOn, type Placing } from "./gloves";
import { placeInPicture } from "./camera";
import { drawInView } from "./heldWeapons";
import { tube, type Part, type Vector } from "./model";
import { easedPull, type Hanging } from "./rope";
import type { Color, Screen } from "./screen";
import { COLUMNS, ROWS } from "./screen";

const CABLE: Color = [58, 112, 176];
const RIGHT_ELBOW: Vector = [0.34, 0.24, -0.62];
const LEFT_ELBOW: Vector = [-0.34, 0.24, -0.62];
const AHEAD = 0.4;
/* Between the two hands, and how far one of them reaches up. */
const APART = 0.2;

const asItIs: Placing = (parts) => parts;

export function drawRope(screen: Screen, camera: Camera, hanging: Hanging, brightness: number) {
  const top = topInView(camera, hanging);
  const swaying = Math.sin(hanging.climbed * 40) * 0.012;
  const pulled = easedPull(hanging);
  const isRightUp = Math.floor(hanging.climbed * 7) % 2 === 0;
  /* The one that holds comes down with the body, and the other one goes up for the next bit. */
  const holding = 0.1 - pulled * APART;
  const reaching = 0.1 - APART + pulled * APART;
  const [right, left] = isRightUp ? [holding, reaching] : [reaching, holding];
  const parts: Part[] = [
    tube([swaying, AHEAD, -0.7], [0, AHEAD, 0.02], 0.0085, CABLE),
    tube([0, AHEAD, 0.02], top, 0.0085, CABLE),
    ...handOn({ at: [0.004, AHEAD, right], thickness: 0.011 }, RIGHT_ELBOW, true, asItIs),
    ...handOn({ at: [-0.004, AHEAD, left], thickness: 0.011, isLeft: true }, LEFT_ELBOW, true, asItIs),
  ];
  drawInView(screen, parts, brightness);
}

/* The cable goes to where the edge is in the picture. */
function topInView(camera: Camera, { edge }: Hanging): Vector {
  const { depth, column, row } = placeInPicture(camera, edge);
  if (depth < 0.1) return [0, AHEAD + 0.1, 1];
  const far = 0.9;
  return [((column - COLUMNS / 2) / camera.columnsPerTile) * far, far, ((ROWS / 2 - row) / camera.rowsPerTile) * far];
}
