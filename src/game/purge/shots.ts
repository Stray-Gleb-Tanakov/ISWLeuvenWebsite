/* Everything that flies through the air: what robots throw, and what the player sends back. */

import { breakCamerasNear } from "./securityCameras";
import { CAMERA, PING, ROBOTS, SHOT_OWNER } from "./config";
import { breakDoor, damagePlayer, damageRobot, explode } from "./damage";
import { distanceBetween } from "./geometry";
import { ceilingAt, floorAt, isSolid } from "./level";
import { bodyOf } from "./player";
import { heightOf, robotCentre } from "./robotBody";
import { shiftOnTheWay } from "./seam";
import { changeStorey } from "./storeys";
import type { Game, Point, Point3, Shot } from "./types";

export function updateShots(game: Game, seconds: number) {
  for (const shot of game.shots) {
    shot.timeLeft -= seconds;
    const distance = Math.hypot(shot.speedX, shot.speedY) * seconds;
    const steps = Math.max(1, Math.ceil(distance / 0.15));
    for (let step = 0; step < steps && shot.timeLeft > 0; step++) {
      moveShot(game, shot, seconds / steps);
    }
  }
  game.shots = game.shots.filter((shot) => shot.timeLeft > 0);
}

function isInsideWall(game: Game, { x, y, z }: Point3): boolean {
  const { level } = game;
  if (isSolid(level, x, y)) return true;
  return z < floorAt(level, x, y) || z > ceilingAt(level, x, y);
}

function moveShot(game: Game, shot: Shot, seconds: number) {
  if (shot.gravity) shot.speedZ -= shot.gravity * seconds;
  const nextY = shot.y + shot.speedY * seconds;
  const next = {
    x: shot.x + shot.speedX * seconds,
    y: nextY + shiftOnTheWay(game.level.seam, shot.x, shot.y, nextY),
    z: shot.z + shot.speedZ * seconds,
  };
  changeStorey(game.level, next);
  if (isInsideWall(game, next)) {
    hitWallWithShot(game, shot, next);
    return;
  }
  Object.assign(shot, next);
  if (shot.fromPlayer) hitRobotWithShot(game, shot);
  else hitPlayerWithShot(game, shot);
}

function hitWallWithShot(game: Game, shot: Shot, next: Point3) {
  if (shot.blast) {
    explodeShot(game, shot);
    return;
  }
  if (shot.fromPlayer) breakDoor(game, Math.floor(next.x), Math.floor(next.y));
  if (shot.bouncesLeft <= 0) {
    game.events.push({ type: "wallHit", x: shot.x, y: shot.y, z: shot.z });
    shot.timeLeft = 0;
    return;
  }
  const hitsX = isInsideWall(game, { x: next.x, y: shot.y, z: shot.z });
  const hitsY = isInsideWall(game, { x: shot.x, y: next.y, z: shot.z });
  const hitsZ = isInsideWall(game, { x: shot.x, y: shot.y, z: next.z });
  const hitsCorner = !hitsX && !hitsY && !hitsZ;
  if (hitsX || hitsCorner) shot.speedX *= -1;
  if (hitsY || hitsCorner) shot.speedY *= -1;
  if (hitsZ) shot.speedZ *= -1;
  shot.bouncesLeft--;
  shot.damage *= PING.bounceMultiplier;
  game.events.push({ type: "clang", x: shot.x, y: shot.y, z: shot.z });
}

/* A can that was sent back doesn't hurt the player any more. */
function explodeShot(game: Game, shot: Shot) {
  shot.timeLeft = 0;
  const { x, y, z, blast, damage, fromPlayer, kind } = shot;
  explode(game, { x, y, z }, blast!, damage, !fromPlayer, SHOT_OWNER[kind]);
}

function hitRobotWithShot(game: Game, shot: Shot) {
  breakCamerasNear(game, shot, CAMERA.radius + shot.radius, "ping");
  const target = game.robots.find((robot) => {
    const { radius } = ROBOTS[robot.kind];
    const isSameHeight = Math.abs(robotCentre(robot).z - shot.z) < heightOf(robot) / 2 + 0.2;
    const isClose = distanceBetween(robot, shot) < radius + shot.radius;
    return robot.health > 0 && isClose && isSameHeight;
  });
  if (!target) return;
  if (shot.blast) {
    explodeShot(game, shot);
    return;
  }
  const method = shot.kind === "ping" ? "ping" : "reflect";
  damageRobot(game, target, shot.damage, method, comingFrom(shot), 3);
  shot.timeLeft = 0;
}

function hitPlayerWithShot(game: Game, shot: Shot) {
  const { player } = game;
  const { radius, height } = bodyOf(player);
  const isBeside = distanceBetween(player, shot) > radius + shot.radius;
  const isAboveOrBelow = shot.z < player.z || shot.z > player.z + height + shot.radius;
  if (isBeside || isAboveOrBelow) return;
  if (shot.blast) {
    explodeShot(game, shot);
    return;
  }
  damagePlayer(game, shot.damage, comingFrom(shot), SHOT_OWNER[shot.kind]);
  shot.timeLeft = 0;
}

function comingFrom(shot: Shot): Point {
  return { x: shot.x - shot.speedX, y: shot.y - shot.speedY };
}
