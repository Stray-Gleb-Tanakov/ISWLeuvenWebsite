/* The paper cutter, and everything else that is swung or pushed. Nothing here is quick: first the arm goes back, then
   there's one moment in which it hits, and then it has to stop again. handling.ts takes care of the time. */

import { pointAhead } from "./aiming";
import { makeNoise } from "./awareness";
import { LOUDNESS, ROBOTS } from "./config";
import { breakDoor, damageRobot } from "./damage";
import { angleDifference, angleTo, castRay, distanceBetween, hasLineOfSight } from "./geometry";
import { BLADE, STRIKES, type Strike } from "./handlingConfig";
import { tileAt } from "./level";
import { chestOf, eyesOf } from "./player";
import { heightOf, robotCentre } from "./robotBody";
import { placeSeenFrom } from "./seam";
import { breakCamerasNear } from "./securityCameras";
import type { Game, Robot, Shot } from "./types";

/* The moment in which it hits. */
export function strike(game: Game, kind: Strike) {
  const { player } = game;
  const { damage, reach, arc, push, stun } = STRIKES[kind];
  const isSharp = kind !== "shove";
  const isWhetted = isSharp && player.upgrades.includes("whetstone");
  game.events.push({ type: "swing", isHeavy: kind === "blow" });

  const robotsHit = game.robots.filter((robot) => isInSwing(game, robot, reach, arc));
  for (const robot of robotsHit) {
    damageRobot(game, robot, isWhetted ? damage * BLADE.whetted : damage, isSharp ? "blade" : "shove", player, push);
    if (stun > 0 && robot.health > 0) robot.stunTime = Math.max(robot.stunTime, stun);
  }
  const parried = isSharp && parryShots(game);
  breakCamerasNear(game, pointAhead(game, reach * 0.8), 0.9, "blade");
  hitWall(game, reach, robotsHit.length > 0 || parried);
}

function isInSwing(game: Game, robot: Robot, reach: number, arc: number): boolean {
  const { player } = game;
  if (robot.health <= 0) return false;
  const place = placeSeenFrom(game.level, player, robot);
  const distance = distanceBetween(player, place);
  if (distance > reach + ROBOTS[robot.kind].radius) return false;
  const isAtFeet = distance < BLADE.alwaysWithin;
  if (!isAtFeet && angleDifference(angleTo(player, place), player.angle) > arc) return false;
  /* The swing goes where the player looks, up or down. */
  const centre = robotCentre(robot);
  const bladeHeight = chestOf(player).z + player.pitch * distance;
  const reachUpDown = BLADE.verticalReach + heightOf(robot) / 2;
  if (Math.abs(centre.z - bladeHeight) > reachUpDown) return false;
  return hasLineOfSight(game.level, eyesOf(player), centre);
}

/* Sends shots back to where the player is looking. Returns true if there was one. */
function parryShots(game: Game): boolean {
  const { player } = game;
  const canParry = (shot: Shot) =>
    !shot.fromPlayer &&
    distanceBetween(player, shot) < BLADE.parryReach &&
    Math.abs(shot.z - chestOf(player).z) < BLADE.verticalReach &&
    angleDifference(angleTo(player, shot), player.angle) < BLADE.parryArc;

  const parried = game.shots.filter(canParry);
  for (const shot of parried) {
    const speed = Math.hypot(shot.speedX, shot.speedY) * BLADE.parrySpeedMultiplier;
    shot.speedX = Math.cos(player.angle) * speed;
    shot.speedY = Math.sin(player.angle) * speed;
    shot.speedZ = player.pitch * speed;
    shot.damage *= BLADE.parryDamageMultiplier;
    shot.fromPlayer = true;
    shot.timeLeft = 3;
    game.events.push({ type: "reflect", x: shot.x, y: shot.y, z: shot.z });
  }
  return parried.length > 0;
}

function hitWall(game: Game, reach: number, hitSomethingElse: boolean) {
  const { player, level } = game;
  const wall = castRay(level, eyesOf(player), player.angle, player.pitch, reach);
  if (wall.surface === "nothing") return;

  const tile = tileAt(level, wall.tileX, wall.tileY);
  if (tile === "D") {
    breakDoor(game, wall.tileX, wall.tileY);
    return;
  }
  const metalDoor = level.metalDoors.find(({ tiles }) => {
    return tiles.some(({ x, y }) => x === wall.tileX && y === wall.tileY);
  });
  if (metalDoor) game.events.push({ type: "metalDoorHit", number: metalDoor.number });
  if (hitSomethingElse) return;
  game.events.push({ type: "clang", ...pointAhead(game, wall.distance) });
  makeNoise(game, player, LOUDNESS.bladeOnWall);
}
