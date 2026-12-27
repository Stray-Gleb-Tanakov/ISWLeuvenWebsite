/* Up close the ICE fills the whole picture, and it takes a while to draw. So the room behind it isn't drawn there. */

import type { Camera } from "./camera";
import { castRay } from "./geometry";
import { theIce } from "./iceCold";
import { thicknessOf } from "./iceWall";
import { ROWS } from "./screen";
import type { Game } from "./types";

/* All of this is surely ice, whatever its broken edges look like. */
const HALF_WIDTH = 0.72;
const LOWEST_TOP = 1.02;
const FOOT = 0.03;
/* From its middle to its front, where it's thinnest. */
const TO_FRONT = 0.1;
const ONLY_WITHIN = 2.2;
const THICK_ENOUGH = 0.5;

type IsHidden = (directionX: number, directionY: number) => boolean;

/* Which columns it fills from the top to the bottom. Null if there are none. */
export function columnsBehindIce(game: Game, camera: Camera): IsHidden | null {
  const ice = theIce(game);
  if (!ice || thicknessOf(ice) < THICK_ENOUGH) return null;
  const toX = ice.x - camera.x;
  const toY = ice.y - camera.y;
  if (Math.hypot(toX, toY) > ONLY_WITHIN) return null;
  const outX = Math.cos(ice.facing);
  const outY = Math.sin(ice.facing);
  const toMiddle = -(toX * outX + toY * outY);
  if (toMiddle < 0.3) return null;
  const floor = ice.z - camera.z;
  const highest = camera.slopes[0];
  const lowest = camera.slopes[ROWS - 1];

  return (directionX, directionY) => {
    const towards = -(directionX * outX + directionY * outY);
    if (towards < 0.25) return false;
    const distance = toMiddle / towards;
    const beside = (directionX * distance - toX) * outY - (directionY * distance - toY) * outX;
    if (Math.abs(beside) > HALF_WIDTH) return false;
    const toFront = distance - TO_FRONT;
    const isCovered = highest * toFront < floor + LOWEST_TOP && lowest * toFront > floor + FOOT;
    if (!isCovered) return false;
    const length = Math.hypot(directionX, directionY);
    const angle = Math.atan2(directionY, directionX);
    /* Unless there is a corner in between. */
    return castRay(game.level, camera, angle, 0, distance * length).surface === "nothing";
  };
}
