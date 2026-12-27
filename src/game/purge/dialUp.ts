/* Dial-Up: tall, blind, and it hears everything. It walks to the last sound it heard and destroys
   whatever is standing there, robots included. Light doesn't matter to it. Being quiet does. */

import { DIAL_UP } from "./config";
import { hurtInternNear } from "./intern";
import { damagePlayer, damageRobot, pushPlayer } from "./damage";
import { angleTo, countStepsTo, distanceBetween, followSteps } from "./geometry";
import { applyPush, updateRobotHeight, walkSafely } from "./robotBody";
import type { Game, Point, Robot } from "./types";

/* The route to the sound it is following. Only made again when it hears something new. */
const routes = new WeakMap<Robot, Int16Array>();

/* Called for every sound in the game. Its hearing is much better than anybody else's. */
export function dialUpHears(game: Game, robot: Robot, source: Point, loudness: number) {
  const isOffline = robot.stunTime > 0;
  if (isOffline || distanceBetween(robot, source) > loudness * DIAL_UP.hearing) return;
  goTowards(game, robot, source);
}

function goTowards(game: Game, robot: Robot, source: Point) {
  const wasCalm = robot.patrolGoal === null;
  robot.awareness = "hunting";
  robot.patrolGoal = { x: source.x, y: source.y };
  robot.restTime = DIAL_UP.listenTime;
  routes.set(robot, countStepsTo(game.level, source));
  if (!wasCalm) return;
  /* It has to connect first. That's the player's chance to be somewhere else. */
  robot.windup = DIAL_UP.screamTime;
  game.events.push({ type: "dialUpScreams", x: robot.x, y: robot.y });
}

export function updateDialUp(game: Game, robot: Robot, seconds: number) {
  applyPush(game, robot, seconds);
  updateRobotHeight(game, robot, seconds);
  robot.cooldown = Math.max(0, robot.cooldown - seconds);
  if (robot.stunTime > 0) {
    robot.stunTime -= seconds;
    return;
  }
  /* Woken by something that isn't a sound: an alarm, or a blade in its back. */
  const isWokenUp = robot.awareness === "hunting" && robot.patrolGoal === null;
  if (isWokenUp) goTowards(game, robot, game.player);
  hitEverythingInReach(game, robot);
  if (robot.windup > 0) {
    robot.windup -= seconds;
    return;
  }

  if (robot.awareness === "hunting") followSound(game, robot, seconds);
  else wander(game, robot, seconds);
}

function followSound(game: Game, robot: Robot, seconds: number) {
  const goal = robot.patrolGoal!;
  if (distanceBetween(robot, goal) > 0.4) {
    const route = routes.get(robot);
    const angle = route ? followSteps(game.level, route, robot, "closer") : null;
    robot.facing = angle ?? angleTo(robot, goal);
    const isStuck = walkSafely(game, robot, robot.facing, DIAL_UP.chaseSpeed * seconds);
    if (!isStuck) return;
  }
  /* It stands still and listens. Nothing? Then it wanders off. */
  robot.restTime -= seconds;
  if (robot.restTime > 0) return;
  robot.awareness = "patrol";
  robot.patrolGoal = null;
  robot.restTime = 0;
}

function wander(game: Game, robot: Robot, seconds: number) {
  robot.restTime -= seconds;
  if (robot.restTime <= 0) {
    robot.restTime = 2 + game.random() * 4;
    robot.facing = game.random() * Math.PI * 2;
  }
  const isBlocked = walkSafely(game, robot, robot.facing, DIAL_UP.wanderSpeed * seconds);
  if (isBlocked) robot.restTime = 0;
}

/* It thinks that was it. Until it has dialled in again it doesn't hear anything, and the player should be gone
   by then. */
function loseConnection(game: Game, robot: Robot) {
  robot.stunTime = DIAL_UP.offlineFor;
  robot.awareness = "patrol";
  robot.patrolGoal = null;
  game.events.push({ type: "dialUpHangsUp", x: robot.x, y: robot.y });
}

function hitEverythingInReach(game: Game, robot: Robot) {
  if (robot.cooldown > 0) return;
  if (robot.awareness === "hunting") hurtInternNear(game, robot, DIAL_UP.reach);
  const { player } = game;
  const isInReach = (target: Point & { z: number }) =>
    distanceBetween(robot, target) < DIAL_UP.reach && Math.abs(target.z - robot.z) < 1.1;

  if (isInReach(player)) {
    robot.cooldown = DIAL_UP.cooldown;
    damagePlayer(game, DIAL_UP.damage, robot, "Dial-Up. you were too loud");
    pushPlayer(game, angleTo(robot, player), 12);
    loseConnection(game, robot);
    return;
  }
  const victim = game.robots.find((other) => {
    const isEnemy = other !== robot && other.health > 0 && other.kind !== "night";
    return isEnemy && other.awareness === "hunting" && isInReach(other);
  });
  if (!victim || robot.awareness !== "hunting") return;
  robot.cooldown = DIAL_UP.cooldown / 2;
  damageRobot(game, victim, DIAL_UP.robotDamage, "dialup", robot, 6);
}
