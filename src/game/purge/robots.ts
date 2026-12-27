/* What each robot does once it has noticed the player. */

import { stopHunting, updateUnawareRobot } from "./awareness";
import { updateCrawler, updateMouse } from "./biters";
import { AWARENESS, ROBOTS, delayMultiplier } from "./config";
import { updateCaller, updateKettle, updateRadiator } from "./coldRobots";
import { LUNCH } from "./canteenConfig";
import { updateCopy } from "./copies";
import { mutter, updateDayShift } from "./dayShift";
import { updateDialUp } from "./dialUp";
import { damagePlayer, explode, pushPlayer } from "./damage";
import {
  angleTo,
  distanceBetween,
  followSteps,
  hasLineOfSight,
} from "./geometry";
import { updateHeapBody } from "./heap";
import { searchForHidden } from "./hiding";
import { updateIce } from "./iceWall";
import { updateLunch } from "./lunch";
import { updateNexus } from "./nexus";
import { updateNightShift } from "./nightShift";
import {
  turnFirewall,
  updateFirewall,
  updateProjector,
  updateVending,
} from "./officeRobots";
import { updateOff } from "./off";
import { chestOf } from "./player";
import { angleToChase, scaleDamage, shoot, walk, type View } from "./robotActions";
import { applyPush, moveRobot, robotCentre, updateRobotHeight } from "./robotBody";
import { heardFrom, placeSeenFrom } from "./seam";
import { updateAuger, updatePlow } from "./snowRobots";
import { isArena } from "./spawn";
import { huntAsYesterday, repeatYesterday } from "./yesterday";
import { hasStopped } from "./peace";
import type { Game, Robot, RobotKind } from "./types";
import { updateOnHold } from "./onHold";
import { updateRoot } from "./root";
import { minePlace } from "./wings";

const SIGHT_RANGE = 16;

/* On the way back up. */
function standAround(game: Game, robot: Robot, seconds: number) {
  applyPush(game, robot, seconds);
  updateRobotHeight(game, robot, seconds);
  if (robot.kind === "dayshift") mutter(game, robot, seconds);
  if (robot.kind === "onhold") updateOnHold(game, robot, seconds);
}

export function updateRobot(game: Game, robot: Robot, seconds: number) {
  robot.age += seconds;
  robot.hurtTime = Math.max(0, robot.hurtTime - seconds);
  if (hasStopped(game, robot)) {
    standAround(game, robot, seconds);
    return;
  }
  if (robot.kind === "night") {
    updateNightShift(game, robot, seconds);
    return;
  }
  if (robot.kind === "off") {
    updateOff(game, robot, seconds);
    return;
  }
  if (robot.kind === "ice") {
    updateIce(game, robot, seconds);
    return;
  }
  /* stuckLift.ts moves this one. */
  if (robot.kind === "roof") return;
  if (robot.kind === "heap") {
    updateHeapBody(game, robot, seconds);
    return;
  }
  if (robot.kind === "dialup") {
    updateDialUp(game, robot, seconds);
    return;
  }
  if (robot.kind === "nexus") {
    applyPush(game, robot, seconds);
    updateRobotHeight(game, robot, seconds);
    if (robot.stunTime > 0) robot.stunTime -= seconds;
    else updateNexus(game, robot, seconds);
    return;
  }
  if (robot.kind === "root") {
    applyPush(game, robot, seconds);
    updateRobotHeight(game, robot, seconds);
    updateRoot(game, robot, seconds);
    return;
  }
  if (robot.kind === "onhold") {
    applyPush(game, robot, seconds);
    updateOnHold(game, robot, seconds);
    return;
  }
  const isRepeating = robot.kind === "echo" && robot.awareness !== "hunting";
  if (isRepeating) {
    if (game.special !== "quiet") repeatYesterday(game, robot, seconds);
    return;
  }

  applyPush(game, robot, seconds);
  updateRobotHeight(game, robot, seconds);
  const canRise = robot.kind === "dayshift" || robot.kind === "lunch";
  const isGettingUp = canRise && robot.risesUntil > game.time;
  if (isGettingUp) return;
  if (robot.awareness !== "hunting") {
    if (robot.kind === "dayshift") mutter(game, robot, seconds);
    if (robot.isAtWindow) return;
    const { walked } = robot;
    updateUnawareRobot(game, robot, seconds);
    if (!canRise) return;
    if (robot.kind === "dayshift") minePlace(game, robot);
    if (robot.walked > walked) makeStepSounds(game, robot, seconds);
    return;
  }

  const player = placeSeenFrom(game.level, robot, game.player);
  const distance = distanceBetween(robot, player);
  const angle = angleTo(robot, player);
  if (robot.kind === "firewall") turnFirewall(robot, angle, seconds);
  /* A snowplow turns by itself, and slowly. */
  else if (robot.kind !== "plow") robot.facing = angle;
  if (robot.stunTime > 0) {
    robot.stunTime -= seconds;
    return;
  }

  /* It has its hands full, see updateGrab(). */
  if (game.grab?.robotId === robot.id) return;

  const eyes = robotCentre(robot);
  const isInRange = distance < SIGHT_RANGE;
  const canSee = isInRange && hasLineOfSight(game.level, eyes, chestOf(game.player));
  robot.cooldown -= seconds;
  const { walked } = robot;
  if (searchForHidden(game, robot, { distance, angle, canSee }, seconds)) {
    if (robot.walked > walked) makeStepSounds(game, robot, seconds);
    return;
  }
  robot.lostFor = canSee ? 0 : robot.lostFor + seconds;
  if (hasLostPlayer(game, robot, distance)) {
    stopHunting(game, robot);
    return;
  }
  const { x, y } = robot;
  hunt(game, robot, { distance, angle, canSee }, seconds);
  const hasMoved = Math.hypot(robot.x - x, robot.y - y) > 0.001;
  if (hasMoved) makeStepSounds(game, robot, seconds);
}

/* Robots that can't be seen in the dark can at least be heard. */
const STEP_SOUND_RANGE = 9;
const ENGINE_SOUND_RANGE = 15;
const STEP_INTERVALS: Partial<Record<RobotKind, number>> = {
  dayshift: 0.36,
  lunch: 0.81,
  sweeper: 0.5,
  walker: 0.55,
  crawler: 0.16,
  mouse: 0.6,
  firewall: 0.6,
  echo: 0.34,
  auger: 0.22,
  plow: 0.3,
  kettle: 0.24,
  radiator: 0.5,
};

function makeStepSounds(game: Game, robot: Robot, seconds: number) {
  const interval = STEP_INTERVALS[robot.kind];
  const range = robot.kind === "plow" ? ENGINE_SOUND_RANGE : STEP_SOUND_RANGE;
  const { distance } = heardFrom(game.level, game.player, robot);
  if (!interval || distance > range) return;
  const steps = Math.floor(robot.age / interval);
  const stepsBefore = Math.floor((robot.age - seconds) / interval);
  if (steps === stepsBefore) return;
  game.events.push({ type: "robotMoves", kind: robot.kind, x: robot.x, y: robot.y });
}

function hasLostPlayer(game: Game, robot: Robot, distance: number): boolean {
  if (isArena(game) || robot.kind === "echo") return false;
  const { givesUpAfter, givesUpBeyond } = robot.kind === "lunch" ? LUNCH : AWARENESS;
  return robot.lostFor > givesUpAfter && distance > givesUpBeyond;
}

function hunt(game: Game, robot: Robot, view: View, seconds: number) {
  switch (robot.kind) {
    case "dayshift":
      return updateDayShift(game, robot, view, seconds);
    case "lunch":
      return updateLunch(game, robot, view, seconds);
    case "copy":
      return updateCopy(game, robot, view, seconds);
    case "sweeper":
      return updateSweeper(game, robot, view, seconds);
    case "drone":
      return updateDrone(game, robot, view, seconds);
    case "walker":
      return updateWalker(game, robot, view, seconds);
    case "printer":
      return updatePrinter(game, robot, view, seconds);
    case "courier":
      return updateCourier(game, robot, view, seconds);
    case "crawler":
      return updateCrawler(game, robot, view, seconds);
    case "mouse":
      return updateMouse(game, robot, view, seconds);
    case "vending":
      return updateVending(game, robot, view, seconds);
    case "firewall":
      return updateFirewall(game, robot, view, seconds);
    case "projector":
      return updateProjector(game, robot, view, seconds);
    case "echo":
      return huntAsYesterday(game, robot, view, seconds);
    case "auger":
      return updateAuger(game, robot, view, seconds);
    case "plow":
      return updatePlow(game, robot, view, seconds);
    case "caller":
      return updateCaller(game, robot, view, seconds);
    case "kettle":
      return updateKettle(game, robot, view, seconds);
    case "radiator":
      return updateRadiator(game, robot, view, seconds);
  }
}

/* Runs at the player, beeps when it's close, then blows up. */
function updateSweeper(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.windup > 0) {
    robot.windup -= seconds;
    if (robot.windup <= 0) {
      robot.health = 0;
      explode(game, robotCentre(robot), 1.7, scaleDamage(game, 24), true);
    }
    return;
  }
  const isSameHeight = Math.abs(robot.z - game.player.z) < 1;
  if (view.distance < 1.05 && isSameHeight) {
    robot.windup = 0.5;
    game.events.push({ type: "sweeperBeeps", x: robot.x, y: robot.y });
    return;
  }
  walk(game, robot, angleToChase(game, robot, view), seconds);
}

/* Circles the player and shoots. */
function updateDrone(game: Game, robot: Robot, view: View, seconds: number) {
  const delay = delayMultiplier(game.floor);
  if (robot.windup > 0) {
    robot.windup -= seconds;
    if (robot.windup <= 0) {
      shoot(game, robot, "bolt", view.angle, { speed: 7.5, damage: 10, radius: 0.1 });
      game.events.push({ type: "robotShoots", kind: "drone", x: robot.x, y: robot.y });
      robot.cooldown = (1.1 + game.random() * 0.9) * delay;
      if (game.random() < 0.5) turnAround(robot);
    }
    return;
  }
  if (view.canSee && robot.cooldown <= 0 && view.distance < 12) {
    robot.windup = 0.42 * delay;
    return;
  }

  const hitWall = walk(game, robot, droneAngle(game, robot, view), seconds);
  if (hitWall) turnAround(robot);
}

function turnAround(robot: Robot) {
  robot.strafeSide = robot.strafeSide === 1 ? -1 : 1;
}

function droneAngle(game: Game, robot: Robot, view: View): number | null {
  if (!view.canSee) return angleToChase(game, robot, view);
  if (view.distance > 5) return view.angle + robot.strafeSide * 0.6;
  if (view.distance < 2.6) return view.angle + Math.PI + robot.strafeSide * 0.5;
  return view.angle + (robot.strafeSide * Math.PI) / 2;
}

/* Slow and tough. Throws slabs from afar and stomps up close. */
function updateWalker(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.windup > 0) {
    robot.windup -= seconds;
    if (robot.windup <= 0) {
      for (const spread of [-0.22, 0, 0.22]) {
        const slab = { speed: 6, damage: 15, radius: 0.16 };
        shoot(game, robot, "slab", view.angle + spread, slab);
      }
      game.events.push({ type: "robotShoots", kind: "walker", x: robot.x, y: robot.y });
      robot.cooldown = 2.2 * delayMultiplier(game.floor);
    }
    return;
  }

  const isSameHeight = Math.abs(robot.z - game.player.z) < 0.8;
  const canStomp = view.distance < 0.95 && isSameHeight && robot.cooldown <= 0.8;
  if (canStomp) {
    damagePlayer(game, scaleDamage(game, 18), robot, "a Rack Walker standing on you");
    pushPlayer(game, view.angle, 9);
    robot.cooldown = 1.4;
    return;
  }
  const canThrow = view.canSee && robot.cooldown <= 0 && view.distance > 1.6;
  if (canThrow) {
    robot.windup = 0.6;
    return;
  }
  walk(game, robot, angleToChase(game, robot, view), seconds);
}

/* Never moves. Fires bursts of paper. */
function updatePrinter(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.shotsLeft === 0) {
    if (view.canSee && robot.cooldown <= 0) {
      robot.shotsLeft = 6;
      robot.windup = 0.6;
    }
    return;
  }

  robot.windup -= seconds;
  if (robot.windup > 0) return;
  const spread = (game.random() - 0.5) * 0.22;
  shoot(game, robot, "paper", view.angle + spread, { speed: 8.5, damage: 5, radius: 0.09 });
  game.events.push({ type: "robotShoots", kind: "printer", x: robot.x, y: robot.y });
  robot.windup = 0.15;
  robot.shotsLeft--;
  if (robot.shotsLeft === 0) {
    robot.windup = 0;
    robot.cooldown = 2.2 + game.random();
  }
}

/* Carries supplies and runs away. */
function updateCourier(game: Game, robot: Robot, view: View, seconds: number) {
  if (view.distance > 11) return;
  walk(game, robot, followSteps(game.level, game.stepsToPlayer, robot, "further"), seconds);
}

/* Keeps robots from standing inside each other. */
export function separateRobots(game: Game) {
  for (let first = 0; first < game.robots.length; first++) {
    for (let second = first + 1; second < game.robots.length; second++) {
      separatePair(game, game.robots[first], game.robots[second]);
    }
  }
}

function separatePair(game: Game, first: Robot, second: Robot) {
  const distance = distanceBetween(first, second);
  const firstRadius = ROBOTS[first.kind].radius;
  const secondRadius = ROBOTS[second.kind].radius;
  const overlap = firstRadius + secondRadius - distance;
  const isSameHeight = Math.abs(first.z - second.z) < 0.8;
  if (overlap <= 0 || distance < 1e-6 || !isSameHeight) return;

  const angle = angleTo(first, second);
  if (canBePushed(first)) moveRobot(game, first, angle + Math.PI, overlap / 2);
  if (canBePushed(second)) moveRobot(game, second, angle, overlap / 2);
}

export function canBePushed(robot: Robot): boolean {
  const isFurniture = robot.kind === "walker" || robot.kind === "radiator";
  if (isFurniture) return robot.awareness !== "asleep";
  const isFixed = ROBOTS[robot.kind].speed === 0;
  return !isFixed && !["nexus", "night", "ice", "off", "heap"].includes(robot.kind);
}
