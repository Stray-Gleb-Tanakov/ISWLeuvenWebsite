/* What happens after the last hit. The player goes down on their knees, falls over to one side and closes
   their eyes. The robots keep going for a moment, because they don't know that it's over. */

import { shareBetween } from "./bodyShapes";
import { updateCars } from "./cars";
import { angleTo, applyGravity, moveWithCollision, type BodySize } from "./geometry";
import { updateRobot } from "./robots";
import { isFreeFalling } from "./shaft";
import type { BodyFall, Game } from "./types";
import { updateShots } from "./shots";
import { SWALLOW } from "./swallowing";
import { PLAYER } from "./config";

const LYING_BODY: BodySize = { radius: 0.2, height: 0.2 };
/* How quickly the body stops sliding, on the ground. */
const FRICTION = 5;
/* Seconds until the shoulder hits the ground. */
const HITS_GROUND_AT = 0.8;

/* Until the end screen comes. */
export const DYING_TIME = 2.9;

export const isOver = ({ time, eatenBy }: BodyFall): boolean => {
  return time >= (eatenBy === undefined ? DYING_TIME : SWALLOW.overAt);
};

export function updateDying(game: Game, seconds: number) {
  const fall = game.bodyFall;
  if (!fall) return;
  const before = fall.time;
  fall.time += seconds;
  const isOnGround = fall.eatenBy === undefined && moveBody(game, seconds);
  const hitsGround = fall.isThrown
    ? isOnGround && !fall.hasLanded
    : before < HITS_GROUND_AT && fall.time >= HITS_GROUND_AT;
  const isInOnePiece = fall.eatenBy === undefined && !fall.isFrozen;
  if (hitsGround && !game.isFalling && isInOnePiece) {
    fall.hasLanded = true;
    game.events.push({ type: "bodyFalls", x: game.player.x, y: game.player.y });
  }

  for (const robot of [...game.robots]) {
    const isEating = robot.id === fall.eatenBy;
    if (isEating) robot.age += seconds;
    else if (robot.health > 0) updateRobot(game, robot, seconds);
  }
  game.robots = game.robots.filter(({ health, id }) => health > 0 || id === fall.eatenBy);
  updateShots(game, seconds);
  updateCars(game, seconds);
}

/* Returns true if it lies on something. */
function moveBody(game: Game, seconds: number): boolean {
  const { player, level } = game;
  if (isFreeFalling(game)) return false;
  moveWithCollision(level, player, player.speedX * seconds, player.speedY * seconds, LYING_BODY);
  const { isOnGround } = applyGravity(level, player, LYING_BODY, PLAYER.gravity, seconds);
  if (!isOnGround) return false;
  const slowdown = Math.exp(-FRICTION * seconds);
  player.speedX *= slowdown;
  player.speedY *= slowdown;
  return true;
}

/* ---------- what it looks like ---------- */

export interface DyingView {
  /* How high the eyes are above the ground. */
  eyeHeight: number;
  /* How far the head has turned to the side, in radians. */
  roll: number;
  /* From 0, open, to 1, shut. */
  eyelids: number;
}

const KNEES_AT = 0.32;
const KNEELING = 0.36;
const LYING = 0.13;
/* Almost on the side. */
const LYING_ROLL = 1.32;
const SPIN_TIME = 1.1;
/* Then it's dark in there. */
const SWALLOWED_IN = 0.55;

/* Null as long as the player is alive. With reduced motion the head doesn't turn. */
export function dyingView({ bodyFall, isFalling, player }: Game, isCalm: boolean): DyingView | null {
  if (!bodyFall) return null;
  const { time, side, isThrown, eatenBy, isFrozen } = bodyFall;
  if (isFrozen) {
    return { eyeHeight: PLAYER.eyeHeight * player.size, roll: 0, eyelids: shareBetween(time, 1.3, 2.4) };
  }
  if (eatenBy !== undefined) {
    /* Everybody else sees it with their eyes open, see swallowView.ts. */
    const eyelids = isCalm ? shareBetween(time, 0.15, SWALLOWED_IN) : 0;
    return { eyeHeight: PLAYER.eyeHeight * player.size, roll: 0, eyelids };
  }
  const kneeling = shareBetween(time, 0, KNEES_AT);
  const lying = shareBetween(time, KNEES_AT, HITS_GROUND_AT);
  const kneelingHeight = PLAYER.eyeHeight + (KNEELING - PLAYER.eyeHeight) * kneeling;
  /* A small bounce when the shoulder hits the ground. */
  const bounce = Math.sin(shareBetween(time, HITS_GROUND_AT, HITS_GROUND_AT + 0.25) * Math.PI) * 0.03;
  const eyeHeight = kneelingHeight + (LYING - kneelingHeight) * lying + bounce;

  const spin = isThrown ? shareBetween(time, 0, SPIN_TIME) * (Math.PI * 2 + LYING_ROLL) : 0;
  const tumble = isFalling ? time * 1.1 : lying * LYING_ROLL;
  const roll = isCalm ? 0 : side * (isThrown ? spin : tumble);
  return { eyeHeight: eyeHeight * player.size, roll, eyelids: eyelidsAt(time) };
}

/* Down, up again for a moment, and then shut for good. */
function eyelidsAt(time: number): number {
  const first = shareBetween(time, 1.2, 1.65) * 0.75;
  const opening = shareBetween(time, 1.65, 2) * 0.45;
  const last = shareBetween(time, 2.05, DYING_TIME - 0.15) * 0.7;
  return Math.min(1, first - opening + last);
}

/* Away from whoever did it. */
export function startDying(game: Game, source: { x: number; y: number }) {
  const { player } = game;
  const beside = Math.sin(angleTo(player, source) - player.angle);
  const isFromInside = Math.abs(beside) < 0.05;
  const randomSide = Math.floor(game.time * 7) % 2 === 0 ? 1 : -1;
  const side = beside > 0 ? -1 : 1;
  game.bodyFall = {
    time: 0,
    side: isFromInside ? randomSide : side,
    isThrown: false,
    hasLanded: false,
  };
}
