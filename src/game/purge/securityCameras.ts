/* Security cameras. They sweep from side to side. Whoever stays in view too long sets off the
   alarm, and every robot nearby comes running. One shot breaks them. */

import { startHunting } from "./awareness";
import { CAMERA, TURN } from "./config";
import {
  angleDifference,
  angleTo,
  castRay,
  distanceBetween,
  hasLineOfSight,
  stepsAt,
} from "./geometry";
import { chestOf } from "./player";
import { addStyle } from "./style";
import type { Game, HitMethod, Point3, SecurityCamera } from "./types";

export function updateCameras(game: Game, seconds: number) {
  for (const camera of game.cameras) {
    if (!camera.isBroken) updateCamera(game, camera, seconds);
  }
}

function updateCamera(game: Game, camera: SecurityCamera, seconds: number) {
  camera.cooldown = Math.max(0, camera.cooldown - seconds);
  if (camera.cooldown > 0) return;

  if (!canCameraSee(game, camera)) {
    const sweep = Math.sin(game.time * CAMERA.sweepSpeed + camera.id) * CAMERA.sweepAngle;
    camera.angle = camera.baseAngle + sweep;
    camera.watchTime = Math.max(0, camera.watchTime - seconds * 0.5);
    return;
  }
  /* It stops turning and follows the player. */
  camera.angle = angleTo(camera, game.player);
  camera.watchTime += seconds;
  if (camera.watchTime >= CAMERA.patience) raiseAlarm(game, camera);
}

function canCameraSee(game: Game, camera: SecurityCamera): boolean {
  const { player } = game;
  if (distanceBetween(camera, player) > CAMERA.range) return false;
  const isInView = angleDifference(angleTo(camera, player), camera.angle) < CAMERA.halfAngle;
  return isInView && hasLineOfSight(game.level, camera, chestOf(player));
}

function raiseAlarm(game: Game, camera: SecurityCamera) {
  camera.watchTime = 0;
  camera.cooldown = CAMERA.cooldown;
  game.events.push({ type: "alarm", x: camera.x, y: camera.y });
  for (const robot of game.robots) {
    const steps = stepsAt(game.level, game.stepsToPlayer, robot);
    const isClose = steps >= 0 && steps <= CAMERA.alarmSteps;
    if (isClose && robot.awareness !== "hunting") startHunting(game, robot);
  }
}

export function breakCamera(game: Game, camera: SecurityCamera) {
  if (camera.isBroken) return;
  camera.isBroken = true;
  game.score += CAMERA.score;
  addStyle(game, "blinded");
  game.events.push({ type: "cameraBroken", x: camera.x, y: camera.y, height: camera.z });
}

/* Breaks every camera within reach of a point. Sudo only works on robots. */
export function breakCamerasNear(game: Game, centre: Point3, reach: number, method: HitMethod) {
  if (method === "sudo") return;
  for (const camera of game.cameras) {
    const distance = Math.hypot(camera.x - centre.x, camera.y - centre.y, camera.z - centre.z);
    if (distance < reach) breakCamera(game, camera);
  }
}

/* The direction with the longest view. */
export function angleOfLongestView(game: Game, position: Point3): number {
  const directions = 16;
  let bestAngle = 0;
  let longest = 0;
  for (let index = 0; index < directions; index++) {
    const angle = (index / directions) * TURN;
    const { distance } = castRay(game.level, position, angle, 0, CAMERA.range * 2);
    if (distance > longest) {
      longest = distance;
      bestAngle = angle;
    }
  }
  return bestAngle;
}
