/* The ICE: a Firewall that somebody left out in the snow. It's a wall of ice as wide as a corridor, it slides towards
   the player and never loses them, and there are people in it. Whoever touches it is stuck to it, like a tongue to a
   lamp post, and whoever stays stuck is in it for good: also in the next run.

   Hitting it does nothing. Only heat does: the radiators on this floor, and even more the steam out of their valves.
   When it has become thin enough it can be smashed, but away from the heat it soon freezes again. What it does to
   everything around it is in iceCold.ts. */

import { damagePlayer, killPlayer, pushPlayer } from "./damage";
import {
  angleTo,
  distanceBetween,
  followSteps,
  hasLineOfSight,
  moveAtAngle,
  normalizeAngle,
  stepsAt,
} from "./geometry";
import { howWatchful, isLookedAt, putOutLamps, theIce } from "./iceCold";
import { ICE, ICE_PIECES } from "./iceConfig";
import { iceBehind } from "./iceShape";
import { floorAt, isSolid } from "./level";
import { bodyOf, eyesOf } from "./player";
import { heatAt } from "./valves";
import { robotCentre, updateRobotHeight, walkSafely } from "./robotBody";
import { createRobot, dropItem } from "./spawn";
import { ROBOTS } from "./config";
import type { Game, Input, ItemKind, Point, Robot } from "./types";
import { findHiddenPlaces } from "./hiddenPlaces";

/* From 1 down to 0. */
export const thicknessOf = ({ health, maxHealth }: Robot): number => health / maxHealth;

export const isSmashable = (robot: Robot): boolean => thicknessOf(robot) < ICE.smashableBelow;

/* ---------- coming in ---------- */

/* Out of the snow, like the player. Called every step. */
export function updateIceArrival(game: Game) {
  if (game.time < game.iceArrivesAt) return;
  /* On the way up the one from before can still be there. */
  if (theIce(game)) {
    game.iceArrivesAt = Infinity;
    return;
  }
  const place = hiddenPlace(game);
  if (!place) {
    game.iceArrivesAt = game.time + ICE.retryDelay;
    return;
  }
  game.iceArrivesAt = Infinity;
  const isAgain = game.iceVisits > 0;
  game.iceVisits++;
  const robot = createRobot(game, "ice", place, "hunting");
  robot.facing = angleTo(robot, game.player);
  game.robots.push(robot);
  game.events.push({ type: "iceArrives", x: robot.x, y: robot.y, hasPlayerInside: game.isInTheIce, isAgain });
}

function hiddenPlace(game: Game): Point | null {
  const places = findHiddenPlaces(game, ICE.nearest, ICE.furthest);
  return places[Math.floor(game.random() * places.length)] ?? null;
}

/* Whoever has left it far behind doesn't see it go. Or come. */
function findAgain(game: Game, robot: Robot, seconds: number) {
  const { level, player, stepsToPlayer } = game;
  const steps = stepsAt(level, stepsToPlayer, robot);
  const isLost = steps < 0 || steps > ICE.losesBeyond;
  const isSeen = distanceBetween(robot, player) < ICE.losesBeyond && hasLineOfSight(
    level,
    eyesOf(player),
    robotCentre(robot),
  );
  robot.lostFor = isLost && !isSeen ? robot.lostFor + seconds : 0;
  if (robot.lostFor < ICE.findsAgainAfter) return;
  robot.lostFor = 0;
  moveOutOfSight(game, robot);
}

/* False if there's no such place. */
function moveOutOfSight(game: Game, robot: Robot): boolean {
  const place = hiddenPlace(game);
  if (!place) return false;
  Object.assign(robot, place, { z: floorAt(game.level, place.x, place.y) });
  robot.facing = angleTo(robot, game.player);
  return true;
}

/* ---------- sliding ---------- */

export function updateIce(game: Game, robot: Robot, seconds: number) {
  updateRobotHeight(game, robot, seconds);
  melt(game, robot, seconds);
  if (robot.health <= 0) return;
  putOutLamps(game, robot, seconds);
  leaveInTheDark(game, robot);
  findAgain(game, robot, seconds);
  creak(game, robot, seconds);
  keepOut(game, robot);
  robot.cooldown = Math.max(0, robot.cooldown - seconds);
  if (game.stuckToIce || robot.cooldown > 0) return;

  const { player } = game;
  const distance = distanceBetween(robot, player);
  const straight = angleTo(robot, player);
  /* It can't open a locker. It goes away, and it isn't in a hurry. */
  const isClose = distance < 1.6 && !game.hiding;
  const route = followSteps(game.level, game.stepsToPlayer, robot, game.hiding ? "further" : "closer");
  const angle = isClose ? straight : route;
  if (angle === null) return;
  turnTo(robot, isClose ? straight : angle, seconds);
  const speed = ROBOTS.ice.speed * jerkAt(robot.age) * hurry(game, robot);
  if (distance > ICE.touches) walkSafely(game, robot, angle, speed * seconds);
  if (!game.hiding && touches(game, robot)) stickTo(game, robot);
}

/* It takes its time as long as somebody looks at it. */
function hurry(game: Game, robot: Robot): number {
  if (game.dayOff || isLookedAt(game, robot)) return 1;
  const isClose = distanceBetween(robot, game.player) < ICE.coldWithin;
  if (isClose && !game.iceHints.hasHurried) {
    game.iceHints.hasHurried = true;
    game.events.push({ type: "iceHurries", x: robot.x, y: robot.y });
  }
  return ICE.unseenSpeed;
}

/* Too heavy to slide: it gets stuck, creaks, and comes loose again. On average this is 1. */
export function jerkAt(age: number): number {
  const { creaksEvery, jerk, jerksFrom, jerksUntil } = ICE;
  const share = ((age / creaksEvery) % 1) - jerksFrom;
  const length = jerksUntil - jerksFrom;
  const rest = 1 - (jerk * length) / 2;
  if (share < 0 || share > length) return rest;
  return rest + jerk * Math.sin((share / length) * Math.PI) ** 2;
}

/* Something this wide doesn't turn quickly. */
function turnTo(robot: Robot, angle: number, seconds: number) {
  robot.facing = normalizeAngle(robot.facing + normalizeAngle(angle - robot.facing) * Math.min(1, seconds * 2.6));
}

/* In front of it, anywhere along its whole width. */
function touches({ player, rope }: Game, robot: Robot): boolean {
  /* Nobody can hold on to a rope and to that. */
  if (rope.hanging) return false;
  const distance = distanceBetween(robot, player);
  const turn = normalizeAngle(angleTo(robot, player) - robot.facing);
  const ahead = Math.cos(turn) * distance;
  const beside = Math.abs(Math.sin(turn) * distance);
  const isLevel = Math.abs(player.z - robot.z) < 1.1;
  return isLevel && ahead > 0 && ahead < ICE.sticksWithin && beside < ICE.halfWidth;
}

/* It's a block, so whoever is in its way is pushed out through the closest side. In front that's where it's
   waiting. */
function keepOut(game: Game, robot: Robot) {
  const { player, level } = game;
  if (game.stuckToIce || game.hiding || Math.abs(player.z - robot.z) > 1.1) return;
  const distance = distanceBetween(robot, player);
  const turn = normalizeAngle(angleTo(robot, player) - robot.facing);
  const ahead = Math.cos(turn) * distance;
  const beside = Math.sin(turn) * distance;
  const toBack = ICE.toFront + iceBehind(thicknessOf(robot));
  const ways = [
    { angle: robot.facing, by: ICE.toFront + ICE.elbowRoom - ahead },
    { angle: robot.facing + Math.PI, by: toBack + ICE.elbowRoom + ahead },
    { angle: robot.facing + Math.PI / 2, by: ICE.halfWidth + ICE.elbowRoom - beside },
    { angle: robot.facing - Math.PI / 2, by: ICE.halfWidth + ICE.elbowRoom + beside },
  ].sort((first, second) => first.by - second.by);
  if (ways[0].by <= 0) return;
  /* If there's a wall on that side, then out through the next one. */
  for (const { angle, by } of ways) {
    const { x, y } = player;
    moveAtAngle(level, player, angle, by, bodyOf(player));
    if (Math.hypot(player.x - x, player.y - y) > by * 0.9) return;
    Object.assign(player, { x, y });
  }
}

function creak(game: Game, { x, y, age }: Robot, seconds: number) {
  if (distanceBetween({ x, y }, game.player) > ICE.heardWithin) return;
  const creaks = Math.floor(age / ICE.creaksEvery);
  if (creaks === Math.floor((age - seconds) / ICE.creaksEvery)) return;
  game.events.push({ type: "iceCreaks", x, y });
  /* From the inside. */
  if (creaks % ICE.knocksEvery === ICE.knocksEvery - 1) game.events.push({ type: "iceKnocks", x, y });
}

/* ---------- heat ---------- */

function melt(game: Game, robot: Robot, seconds: number) {
  const heat = heatAt(game, robot);
  if (heat > 0) warm(game, robot, heat * seconds);
  else robot.health = Math.min(robot.maxHealth, robot.health + ICE.growsBack * robot.maxHealth * seconds);
}

/* share is how much of its whole thickness goes. */
function warm(game: Game, robot: Robot, share: number) {
  const wasSmashable = isSmashable(robot);
  robot.health = Math.max(0, robot.health - share * robot.maxHealth);
  if (!wasSmashable && isSmashable(robot)) game.events.push({ type: "iceIsThin", x: robot.x, y: robot.y });
  if (robot.health <= 0) breakIce(game, robot);
}

/* How much of a hit does anything. */
export function damageToIce(game: Game, robot: Robot, damage: number): number {
  if (isSmashable(robot)) return damage;
  game.iceHints.hits++;
  if (game.iceHints.hits === ICE.hintAfterHits) game.events.push({ type: "iceShrugs", x: robot.x, y: robot.y });
  return damage * ICE.chips;
}

/* ---------- broken ---------- */

const WAS_FROZEN_IN: ItemKind[] = ["heal", "plate", "toner", "battery"];
const THINGS_OF_YOURS: ItemKind[] = ["heal", "heal", "pings", "staples"];

export function breakIce(game: Game, robot: Robot) {
  robot.health = 0;
  game.kills++;
  if (game.stuckToIce) game.stuckToIce = null;
  const things = [...WAS_FROZEN_IN, ...(game.isInTheIce ? THINGS_OF_YOURS : [])];
  things.forEach((kind, index) => {
    /* In front of the pieces. */
    const angle = robot.facing + ((index + 0.5) / things.length - 0.5) * 2.4;
    dropItem(game, kind, { x: robot.x + Math.cos(angle) * 0.72, y: robot.y + Math.sin(angle) * 0.72 });
  });
  fallApart(game, robot);
  game.events.push({ type: "iceShatters", x: robot.x, y: robot.y, hadPlayerInside: game.isInTheIce });
  game.isInTheIce = false;
  if (game.iceVisits < ICE.visits) game.iceArrivesAt = game.time + ICE.growsAgainAfter;
}

/* On their backs, and they are still in there. */
function fallApart(game: Game, robot: Robot) {
  const [aheadX, aheadY] = [Math.cos(robot.facing), Math.sin(robot.facing)];
  for (const { piece, beside, behind, turn } of ICE_PIECES) {
    const place = {
      x: robot.x - aheadY * beside - aheadX * behind,
      y: robot.y + aheadX * beside - aheadY * behind,
    };
    const isInWall = isSolid(game.level, place.x, place.y);
    const ice = { facing: robot.facing + turn, piece, hasPlayerInside: game.isInTheIce };
    if (!isInWall) game.wrecks.push({ ...place, kind: "ice", isStill: true, ice });
  }
}

/* ---------- stuck ---------- */

function stickTo(game: Game, robot: Robot) {
  const { player } = game;
  game.stuckToIce = { time: 0, tornFor: 0 };
  Object.assign(player, { speedX: 0, speedY: 0 });
  game.openTerminal = null;
  game.events.push({ type: "sticksToIce", x: robot.x, y: robot.y });
}

/* From 0 to 1: how much of the player is ice already. */
export const howFrozen = ({ stuckToIce }: Pick<Game, "stuckToIce">): number => {
  return stuckToIce ? Math.min(1, stuckToIce.time / ICE.freezeTime) : 0;
};

/* Whoever is in there opens their eyes, from 0 to 1. All the way only for somebody who can't look away any more. */
export function howAwake(game: Game): number {
  const { stuckToIce } = game;
  const ice = theIce(game);
  const watching = ice ? howWatchful(game, ice) : 0;
  return stuckToIce ? Math.max(watching, breathing(stuckToIce.time)) : watching;
}

const breathing = (time: number): number => Math.max(0, Math.min(1, (time - ICE.wakesAfter) / ICE.wakesIn));

/* Called every step. */
export function updateStuck(game: Game, input: Input, seconds: number) {
  const { stuckToIce } = game;
  if (!stuckToIce) return;
  const robot = theIce(game);
  if (!robot) {
    game.stuckToIce = null;
    return;
  }
  const before = howFrozen(game);
  const wasAsleep = breathing(stuckToIce.time) === 0;
  stuckToIce.time += seconds;
  if (wasAsleep && breathing(stuckToIce.time) > 0) game.events.push({ type: "iceBreathes" });
  /* People are warm. */
  warm(game, robot, ICE.meltsFromPlayer * seconds);
  if (robot.health <= 0) return;
  lookAtIce(game, robot, seconds);
  if (game.dayOff && stuckToIce.time > ICE.letsGoAfter) {
    letGo(game, robot);
    return;
  }
  const quarters = (share: number) => Math.floor(share * 4);
  if (quarters(before) !== quarters(howFrozen(game))) game.events.push({ type: "freezes" });
  if (stuckToIce.time > ICE.freezeTime) {
    killPlayer(game, robot, "the ICE. there was still room in it");
    if (game.bodyFall) game.bodyFall.isFrozen = true;
    game.events.push({ type: "playerFrozen" });
    return;
  }
  stuckToIce.tornFor = input.use ? stuckToIce.tornFor + seconds : Math.max(0, stuckToIce.tornFor - seconds);
  if (stuckToIce.tornFor < ICE.tearTime) return;
  letGo(game, robot);
  game.events.push({ type: "tornOffIce" });
  damagePlayer(game, ICE.tearDamage, robot, "the ICE. you left some skin on it");
}

function letGo(game: Game, robot: Robot) {
  game.stuckToIce = null;
  robot.cooldown = game.dayOff ? ICE.easyPause : ICE.pause;
  pushPlayer(game, angleTo(robot, game.player), ICE.push);
  robot.leavesAt = game.time + ICE.leavesAfter;
  game.torchDeadUntil = Math.max(game.torchDeadUntil, game.time + ICE.darkFor);
  game.events.push({ type: "torchDies" });
}

/* While nobody can see it. */
function leaveInTheDark(game: Game, robot: Robot) {
  if (robot.leavesAt === undefined || game.time < robot.leavesAt) return;
  robot.leavesAt = undefined;
  if (!moveOutOfSight(game, robot) || game.iceHints.hasLeft) return;
  game.iceHints.hasLeft = true;
  game.events.push({ type: "iceLeaves" });
}

/* Face to face with whoever is in there. */
function lookAtIce({ player }: Game, robot: Robot, seconds: number) {
  const straight = robot.facing + Math.PI;
  const share = Math.min(1, seconds * 8);
  player.angle = normalizeAngle(player.angle + normalizeAngle(straight - player.angle) * share);
  player.pitch += (0 - player.pitch) * share;
}
