/* Robots that bite: the Cable Crawler from the vents, and packs of computer mice. */

import { damagePlayer } from "./damage";
import { floorAt } from "./level";
import { angleToChase, scaleDamage, walk, type View } from "./robotActions";
import { robotCentre } from "./robotBody";
import { isFreeFalling } from "./shaft";
import { isLitByTorch } from "./torch";
import type { Game, Robot } from "./types";

const CRAWLER = {
  biteReach: 0.75,
  stopsWithin: 0.42,
  biteDamage: 9,
  biteCooldown: 0.9,
  leapDistance: 2.6,
  leapWindup: 0.45,
  leapSpeed: 7.5,
  leapHeight: 2.6,
  /* It doesn't come closer than this while the flashlight is on it. */
  lightDistance: 1.7,
};
const MOUSE = { biteReach: 0.5, biteDamage: 4, biteCooldown: 0.8, zigzag: 0.7 };

function canBite(game: Game, robot: Robot, view: View, reach: number): boolean {
  const isSameHeight = Math.abs(robot.z - game.player.z) < 0.75;
  return view.distance < reach && isSameHeight && robot.cooldown <= 0;
}

function bite(game: Game, robot: Robot, damage: number, killer: string) {
  damagePlayer(game, scaleDamage(game, damage), robot, killer);
  game.events.push({ type: "bite", x: robot.x, y: robot.y });
}

/* Runs at the player and leaps. It hates light: when the flashlight is on it, it circles around to
   the player's back instead. */
export function updateCrawler(game: Game, robot: Robot, view: View, seconds: number) {
  if (canBite(game, robot, view, CRAWLER.biteReach)) {
    bite(game, robot, CRAWLER.biteDamage, "a Cable Crawler");
    robot.cooldown = CRAWLER.biteCooldown;
    return;
  }
  if (robot.windup > 0) {
    robot.windup -= seconds;
    if (robot.windup <= 0) leap(robot, view.angle);
    return;
  }

  const isInLight = isLitByTorch(game, robotCentre(robot));
  if (isInLight && view.distance > CRAWLER.lightDistance) {
    const hitWall = walk(game, robot, view.angle + robot.strafeSide * 1.35, seconds);
    if (hitWall) robot.strafeSide = robot.strafeSide === 1 ? -1 : 1;
    return;
  }
  const isOnGround = robot.z < floorAt(game.level, robot.x, robot.y) + 0.25;
  const isInRange = view.canSee && view.distance < CRAWLER.leapDistance;
  const canLeap = (isOnGround || isFreeFalling(game)) && isInRange && robot.cooldown <= 0;
  if (canLeap && view.distance > CRAWLER.biteReach) {
    robot.windup = CRAWLER.leapWindup;
    return;
  }
  /* At the ankles, and not in them. */
  if (view.distance > CRAWLER.stopsWithin) walk(game, robot, angleToChase(game, robot, view), seconds);
}

function leap(robot: Robot, angle: number) {
  robot.pushX = Math.cos(angle) * CRAWLER.leapSpeed;
  robot.pushY = Math.sin(angle) * CRAWLER.leapSpeed;
  robot.speedZ = CRAWLER.leapHeight;
}

/* Small, fast and never alone. Runs in a zigzag. */
export function updateMouse(game: Game, robot: Robot, view: View, seconds: number) {
  if (canBite(game, robot, view, MOUSE.biteReach)) {
    bite(game, robot, MOUSE.biteDamage, "a computer mouse. a MOUSE");
    robot.cooldown = MOUSE.biteCooldown;
    return;
  }
  const route = angleToChase(game, robot, view);
  if (route === null) return;
  const isClose = view.distance < 1;
  const zigzag = isClose ? 0 : Math.sin(robot.age * 7) * MOUSE.zigzag;
  walk(game, robot, route + zigzag, seconds);
}
