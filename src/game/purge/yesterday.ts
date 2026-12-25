/* Yesterday's You. On the floor where the last run ended, the level is the same as back then, and
   something walks around in it exactly like the player did. When it notices the player, or when it
   gets to the place where it died, it stops repeating and starts hunting. With the player's habits. */

import { startHunting } from "./awareness";
import { ACCURACY_IS_BAD, PLAYER, RECORDING, YESTERDAY } from "./config";
import { damagePlayer } from "./damage";
import { angleDifference, angleTo, distanceBetween, hasLineOfSight } from "./geometry";
import { chestOf, eyesOf } from "./player";
import { ACTIONS, type Habits, type RecordedStep } from "./recording";
import { angleToChase, shoot, walk, type View } from "./robotActions";
import { robotCentre } from "./robotBody";
import { createRobot, dropItem } from "./spawn";
import type { Game, Robot } from "./types";

/* It starts a few seconds after the player, in the same place. So: behind them. Nobody sees it
   appear out of nothing, unless they stand there staring for too long. */
export function updateYesterday(game: Game) {
  const { yesterday } = game;
  if (!yesterday || !game.isRepeatedLevel || game.hasMetYesterday) return;
  const secondsOnFloor = game.time - game.floorStartedAt;
  if (secondsOnFloor < YESTERDAY.delay) return;
  const [start] = yesterday.steps;
  if (secondsOnFloor < YESTERDAY.latest && isWatching(game, start)) return;

  game.hasMetYesterday = true;
  const robot = createRobot(game, "echo", start, "patrol");
  robot.age = 0;
  game.robots.push(robot);
  game.events.push({ type: "yesterdayAppears", line: describeHabit(yesterday.habits) });
}

function isWatching({ level, player }: Game, place: RecordedStep): boolean {
  if (distanceBetween(player, place) < YESTERDAY.keepsAway) return true;
  const isInView = angleDifference(angleTo(player, place), player.angle) < 0.9;
  const chest = { ...place, z: place.z + PLAYER.chestHeight };
  return isInView && hasLineOfSight(level, eyesOf(player), chest);
}

/* What ISW-Chan told the robots about the player. */
function describeHabit(habits: Habits): string {
  const side = habits.dashSide === 1 ? "right" : "left";
  if (habits.sneaking > 0.4) return "remember the last run? it does. it sneaks around, just like you.";
  if (habits.dashes >= 3) return `you always dash ${side}. i told them that.`;
  if (habits.jumps >= 10) return "it jumps for no reason. wonder where it learned that.";
  if (habits.accuracy > 0 && habits.accuracy < ACCURACY_IS_BAD) {
    return "it has your aim. so you'll probably live.";
  }
  return "somebody's walking around down here. they look familiar.";
}

/* ---------- repeating the last run ---------- */

export function repeatYesterday(game: Game, robot: Robot, seconds: number) {
  const { steps } = game.yesterday!;
  /* age counts the seconds since it appeared. */
  const position = robot.age / RECORDING.interval;
  const index = Math.floor(position);
  if (index >= steps.length - 1) {
    waitWhereItDied(game, robot, seconds);
    return;
  }
  moveBetween(robot, steps[index], steps[index + 1], position - index);
  const stepsBefore = Math.floor((robot.age - seconds) / RECORDING.interval);
  const isNewStep = index !== stepsBefore;
  if (isNewStep && steps[index].actions & ACTIONS.attack) swingAtNothing(game, robot);
  if (canSeePlayer(game, robot)) startHunting(game, robot);
}

function moveBetween(robot: Robot, from: RecordedStep, to: RecordedStep, share: number) {
  robot.x = from.x + (to.x - from.x) * share;
  robot.y = from.y + (to.y - from.y) * share;
  robot.z = from.z + (to.z - from.z) * share;
  robot.speedZ = 0;
  robot.facing = from.angle;
}

/* It still fights the robots that were there back then. Standing next to it is a bad idea. */
function swingAtNothing(game: Game, robot: Robot) {
  game.events.push({ type: "robotShoots", kind: "echo", x: robot.x, y: robot.y });
  const isClose = distanceBetween(robot, game.player) < YESTERDAY.reach;
  if (isClose) damagePlayer(game, YESTERDAY.bladeDamage, robot, "you. yesterday");
}

function waitWhereItDied(game: Game, robot: Robot, seconds: number) {
  robot.actionTime += seconds;
  if (robot.actionTime > YESTERDAY.waitTime) startHunting(game, robot);
}

function canSeePlayer(game: Game, robot: Robot): boolean {
  const { player } = game;
  const distance = distanceBetween(robot, player);
  if (distance > YESTERDAY.sightRange || (player.crouching && distance > 2)) return false;
  if (angleDifference(angleTo(robot, player), robot.facing) > 0.9) return false;
  return hasLineOfSight(game.level, robotCentre(robot), chestOf(player));
}

/* ---------- hunting ---------- */

export function huntAsYesterday(game: Game, robot: Robot, view: View, seconds: number) {
  const habits = game.yesterday?.habits;
  const dashSide = habits?.dashSide ?? 1;
  const usesBlade = !habits || habits.favouriteWeapon === "cutter";

  robot.actionTime -= seconds;
  if (robot.actionTime <= 0 && view.canSee) {
    dash(game, robot, view.angle + (dashSide * Math.PI) / 2);
    return;
  }
  if (robot.windup > 0) {
    robot.windup -= seconds;
    if (robot.windup <= 0) attack(game, robot, view, usesBlade);
    return;
  }
  const range = usesBlade ? YESTERDAY.reach : YESTERDAY.shootingRange;
  if (view.canSee && view.distance < range && robot.cooldown <= 0) {
    robot.windup = usesBlade ? 0.22 : 0.3;
    return;
  }
  walk(game, robot, walkingAngle(game, robot, view, usesBlade), seconds);
}

function dash(game: Game, robot: Robot, angle: number) {
  robot.actionTime = YESTERDAY.dashPause + game.random() * YESTERDAY.dashPause;
  robot.pushX = Math.cos(angle) * YESTERDAY.dashSpeed;
  robot.pushY = Math.sin(angle) * YESTERDAY.dashSpeed;
  game.events.push({ type: "robotShoots", kind: "echo", x: robot.x, y: robot.y });
}

function attack(game: Game, robot: Robot, view: View, usesBlade: boolean) {
  game.events.push({ type: "robotShoots", kind: "echo", x: robot.x, y: robot.y });
  if (usesBlade) {
    robot.cooldown = 0.7;
    const isSameHeight = Math.abs(robot.z - game.player.z) < 1;
    const isHit = view.distance < YESTERDAY.reach && isSameHeight;
    if (isHit) damagePlayer(game, YESTERDAY.bladeDamage, robot, "you. yesterday");
    return;
  }
  robot.shotsLeft = robot.shotsLeft > 0 ? robot.shotsLeft - 1 : YESTERDAY.shotsPerBurst - 1;
  robot.cooldown = robot.shotsLeft > 0 ? 0 : 1.3;
  const spread = (game.random() - 0.5) * 0.12;
  shoot(game, robot, "staple", view.angle + spread, { speed: 13, damage: 6, radius: 0.07 });
}

/* Straight at the player with the blade. With a gun it circles them, like everybody does. */
function walkingAngle(game: Game, robot: Robot, view: View, usesBlade: boolean): number | null {
  if (!view.canSee || usesBlade) return angleToChase(game, robot, view);
  if (view.distance < 3) return view.angle + Math.PI;
  return view.angle + robot.strafeSide * 1.3;
}

/* It carried everything the player had. */
export function dropYesterdaysThings(game: Game, robot: Robot) {
  const { yesterday } = game;
  const boxes = Math.min(3, Math.ceil((yesterday?.staples ?? 0) / 18));
  for (let count = 0; count < boxes; count++) {
    dropItem(game, "staples", { x: robot.x + count * 0.2, y: robot.y });
  }
  if ((yesterday?.toner ?? 0) > 0) dropItem(game, "toner", { x: robot.x, y: robot.y + 0.2 });
  dropItem(game, "heal", { x: robot.x - 0.2, y: robot.y });
  dropItem(game, "heal", { x: robot.x, y: robot.y - 0.2 });
  dropItem(game, "plate", { x: robot.x - 0.2, y: robot.y - 0.2 });
}
