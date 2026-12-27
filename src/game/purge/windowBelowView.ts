/* What is behind the window under the ground: the front of the player's own house, from the
   other side of the courtyard. The light on the third floor is on. */

import { FRONT_ANGLES } from "./blocks";
import type { Camera } from "./camera";
import { HOME } from "./flats";
import { createGame } from "./game";
import { tileIndex } from "./level";
import { enterSpecialFloor } from "./specialFloors";
import type { Game, Point } from "./types";
import { findWindow, placeOfWindow } from "./windowBelow";
import { FLATS } from "./specialConfig";

/* From how far away the house is seen, and from which height. */
const ACROSS_THE_YARD = 15;
const EYES_AT = 3.4;
const YARD_SEED = 1987;

let yard: Game | null = null;

/* It takes a moment to build a courtyard, so somebody can ask for it before it's needed. */
export function prepareYard(): Game {
  if (yard) return yard;
  yard = createGame(YARD_SEED, 1);
  enterSpecialFloor(yard, "panelki");
  Object.assign(yard, { robots: [], events: [], cables: [] });
  yard.snow!.snowman.isPlaced = false;
  return yard;
}

export function yardBelow({ time }: Game, camera: Camera): Game {
  const game = prepareYard();
  const player = { ...game.player, x: camera.x, y: camera.y, z: camera.z, torchOn: false };
  return { ...game, time, player };
}

/* The same view, but from the other side of the courtyard. */
export function cameraInYard(game: Game, camera: Camera): Camera {
  const { houses } = prepareYard().panelki!;
  const { front, entrances, left, top } = houses[HOME.house];
  const { level } = prepareYard();
  const toUs = FRONT_ANGLES[front];
  const door = entrances[HOME.entrance];
  const ground = level.floors[tileIndex(level, left, top)] - FLATS.floors * FLATS.floorHeight;
  const glass = { x: door.x + Math.cos(toUs) * ACROSS_THE_YARD, y: door.y + Math.sin(toUs) * ACROSS_THE_YARD };

  const sign = findWindow(game)!;
  const inside = placeOfWindow(sign);
  const floor = game.level.floors[tileIndex(game.level, sign.openX, sign.openY)];
  const turn = toUs - inside.angle;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const turned = (x: number, y: number): Point => ({ x: x * cos - y * sin, y: x * sin + y * cos });
  const offset = turned(camera.x - inside.x, camera.y - inside.y);
  const direction = turned(camera.directionX, camera.directionY);
  const right = turned(camera.rightX, camera.rightY);
  return {
    ...camera,
    x: glass.x + offset.x,
    y: glass.y + offset.y,
    z: ground + EYES_AT + camera.z - floor,
    directionX: direction.x,
    directionY: direction.y,
    rightX: right.x,
    rightY: right.y,
  };
}
