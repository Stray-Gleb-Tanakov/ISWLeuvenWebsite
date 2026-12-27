/* Somebody who called the helpdesk in 2019 and is still on hold. They sit, they listen, they look up, and when
   somebody cuts the line, they get up. They can only come as far as the cord of their phone, unless somebody is
   stupid enough to cut it. */

import { damagePlayer, pushPlayer } from "./damage";
import { hurtInternNear } from "./intern";
import { angleDifference, angleTo, distanceBetween, moveAtAngle, normalizeAngle } from "./geometry";
import { callersOn, changeState, cutLine, isAngry, sideOf } from "./helpdesk";
import { ON_HOLD } from "./helpdeskConfig";
import { IN_FRONT, WAITING_ROOM } from "./helpdeskPlan";
import { bodyOf } from "./player";
import { scaleDamage } from "./robotActions";
import { moveRobot } from "./robotBody";
import { ROBOTS } from "./config";
import { haveAllStopped } from "./peace";
import type { Call, Game, HitMethod, Point, Robot } from "./types";
import { isForgiven, isYourTurn } from "./yourTurn";

const TURNS_PER_SECOND = 2.4;

export function updateOnHold(game: Game, robot: Robot, seconds: number) {
  const call = robot.call!;
  if (robot.stunTime > 0) {
    robot.stunTime -= seconds;
    return;
  }
  call.time += seconds;
  if (call.state === "up" || call.state === "called") standInTheWay(game, robot);
  switch (call.state) {
    case "sitting":
      return mindTheGap(game, robot);
    case "listening":
      if (call.time > ON_HOLD.listensFor) changeState(robot, "sitting");
      return;
    case "staring":
      return stare(game, robot);
    case "rising":
      return standUp(game, robot);
    case "up":
      return comeCloser(game, robot, seconds);
    case "called":
      return waitAtDesk(game, robot, seconds);
    case "returning":
      return goBack(game, robot, seconds);
  }
}

/* ---------- on a chair ---------- */

/* Whoever hasn't pulled a number shouldn't stand that close. */
function mindTheGap(game: Game, robot: Robot) {
  const isWelcome = game.helpdesk?.hasTicket || isForgiven(game);
  if (isWelcome || game.hiding || robot.call!.time < 1) return;
  if (distanceBetween(robot, game.player) > ON_HOLD.personalSpace) return;
  changeState(robot, "listening");
  game.events.push({ type: "callerListens", x: robot.x, y: robot.y });
}

function stare(game: Game, robot: Robot) {
  const call = robot.call!;
  if (!isAngry(game)) {
    changeState(robot, "sitting");
    return;
  }
  if (call.time < call.waits) return;
  const isStanding = ({ call: other }: Robot) => other!.state === "rising" || other!.state === "up";
  const standing = callersOn(game, sideOf(robot)).filter(isStanding);
  const isCrowded = standing.length >= ON_HOLD.mostStanding || !canGetClose(game, robot);
  /* Every single one of them has something to say about that. */
  if (isCrowded && !(isYourTurn(game) && sideOf(robot) === "guests")) return;
  changeState(robot, "rising");
  game.events.push({ type: "callerRises", x: robot.x, y: robot.y });
}

/* There's no point in getting up for somebody who is much too far away. */
function canGetClose({ player }: Game, { call }: Robot): boolean {
  return distanceBetween(call!.socket, player) < ON_HOLD.cord + 3;
}

/* ---------- on two feet ---------- */

const inFrontOf = ({ x, y, angle }: Call["seat"], distance: number): Point => {
  return { x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance };
};

/* Away from the chair, or it could never leave it. */
function standUp(game: Game, robot: Robot) {
  const { seat, time } = robot.call!;
  const share = Math.min(1, time / ON_HOLD.riseTime);
  Object.assign(robot, inFrontOf(seat, ON_HOLD.toFeet * share));
  if (share < 1) return;
  changeState(robot, robot.call!.isNext ? "called" : "up");
  standInTheWay(game, robot);
}

/* Nobody walks through somebody else. */
function standInTheWay({ player, level }: Game, robot: Robot) {
  const distance = distanceBetween(robot, player);
  if (distance > ON_HOLD.elbowRoom || Math.abs(player.z - robot.z) > 0.7) return;
  moveAtAngle(level, player, angleTo(robot, player), ON_HOLD.elbowRoom - distance, bodyOf(player));
}

/* Between two rows of chairs the only way is along them, to the middle of the room. */
function around(robot: Robot, goal: Point): Point {
  const { middle, left, right, top, bottom } = WAITING_ROOM;
  const isInRoom = robot.x > left && robot.x < right && robot.y > top && robot.y < bottom;
  const isInAisle = Math.abs(robot.y - middle) < 0.75;
  if (!isInRoom || isInAisle || Math.abs(goal.x - robot.x) < 0.8) return goal;
  return { x: robot.x, y: middle };
}

/* Returns how far it still is. */
function walkTo(game: Game, robot: Robot, goal: Point, seconds: number): number {
  const distance = distanceBetween(robot, goal);
  if (distance < 0.12) return distance;
  const angle = angleTo(robot, around(robot, goal));
  const turn = normalizeAngle(angle - robot.facing);
  const most = TURNS_PER_SECOND * seconds;
  robot.facing = normalizeAngle(robot.facing + Math.max(-most, Math.min(most, turn)));
  const { speed } = ROBOTS.onhold;
  const inStep = 0.25 + 1.5 * Math.abs(Math.sin(robot.age * ON_HOLD.stepsPerSecond * Math.PI)) ** 1.6;
  const pace = speed * inStep * (robot.call!.isCut ? ON_HOLD.whenCut : 1);
  const length = Math.min(distance, pace * seconds);
  moveRobot(game, robot, angle, length);
  robot.call!.walkedAt = game.time;
  makeSteps(game, robot, seconds);
  return distanceBetween(robot, goal);
}

function makeSteps(game: Game, robot: Robot, seconds: number) {
  const steps = (age: number) => Math.floor(age * ON_HOLD.stepsPerSecond);
  if (steps(robot.age) === steps(robot.age - seconds)) return;
  game.events.push({ type: "robotMoves", kind: "onhold", x: robot.x, y: robot.y });
}

/* As close to the player as the cord allows. */
function goalFor({ player }: Game, { call }: Robot): { goal: Point; isOutOfReach: boolean } {
  const { socket, isCut } = call!;
  const distance = distanceBetween(socket, player);
  if (isCut || distance <= ON_HOLD.cord) return { goal: player, isOutOfReach: false };
  const angle = angleTo(socket, player);
  const goal = { x: socket.x + Math.cos(angle) * ON_HOLD.cord, y: socket.y + Math.sin(angle) * ON_HOLD.cord };
  return { goal, isOutOfReach: true };
}

function comeCloser(game: Game, robot: Robot, seconds: number) {
  const call = robot.call!;
  if (!isAngry(game) && !call.isCut) {
    changeState(robot, "returning");
    return;
  }
  robot.cooldown -= seconds;
  if (robot.windup > 0) {
    grab(game, robot, seconds);
    return;
  }
  const { player } = game;
  const isClose = distanceBetween(robot, player) < ON_HOLD.swingsWithin && Math.abs(robot.z - player.z) < 0.7;
  if (isClose && robot.cooldown <= 0 && !game.hiding) {
    robot.windup = ON_HOLD.windup;
    game.events.push({ type: "callerReaches", x: robot.x, y: robot.y });
    return;
  }
  if (isClose) return;
  const { goal, isOutOfReach } = goalFor(game, robot);
  const left = walkTo(game, robot, goal, seconds);
  if (isOutOfReach && left < 0.35) strain(game, robot, seconds);
}

/* The cord is tight, and both hands are out. */
function strain(game: Game, robot: Robot, seconds: number) {
  robot.facing = angleTo(robot, game.player);
  const pulls = (time: number) => Math.floor(time / ON_HOLD.strainsEvery);
  if (pulls(robot.age) !== pulls(robot.age - seconds)) game.events.push({ type: "cordTight", x: robot.x, y: robot.y });
}

/* Whether it's at the end of its cord right now. Only for the picture. */
export function isStraining(game: Game, robot: Robot): boolean {
  const { goal, isOutOfReach } = goalFor(game, robot);
  return isOutOfReach && distanceBetween(robot, goal) < 0.4;
}

function grab(game: Game, robot: Robot, seconds: number) {
  const { player } = game;
  robot.windup -= seconds;
  if (robot.windup > 0) return;
  robot.cooldown = ON_HOLD.pause;
  hurtInternNear(game, robot, ON_HOLD.reach);
  const angle = angleTo(robot, player);
  const isInFront = angleDifference(angle, robot.facing) < 1.1;
  const isInReach = distanceBetween(robot, player) < ON_HOLD.reach && Math.abs(robot.z - player.z) < 0.7;
  if (!isInReach || !isInFront) return;
  damagePlayer(game, scaleDamage(game, ON_HOLD.damage), robot, "somebody on hold. your call is important");
  pushPlayer(game, angle, ON_HOLD.push);
}

/* ---------- when it's their turn ---------- */

function waitAtDesk(game: Game, robot: Robot, seconds: number) {
  const call = robot.call!;
  const left = walkTo(game, robot, IN_FRONT, seconds);
  if (left > 0.2) {
    /* It takes as long as it takes. */
    if (call.time > ON_HOLD.waitsAtDesk * 1.6) changeState(robot, "returning");
    return;
  }
  robot.facing = 0;
  robot.cooldown -= seconds;
  if (robot.windup > 0) grab(game, robot, seconds);
  else if (distanceBetween(robot, game.player) < ON_HOLD.swingsWithin + 0.25 && robot.cooldown <= 0) {
    /* Somebody is finally there. It won't let go of them. */
    robot.windup = ON_HOLD.windup;
    robot.facing = angleTo(robot, game.player);
    game.events.push({ type: "callerReaches", x: robot.x, y: robot.y });
  }
  if (call.time > ON_HOLD.waitsAtDesk) changeState(robot, "returning");
}

function goBack(game: Game, robot: Robot, seconds: number) {
  const { seat } = robot.call!;
  if (walkTo(game, robot, inFrontOf(seat, ON_HOLD.toFeet), seconds) > 0.2 && robot.call!.time < 20) return;
  Object.assign(robot, { x: seat.x, y: seat.y, facing: seat.angle });
  robot.call!.isNext = false;
  changeState(robot, "sitting");
}

/* ---------- when somebody hits them ---------- */

/* The cord is around the neck, so that's where the blade ends up. */
export function hurtOnHold(game: Game, robot: Robot, method: HitMethod) {
  const call = robot.call!;
  const wasSitting = call.state === "sitting" || call.state === "listening";
  if (robot.health <= 0) return;
  if (method === "blade" && !call.isCut && !wasSitting) {
    call.isCut = true;
    game.events.push({ type: "cordCut", x: robot.x, y: robot.y });
  }
  cutLine(game, sideOf(robot));
  const isAwake = wasSitting || call.state === "staring";
  if (isAwake && !haveAllStopped(game)) changeState(robot, "rising");
  if (call.state === "called" || call.state === "returning") changeState(robot, "up");
}
