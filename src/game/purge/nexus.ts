/* NEXUS, the guard dog. He has been alone in the dark for seven years, he can't see any more, and he hears
   everything. Nobody can break him: he's as big as a car. But he runs on power, and the four breakers are on
   the walls of his chamber. Every one of them is loud, and with every one of them a fan stops, so it gets
   quieter, and he hears better.

   When all four are out he lies down. What happens then is up to the player. */

import { makeNoise } from "./awareness";
import { hurtInternNear } from "./intern";
import { NEXUS, ROBOTS } from "./config";
import { damagePlayer, pushPlayer } from "./damage";
import { angleTo, canReach, distanceBetween, hasLineOfSight, normalizeAngle } from "./geometry";
import { isSolid } from "./level";
import { moveRobot, robotCentre } from "./robotBody";
import type { Game, NexusAction, Point, Prop, Robot } from "./types";

/* ---------- the breakers ---------- */

const breakersIn = ({ props }: Pick<Game, "props">): Prop[] => props.filter(({ kind }) => kind === "breaker");
const isOut = ({ openedAt }: Prop): boolean => openedAt !== undefined;
export const breakersOut = (game: Pick<Game, "props">): number => breakersIn(game).filter(isOut).length;

export function placeBreakers(game: Game) {
  NEXUS.breakers.forEach(({ x, y, angle }, index) => game.props.push({ kind: "breaker", x, y, angle, look: index }));
}

export function breakerInReach(game: Game): Prop | null {
  return breakersIn(game).find((breaker) => !isOut(breaker) && canReach(game.player, breaker, 1.3)) ?? null;
}

export function pullBreaker(game: Game, breaker: Prop) {
  breaker.openedAt = game.time;
  const { x, y } = breaker;
  const left = NEXUS.breakers.length - breakersOut(game);
  game.events.push({ type: "breakerPulled", x, y, left });
  dimLights(game);
  const nexus = game.robots.find(({ kind }) => kind === "nexus");
  if (!nexus) return;
  nexus.health = nexus.maxHealth * Math.max(0.01, left / NEXUS.breakers.length);
  if (left === 0) lieDown(game, nexus);
  else makeNoise(game, breaker, NEXUS.breakerLoudness);
}

function dimLights({ level }: Game) {
  for (let tile = 0; tile < level.light.length; tile++) level.light[tile] *= NEXUS.darkerEveryTime;
}

function lieDown(game: Game, nexus: Robot) {
  startAction(nexus, "down", Infinity);
  game.events.push({ type: "nexusDown" });
}

/* ---------- what he hears ---------- */

/* See makeNoise in awareness.ts. */
export function nexusHears(game: Game, nexus: Robot, source: Point, loudness: number) {
  if (nexus.action === "down" || nexus.action === "sit") return;
  const range = loudness * (NEXUS.hearing + breakersOut(game) * NEXUS.hearsMoreEveryTime);
  if (distanceBetween(nexus, source) > range) return;
  const isBusy = nexus.action === "charge" || nexus.action === "dazed";
  if (isBusy) return;
  nexus.patrolGoal = { x: source.x, y: source.y };
  /* A faint noise makes him lift his head. The second one is enough. */
  const isSure = loudness >= NEXUS.sureFrom || nexus.action === "listen" || nexus.action === "crouch";
  if (nexus.action === "crouch") return;
  if (isSure) growl(game, nexus);
  else {
    startAction(nexus, "listen", NEXUS.listenTime);
    game.events.push({ type: "nexusListens", x: nexus.x, y: nexus.y });
  }
}

function growl(game: Game, nexus: Robot) {
  startAction(nexus, "crouch", NEXUS.crouchTime);
  game.events.push({ type: "nexusGrowls", x: nexus.x, y: nexus.y });
}

/* Blades and staples only tell him where somebody is. */
export function nexusIsHit(game: Game, nexus: Robot, source: Point) {
  game.events.push({ type: "clang", ...robotCentre(nexus) });
  if (nexus.action === "sit") startAction(nexus, "prowl", 1);
  nexusHears(game, nexus, source, NEXUS.breakerLoudness);
}

export function tellNexusToSit(game: Game, nexus: Robot) {
  startAction(nexus, "sit", NEXUS.sitTime);
  game.player.sitCooldown = NEXUS.sitCooldown;
  game.events.push({ type: "nexusSits" });
}

/* ---------- every step ---------- */

function startAction(nexus: Robot, action: NexusAction, duration: number) {
  Object.assign(nexus, { action, actionTime: duration });
}

export function updateNexus(game: Game, nexus: Robot, seconds: number) {
  nexus.actionTime -= seconds;
  nexus.cooldown -= seconds;
  const isOver = nexus.actionTime <= 0;
  switch (nexus.action) {
    case "down":
      return;
    case "sit":
    case "dazed":
      if (isOver) startAction(nexus, "sniff", NEXUS.sniffTime);
      return;
    case "prowl":
      return prowl(game, nexus, seconds);
    case "listen":
      turnTo(nexus, angleTo(nexus, nexus.patrolGoal ?? nexus), seconds);
      if (isOver) startAction(nexus, "prowl", 0);
      return biteWhoeverIsThere(game, nexus);
    case "crouch":
      turnTo(nexus, angleTo(nexus, nexus.patrolGoal ?? nexus), seconds * 2);
      if (isOver) startCharging(game, nexus);
      return;
    case "charge":
      return charge(game, nexus, seconds);
    case "sniff":
      return sniff(game, nexus, seconds);
  }
}

function turnTo(nexus: Robot, angle: number, seconds: number) {
  const most = NEXUS.turns * seconds;
  const turn = normalizeAngle(angle - nexus.facing);
  nexus.facing = normalizeAngle(nexus.facing + Math.max(-most, Math.min(most, turn)));
}

function step(game: Game, nexus: Robot, angle: number, length: number, seconds: number): boolean {
  const steps = (age: number) => Math.floor(age * NEXUS.stepsPerSecond);
  if (steps(nexus.age) !== steps(nexus.age - seconds)) {
    game.events.push({ type: "robotMoves", kind: "nexus", x: nexus.x, y: nexus.y });
  }
  return moveRobot(game, nexus, angle, length);
}

/* From one place to another, all night long. */
function prowl(game: Game, nexus: Robot, seconds: number) {
  const { level, random } = game;
  nexus.awareness = "patrol";
  const hasArrived = !nexus.patrolGoal || distanceBetween(nexus, nexus.patrolGoal) < 0.8;
  if (hasArrived || nexus.actionTime < -NEXUS.changesGoalAfter) {
    const place = { x: 2 + random() * (level.width - 4), y: 2 + random() * (level.height - 4) };
    if (isSolid(level, place.x, place.y)) return;
    nexus.patrolGoal = place;
    nexus.actionTime = 0;
  }
  const angle = angleTo(nexus, nexus.patrolGoal!);
  turnTo(nexus, angle, seconds);
  const isBlocked = step(game, nexus, nexus.facing, ROBOTS.nexus.speed * seconds, seconds);
  if (isBlocked) nexus.patrolGoal = null;
  biteWhoeverIsThere(game, nexus);
}

/* He can't miss somebody who stands right in front of his nose. */
function biteWhoeverIsThere(game: Game, nexus: Robot) {
  if (!isInJaws(game, nexus, NEXUS.feelsWithin)) return;
  nexus.patrolGoal = { x: game.player.x, y: game.player.y };
  growl(game, nexus);
}

/* Not up on a high block, and not in a locker. */
function isInJaws({ player, level, hiding }: Game, nexus: Robot, reach: number): boolean {
  const isLevel = Math.abs(player.z - nexus.z) < 1;
  const isClose = distanceBetween(nexus, player) < reach;
  return isClose && isLevel && !hiding && hasLineOfSight(level, robotCentre(nexus), { ...player, z: player.z + 0.4 });
}

/* ---------- when he's sure ---------- */

/* To where the noise was, and not to where the player is by now. */
function startCharging(game: Game, nexus: Robot) {
  nexus.chargeAngle = angleTo(nexus, nexus.patrolGoal ?? game.player);
  nexus.facing = nexus.chargeAngle;
  nexus.awareness = "hunting";
  const distance = nexus.patrolGoal ? distanceBetween(nexus, nexus.patrolGoal) : 4;
  startAction(nexus, "charge", Math.min(NEXUS.longestCharge, (distance + 0.7) / NEXUS.chargeSpeed));
  game.events.push({ type: "robotShoots", kind: "nexus", x: nexus.x, y: nexus.y });
}

function charge(game: Game, nexus: Robot, seconds: number) {
  const hitWall = step(game, nexus, nexus.chargeAngle, NEXUS.chargeSpeed * seconds, seconds);
  hurtInternNear(game, nexus, NEXUS.bites);
  if (isInJaws(game, nexus, NEXUS.bites) && nexus.cooldown <= 0) {
    damagePlayer(game, NEXUS.damage, nexus, "NEXUS. he thought you were somebody else");
    pushPlayer(game, nexus.chargeAngle, NEXUS.push);
    nexus.cooldown = NEXUS.pause;
    /* He has to find out who that was first. */
    startAction(nexus, "dazed", NEXUS.chews);
    return;
  }
  if (hitWall) {
    startAction(nexus, "dazed", NEXUS.dazedTime);
    game.events.push({ type: "explosion", ...robotCentre(nexus), radius: 1 });
  } else if (nexus.actionTime <= 0) startAction(nexus, "sniff", NEXUS.sniffTime);
}

/* Somebody was here. He goes after the scent, a bit faster than anybody can sneak, and never quite straight. */
function sniff(game: Game, nexus: Robot, seconds: number) {
  const { player, hiding } = game;
  const hasScent = distanceBetween(nexus, player) < NEXUS.followsWithin && !hiding;
  const wavers = Math.sin(nexus.age * 2.1) * NEXUS.wavers;
  if (hasScent) turnTo(nexus, angleTo(nexus, player) + wavers, seconds);
  else nexus.facing = normalizeAngle(nexus.facing + nexus.strafeSide * seconds * 1.5);
  step(game, nexus, nexus.facing, NEXUS.sniffSpeed * seconds, seconds);
  const snorts = (time: number) => Math.floor(time / 0.7);
  if (snorts(nexus.actionTime) !== snorts(nexus.actionTime + seconds)) {
    game.events.push({ type: "nexusSniffs", x: nexus.x, y: nexus.y });
  }
  if (nexus.cooldown <= 0 && isInJaws(game, nexus, NEXUS.smellsWithin)) {
    nexus.patrolGoal = { x: game.player.x, y: game.player.y };
    growl(game, nexus);
    return;
  }
  if (nexus.actionTime <= 0) {
    nexus.patrolGoal = null;
    startAction(nexus, "prowl", 0);
  }
}
