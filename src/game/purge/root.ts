/* How ROOT finds somebody. It can't see and it can't hear. It feels where light comes from, and it wants it: it
   stands under the violet lamps of the greenhouse until something brighter comes by, like a flashlight. Whoever
   switches that off is gone. So the safest way past it is the dark, on a floor that is full of holes. */

import { damagePlayer, pushPlayer } from "./damage";
import { hurtInternNear } from "./intern";
import {
  angleDifference,
  angleTo,
  countStepsTo,
  distanceBetween,
  followSteps,
  hasLineOfSight,
  normalizeAngle,
} from "./geometry";
import { eyesOf } from "./player";
import { ROOT } from "./rootConfig";
import { scaleDamage } from "./robotActions";
import { moveRobot, robotCentre } from "./robotBody";
import { createRobot } from "./spawn";
import { seenFromStorey, storeyOf } from "./storeys";
import { isTorchWorking } from "./torch";
import type { Game, Growth, HitMethod, Point, Robot, RootState } from "./types";

/* ---------- where it stands ---------- */

/* Beside the benches with the seedlings, one on every storey as long as there are enough of them. */
export function plantRoots(game: Game) {
  const { level, props } = game;
  const benches = props.filter(({ kind }) => kind === "growBench");
  const used = new Set<number>();
  for (const bench of benches) {
    if (used.size >= ROOT.count) return;
    const storey = storeyOf(level, bench);
    if (used.has(storey)) continue;
    used.add(storey);
    const angle = bench.angle ?? 0;
    const home = { x: bench.x + Math.cos(angle) * 0.95, y: bench.y + Math.sin(angle) * 0.95 };
    const robot = createRobot(game, "root", home, "patrol");
    robot.facing = angle + Math.PI;
    robot.growth = { state: "basking", time: 0, home, light: null, litAt: -Infinity, walkedAt: -Infinity };
    game.robots.push(robot);
  }
}

function change(growth: Growth, state: RootState) {
  Object.assign(growth, { state, time: 0 });
}

/* ---------- every step ---------- */

export function updateRoot(game: Game, robot: Robot, seconds: number) {
  const growth = robot.growth!;
  growth.time += seconds;
  robot.cooldown -= seconds;
  if (robot.stunTime > 0) {
    robot.stunTime -= seconds;
    return;
  }
  if (robot.windup > 0) {
    embrace(game, robot, seconds);
    return;
  }
  lookForLight(game, robot, growth);
  if (growth.state === "coming") come(game, robot, growth, seconds);
  if (growth.state === "searching") search(robot, growth, seconds);
  if (growth.state === "going") goHome(game, robot, growth, seconds);
}

/* The flashlight counts from wherever it can be seen. The player only counts when they walk right into it. */
function lookForLight(game: Game, robot: Robot, growth: Growth) {
  const { player, level, time } = game;
  const place = seenFromStorey(level, robotCentre(robot), eyesOf(player));
  const distance = distanceBetween(robot, place);
  const isTouched = distance < ROOT.feelsWithin && Math.abs(robot.z - player.z) < 1 && !game.hiding;
  const isShining = isTorchWorking(game) && !game.hiding && distance < ROOT.findsLightWithin;
  const isLit = isShining && hasLineOfSight(level, robotCentre(robot), eyesOf(player));
  if (!isLit && !isTouched) return;
  noticeLight(game, robot, growth, player);
  growth.litAt = time;
}

function noticeLight(game: Game, robot: Robot, growth: Growth, { x, y }: Point) {
  growth.light = { x, y };
  if (growth.state === "coming") return;
  change(growth, "coming");
  robot.awareness = "hunting";
  game.events.push({ type: "rootTurns", x: robot.x, y: robot.y });
}

/* A shot can be seen through the whole room. Called for every one of them. */
export function seesFlash(game: Game) {
  const { player, level } = game;
  for (const robot of game.robots) {
    if (!robot.growth || robot.health <= 0) continue;
    if (distanceBetween(robot, player) > ROOT.findsFlashWithin) continue;
    if (!hasLineOfSight(level, robotCentre(robot), eyesOf(player))) continue;
    robot.growth.litAt = game.time;
    noticeLight(game, robot, robot.growth, player);
  }
}

/* ---------- walking ---------- */

const routes = new WeakMap<Robot, { goal: Point; madeAt: number; steps: Int16Array }>();
const ROUTE_LIFETIME = 0.6;

function routeTo(game: Game, robot: Robot, goal: Point): number | null {
  const known = routes.get(robot);
  const isFresh = known && distanceBetween(known.goal, goal) < 1 && game.time - known.madeAt < ROUTE_LIFETIME;
  const steps = isFresh ? known.steps : countStepsTo(game.level, goal);
  if (!isFresh) routes.set(robot, { goal: { ...goal }, madeAt: game.time, steps });
  return followSteps(game.level, steps, robot, "closer");
}

/* Returns how far away the goal still is. */
function walkTo(game: Game, robot: Robot, goal: Point, speed: number, seconds: number): number {
  const distance = distanceBetween(robot, goal);
  const isStraight = distance < 2.2 && hasLineOfSight(game.level, robotCentre(robot), { ...goal, z: robot.z + 0.5 });
  const angle = isStraight ? angleTo(robot, goal) : (routeTo(game, robot, goal) ?? angleTo(robot, goal));
  turnTo(robot, angle, seconds);
  const inStep = 0.45 + 1.1 * Math.sin(robot.age * ROOT.stepsPerSecond * Math.PI) ** 2;
  moveRobot(game, robot, angle, Math.min(distance, speed * inStep * seconds));
  robot.growth!.walkedAt = game.time;
  const steps = (age: number) => Math.floor(age * ROOT.stepsPerSecond);
  if (steps(robot.age) !== steps(robot.age - seconds)) {
    game.events.push({ type: "robotMoves", kind: "root", x: robot.x, y: robot.y });
  }
  return distanceBetween(robot, goal);
}

function turnTo(robot: Robot, angle: number, seconds: number) {
  const most = ROOT.turns * seconds;
  const turn = normalizeAngle(angle - robot.facing);
  robot.facing = normalizeAngle(robot.facing + Math.max(-most, Math.min(most, turn)));
}

function come(game: Game, robot: Robot, growth: Growth, seconds: number) {
  const { player, time } = game;
  const isDark = time - growth.litAt > ROOT.remembersFor;
  const isClose = distanceBetween(robot, player) < ROOT.swingsWithin && Math.abs(robot.z - player.z) < 0.8;
  const angle = angleTo(robot, player);
  if (isClose && !isDark) turnTo(robot, angle, seconds);
  const isInFront = angleDifference(angle, robot.facing) < 0.8;
  if (isClose && !isDark && isInFront && robot.cooldown <= 0) {
    robot.windup = ROOT.windup;
    game.events.push({ type: "rootReaches", x: robot.x, y: robot.y });
    return;
  }
  if (isClose && !isDark) return;
  const left = walkTo(game, robot, growth.light!, ROOT.speed, seconds);
  if (isDark && (left < 0.5 || growth.time > 14)) change(growth, "searching");
}

/* It was here a moment ago. */
function search(robot: Robot, growth: Growth, seconds: number) {
  robot.facing = normalizeAngle(robot.facing + Math.sin(growth.time * 1.4) * seconds * 1.6);
  if (growth.time < ROOT.searchesFor) return;
  change(growth, "going");
  robot.awareness = "patrol";
}

function goHome(game: Game, robot: Robot, growth: Growth, seconds: number) {
  if (walkTo(game, robot, growth.home, ROOT.speedHome, seconds) < 0.3) change(growth, "basking");
}

/* ---------- what it does with the light ---------- */

/* Both arms around whoever holds it, and then it drinks. */
function embrace(game: Game, robot: Robot, seconds: number) {
  const { player } = game;
  robot.windup -= seconds;
  if (robot.windup > 0) return;
  robot.cooldown = ROOT.pause;
  hurtInternNear(game, robot, ROOT.reach);
  const angle = angleTo(robot, player);
  const isInFront = angleDifference(angle, robot.facing) < 1.2;
  const isInReach = distanceBetween(robot, player) < ROOT.reach && Math.abs(robot.z - player.z) < 0.8;
  if (!isInFront || !isInReach) return;
  player.battery = Math.max(0, player.battery - ROOT.drinks);
  player.torchOn = false;
  game.events.push({ type: "rootDrinks", x: robot.x, y: robot.y });
  damagePlayer(game, scaleDamage(game, ROOT.damage), robot, "ROOT. it had access to everything");
  pushPlayer(game, angle, ROOT.push);
  /* It's dark now, so it has no idea where the player is. */
  robot.growth!.litAt = -Infinity;
}

export function damageToRoot(damage: number, method: HitMethod): number {
  if (method === "staple") return damage * ROOT.staples;
  return method === "shred" ? damage * ROOT.shreds : damage;
}

/* Whoever hits it has to be somewhere close by. */
export function rootIsHit(game: Game, robot: Robot) {
  robot.growth!.litAt = game.time;
  noticeLight(game, robot, robot.growth!, game.player);
}
