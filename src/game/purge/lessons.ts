/* What the robots do with their notes (notes.ts). Every lesson is an answer to one habit, and every
   answer stops working when the player does something else. */

import { LESSON } from "./config";
import { angleDifference, angleTo, distanceBetween, normalizeAngle } from "./geometry";
import { releaseHook } from "./hook";
import { isVoid } from "./level";
import { hasLearned } from "./notes";
import type { Game, GameEvent, Point, Robot, RobotKind } from "./types";

/* These can jump aside. The others are too heavy, or bolted to the floor. */
const QUICK_ROBOTS: RobotKind[] = ["sweeper", "drone", "crawler", "mouse", "firewall", "courier"];
const SHOOTERS: RobotKind[] = ["drone", "walker", "printer", "vending"];

const isHunting = (robot: Robot) => robot.awareness === "hunting" && robot.health > 0;
const isQuick = (robot: Robot) => QUICK_ROBOTS.includes(robot.kind) && robot.stunTime <= 0;

/* Called every step with what just happened. */
export function applyLessons(game: Game, newEvents: GameEvent[]) {
  if (game.special !== null || game.notes.learned.length === 0) return;
  const happened = (type: GameEvent["type"]) => newEvents.some((event) => event.type === type);
  if (hasLearned(game, "blade") && happened("swing")) stepBack(game);
  if (hasLearned(game, "guns")) jumpAside(game);
  if (hasLearned(game, "jump") && happened("landed")) shootAtLanding(game);
  if (hasLearned(game, "hook")) cutCable(game);
  if (hasLearned(game, "sneak")) lookBehind(game);
}

function move(game: Game, robot: Robot, angle: number, speed: number) {
  robot.pushX = Math.cos(angle) * speed;
  robot.pushY = Math.sin(angle) * speed;
  robot.dodgesAt = game.time + LESSON.dodgePause;
  game.events.push({ type: "robotDodges", x: robot.x, y: robot.y });
}

/* The first swing still hits. The second one hits air. */
function stepBack(game: Game) {
  const { player } = game;
  for (const robot of game.robots) {
    const canDodge = isHunting(robot) && isQuick(robot) && game.time > robot.dodgesAt;
    const isInReach = distanceBetween(robot, player) < LESSON.stepsBackWithin;
    const isInFront = angleDifference(angleTo(player, robot), player.angle) < 1;
    if (canDodge && isInReach && isInFront) {
      move(game, robot, angleTo(player, robot), LESSON.stepBackSpeed);
    }
  }
}

/* Out of the crosshair, always to the side they were already going. */
function jumpAside(game: Game) {
  const { player } = game;
  if (player.weapon === "cutter") return;
  for (const robot of game.robots) {
    const distance = distanceBetween(robot, player);
    const isInRange = distance > 2.5 && distance < 14;
    if (!isHunting(robot) || !isQuick(robot) || !isInRange || game.time < robot.dodgesAt) continue;
    const angle = angleTo(player, robot);
    const isAimedAt = angleDifference(angle, player.angle) < 0.05 + 0.3 / distance;
    if (isAimedAt) move(game, robot, angle + (robot.strafeSide * Math.PI) / 2, LESSON.sideSpeed);
  }
}

/* Whoever just landed stands still for a moment. */
function shootAtLanding(game: Game) {
  for (const robot of game.robots) {
    const isReady = isHunting(robot) && SHOOTERS.includes(robot.kind) && robot.windup <= 0;
    if (isReady && distanceBetween(robot, game.player) < 12) robot.cooldown = 0;
  }
}

/* Snip. But not above the void: somebody who falls in there leaves nothing to write about. */
function cutCable(game: Game) {
  const { player, level } = game;
  if (!player.hook || player.hook.age < LESSON.cutsCableAfter) return;
  if (isVoid(level, player.x, player.y)) return;
  const cutter = game.robots.find((robot) => {
    return isHunting(robot) && distanceBetween(robot, player) < LESSON.cutsCableWithin;
  });
  if (!cutter) return;
  releaseHook(game);
  player.hookCooldown = LESSON.cableIsCutFor;
  game.events.push({ type: "cableCut", x: cutter.x, y: cutter.y });
}

/* Robots on patrol suddenly turn around. */
function lookBehind(game: Game) {
  for (const robot of game.robots) {
    const isClose = distanceBetween(robot, game.player) < LESSON.looksBehindWithin;
    if (robot.awareness !== "patrol" || !isClose || game.time < robot.dodgesAt) continue;
    robot.dodgesAt = game.time + LESSON.lookPause * (0.7 + game.random() * 0.8);
    robot.facing = normalizeAngle(robot.facing + Math.PI);
    robot.patrolGoal = null;
    robot.restTime = LESSON.looksFor;
    game.events.push({ type: "robotDodges", x: robot.x, y: robot.y });
  }
}

/* ---------- lessons that change something elsewhere ---------- */

/* How far beside the player a shot has to go to hit them when it gets there. */
export function leadAngle(game: Game, from: Point, shotSpeed: number): number {
  if (!hasLearned(game, "dash") || game.special !== null) return 0;
  const { player } = game;
  const flightTime = Math.min(1, distanceBetween(from, player) / shotSpeed) * LESSON.leadShare;
  const later = {
    x: player.x + player.speedX * flightTime,
    y: player.y + player.speedY * flightTime,
  };
  const turn = normalizeAngle(angleTo(from, later) - angleTo(from, player));
  return Math.max(-LESSON.mostLead, Math.min(LESSON.mostLead, turn));
}

/* Every hit also costs battery. */
export function hurtTorch(game: Game) {
  if (!hasLearned(game, "light") || game.special !== null) return;
  const { player } = game;
  player.battery = Math.max(0, player.battery - LESSON.batteryPerHit);
}

/* They don't walk under a door that is coming down any more. */
export function waitsForDoor(game: Game, x: number, y: number): boolean {
  if (!hasLearned(game, "doors")) return false;
  const tileX = Math.floor(x);
  const tileY = Math.floor(y);
  return game.level.metalDoors.some(({ state, tiles }) => {
    return state === "closing" && tiles.some((tile) => tile.x === tileX && tile.y === tileY);
  });
}
