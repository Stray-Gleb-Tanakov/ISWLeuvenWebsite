/* Hiding in a locker. Nobody can see the player in there, but anybody who stands right in front of it can hear them
   breathe. Whoever holds their breath for long enough is left alone. Whoever ran all the way there can't. */

import { makeNoise, stopHunting } from "./awareness";
import { DAY_SHIFT, HIDING, LOUDNESS, PLAYER } from "./config";
import { damagePlayer } from "./damage";
import { canReach, hasLineOfSight, normalizeAngle, wallBeside } from "./geometry";
import { grabPlayer } from "./lunch";
import { chestOf } from "./player";
import { angleToChase, robotSpeed, type View } from "./robotActions";
import { robotCentre, walkSafely } from "./robotBody";
import type { Game, Input, Locker, Robot } from "./types";

/* ---------- getting in and out ---------- */

/* An open locker that is empty, and that the player is looking at. */
export function hidingPlaceInReach(game: Game): Locker | null {
  if (game.hiding) return null;
  const isPossible = (locker: Locker) => {
    const isFree = locker.open && locker.content !== "jacket";
    return isFree && canReach(game.player, locker, PLAYER.useReach);
  };
  return game.lockers.find(isPossible) ?? null;
}

const isWatching = (game: Game, robot: Robot): boolean => {
  if (robot.awareness !== "hunting" || robot.lostFor > HIDING.remembersFor) return false;
  return hasLineOfSight(game.level, robotCentre(robot), chestOf(game.player));
};

export function hideIn(game: Game, locker: Locker) {
  const { player, level } = game;
  /* Whoever sees somebody climb into a locker knows where they are. */
  for (const robot of game.robots) robot.knowsLocker = isWatching(game, robot);
  const wall = wallBeside(level, locker);
  const front = wall ? Math.atan2(-wall.y, -wall.x) : normalizeAngle(player.angle + Math.PI);
  game.hiding = {
    locker,
    front,
    enteredAt: game.time,
    hadTorchOn: player.torchOn,
    backTo: { x: player.x, y: player.y },
    breathesIn: HIDING.breathEvery,
    isHolding: false,
    heardAt: -Infinity,
  };
  Object.assign(player, { x: locker.x, y: locker.y, angle: front, pitch: 0, speedX: 0, speedY: 0 });
  Object.assign(player, { torchOn: false });
  game.events.push({ type: "lockerShuts" });
  makeNoise(game, player, LOUDNESS.walking);
}

export function leaveLocker(game: Game) {
  const { hiding, player } = game;
  if (!hiding) return;
  Object.assign(player, { ...hiding.backTo, torchOn: hiding.hadTorchOn });
  game.hiding = null;
  for (const robot of game.robots) {
    Object.assign(robot, { knowsLocker: false, searchTime: 0, isLookingInside: false });
  }
  game.events.push({ type: "lockerLeft" });
}

/* ---------- breathing ---------- */

/* Called every step. */
export function updateHiding(game: Game, input: Input, seconds: number) {
  const { hiding, player } = game;
  if (!hiding) return;
  const turned = normalizeAngle(player.angle - hiding.front);
  player.angle = hiding.front + Math.max(-HIDING.turns, Math.min(HIDING.turns, turned));
  player.pitch = Math.max(-HIDING.looks, Math.min(HIDING.looks, player.pitch));
  const isReady = game.time - hiding.enteredAt > HIDING.doorTime;
  if (isReady && input.forward > 0.3) {
    leaveLocker(game);
    return;
  }

  const wasHolding = hiding.isHolding;
  hiding.isHolding = input.run && !player.isOutOfBreath;
  const change = hiding.isHolding ? -HIDING.breathPerSecond : HIDING.breathBack;
  player.breath = Math.max(0, Math.min(1, player.breath + change * seconds));
  if (player.breath === 0) {
    player.isOutOfBreath = true;
    breatheOut(game, LOUDNESS.gasp);
    return;
  }
  if (player.isOutOfBreath && player.breath > HIDING.canHoldAgainFrom) player.isOutOfBreath = false;
  if (hiding.isHolding) {
    beat(game, seconds);
    return;
  }
  /* The first breath after holding it comes at once. */
  hiding.breathesIn = wasHolding ? 0 : hiding.breathesIn - seconds;
  if (hiding.breathesIn <= 0) breatheOut(game, LOUDNESS.breathing);
}

function breatheOut(game: Game, loudness: number) {
  const hiding = game.hiding!;
  hiding.breathesIn = HIDING.breathEvery;
  hiding.heardAt = game.time;
  game.events.push({ type: "breathes", isGasp: loudness > LOUDNESS.breathing });
  makeNoise(game, game.player, loudness);
}

/* With their breath held, all the player can hear is their own heart. */
function beat({ events, time, player }: Game, seconds: number) {
  const pause = 0.5 + player.breath * 0.45;
  if (Math.floor(time / pause) !== Math.floor((time - seconds) / pause)) events.push({ type: "heartBeats" });
}

/* ---------- somebody is looking for the player ---------- */

/* Returns false if this robot knows where the player is, and does what it always does. */
export function searchForHidden(game: Game, robot: Robot, view: View, seconds: number): boolean {
  if (!game.hiding || robot.screamTime > 0) return false;
  const looksInside = robot.kind === "dayshift" || robot.kind === "lunch";
  if (!looksInside) return loseInterest(game, robot, seconds);
  robot.windup = 0;
  const isInFront = view.distance < HIDING.standsWithin;
  if (!isInFront) {
    robot.searchTime += seconds * HIDING.walkingCounts;
    const angle = angleToChase(game, robot, { ...view, canSee: false }) ?? view.angle;
    const speed = robotSpeed(robot) * (robot.knowsLocker ? 1 : HIDING.searchSpeed);
    walkSafely(game, robot, angle, speed * seconds);
  } else {
    robot.searchTime += seconds;
    startLooking(game, robot);
  }
  const hasHeard = game.time - game.hiding.heardAt < seconds * 1.5 && view.distance < HIDING.hearsWithin;
  if (isInFront && (robot.knowsLocker || hasHeard)) {
    dragOut(game, robot);
    return true;
  }
  if (robot.searchTime > HIDING.searchesFor + (robot.look % 3) * HIDING.searchesLonger) goAway(game, robot);
  return true;
}

/* All the others just forget about it. */
function loseInterest(game: Game, robot: Robot, seconds: number): boolean {
  if (robot.knowsLocker) return false;
  robot.searchTime += seconds;
  if (robot.searchTime > HIDING.othersSearchFor) goAway(game, robot);
  return true;
}

function startLooking(game: Game, robot: Robot) {
  if (robot.isLookingInside) return;
  robot.isLookingInside = true;
  game.events.push({ type: "looksInside", x: robot.x, y: robot.y });
}

function goAway(game: Game, robot: Robot) {
  stopHunting(game, robot);
  const { front, locker } = game.hiding!;
  const side = robot.look % 2 === 0 ? 1 : -1;
  const away = front + side * 0.7;
  Object.assign(robot, { searchTime: 0, isLookingInside: false, restTime: 0.6, facing: away });
  robot.patrolGoal = { x: locker.x + Math.cos(away) * 4.5, y: locker.y + Math.sin(away) * 4.5 };
}

function dragOut(game: Game, robot: Robot) {
  if (robot.kind === "lunch") {
    grabPlayer(game, robot);
    return;
  }
  leaveLocker(game);
  Object.assign(robot, { searchTime: 0, isLookingInside: false, cooldown: HIDING.pauseAfter });
  game.events.push({ type: "draggedOut", x: robot.x, y: robot.y });
  damagePlayer(game, DAY_SHIFT.damage, robot, "the Day Shift. you were breathing");
}

/* ---------- what it looks like from inside ---------- */

/* How far the door is shut, from 0 to 1. */
export function lockerDoorShut({ hiding, time }: Pick<Game, "hiding" | "time">): number {
  if (!hiding) return 0;
  return Math.min(1, (time - hiding.enteredAt) / HIDING.doorTime);
}

/* How far the player looks away from the middle of the door. */
export function lookInLocker({ hiding, player }: Game): { turn: number; pitch: number } {
  return { turn: hiding ? normalizeAngle(player.angle - hiding.front) : 0, pitch: player.pitch };
}
