/* OFF. It is only there where the light isn't: whenever the flashlight finds it, it's somewhere else.

   Just before it strikes, it clicks. Whoever turns around and lights it up at that moment stuns it. But
   it can only be hurt while it's there, so then the light has to go out again. */

import { TURN } from "./config";
import { damagePlayer, pushPlayer } from "./damage";
import { angleDifference, angleTo, distanceBetween, hasLineOfSight } from "./geometry";
import { createLevel, isSolid, setTile, type Level } from "./level";
import { eyesOf } from "./player";
import { scaleDamage } from "./robotActions";
import { moveRobot, robotCentre } from "./robotBody";
import { createRobot, dropItem } from "./spawn";
import { addStyle } from "./style";
import { isLitByTorch } from "./torch";
import type { Game, ItemKind, Point, Robot } from "./types";
import { OFF } from "./specialConfig";

/* > is where the player comes in, < is the lift, c is a chair. */
const ROOM = [
  "#########################",
  "#.......................#",
  "#.......................#",
  "#....##....c.c....##....#",
  "#....##...........##....#",
  "#.......................#",
  "#..........###..........#",
  "#>.........###.........<#",
  "#..........###..........#",
  "#.......................#",
  "#....##...........##....#",
  "#....##....c.c....##....#",
  "#.......................#",
  "#.......................#",
  "#########################",
];
const CEILING = 2.4;
/* Marks the ones that are only a pair of eyes. */
const DECOY = -1;

export const isDecoy = (robot: Robot) => robot.kind === "off" && robot.phase === DECOY;

export function setUpDuel(game: Game) {
  const level = createMeetingRoom(0);
  game.level = level;
  ROOM.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      const centre = { x: x + 0.5, y: y + 0.5 };
      if (tile === ">") Object.assign(game.player, centre, { angle: 0 });
      if (tile === "<") game.exit = { x, y };
      if (tile === "c") game.props.push({ kind: "chair", ...centre });
    });
  });
  const off = createRobot(game, "off", { x: 17.5, y: 7.5 }, "hunting");
  off.cooldown = OFF.firstStrike;
  game.robots.push(off);
  game.nextSupplyAt = game.time + OFF.supplyPause;
}

/* The tiles of the lift and of the other door. */
export const ROOM_ENDS = { door: { x: 1, y: 7 }, lift: { x: 23, y: 7 } };

/* With the light off, or on: it is only a meeting room. */
export function createMeetingRoom(light: number): Level {
  const level = createLevel(ROOM[0].length, ROOM.length);
  level.ceilings.fill(CEILING);
  level.light.fill(light);
  ROOM.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (tile !== "#") setTile(level, x, y, ".");
    });
  });
  return level;
}

/* ---------- every step ---------- */

export function updateOff(game: Game, off: Robot, seconds: number) {
  off.facing = angleTo(off, game.player);
  off.cooldown -= seconds;
  if (isLitByTorch(game, robotCentre(off))) {
    meetLight(game, off);
    return;
  }
  if (off.stunTime > 0) {
    off.stunTime -= seconds;
    return;
  }
  if (off.windup > 0) {
    off.windup -= seconds;
    if (off.windup <= 0) off.actionTime = OFF.lungeTime;
    return;
  }
  if (off.actionTime > 0) {
    lunge(game, off, seconds);
    return;
  }
  if (off.cooldown <= 0 && !isDecoy(off)) startStrike(game, off);
  else lurk(game, off, seconds);
}

/* Keeps to the player's back, swaying from left to right. */
function lurk(game: Game, off: Robot, seconds: number) {
  const { player } = game;
  const sway = Math.sin(off.age * 0.7 + off.id * 2.1) * 1.1;
  const angle = player.angle + Math.PI + sway;
  const goal = {
    x: player.x + Math.cos(angle) * OFF.lurkDistance,
    y: player.y + Math.sin(angle) * OFF.lurkDistance,
  };
  const distance = distanceBetween(off, goal);
  if (distance < 0.4) return;
  if (distance > OFF.lurkDistance * 1.6) {
    appearInTheDark(game, off, Math.PI, OFF.lurkDistance);
    return;
  }
  const hitWall = moveRobot(game, off, angleTo(off, goal), OFF.lurkSpeed * seconds);
  if (hitWall && off.cooldown < 0.4) appearInTheDark(game, off, Math.PI, OFF.lurkDistance);
}

function startStrike(game: Game, off: Robot) {
  if (!hasLineOfSight(game.level, robotCentre(off), eyesOf(game.player))) {
    appearInTheDark(game, off, Math.PI, OFF.lurkDistance);
  }
  off.windup = OFF.clickTimes[off.phase];
  game.events.push({ type: "offClicks", x: off.x, y: off.y });
}

function lunge(game: Game, off: Robot, seconds: number) {
  const { player } = game;
  off.actionTime -= seconds;
  moveRobot(game, off, angleTo(off, player), OFF.lungeSpeed * seconds);
  if (distanceBetween(off, player) < OFF.reach) {
    const isDodged = player.dashTime > 0;
    if (!isDodged) hitPlayer(game, off);
    off.actionTime = 0;
  }
  if (off.actionTime > 0) return;
  appearInTheDark(game, off, Math.PI, OFF.lurkDistance);
  off.cooldown = OFF.strikePause[off.phase] * (0.7 + game.random() * 0.6);
}

function hitPlayer(game: Game, off: Robot) {
  damagePlayer(game, scaleDamage(game, OFF.damage), off, "OFF");
  pushPlayer(game, angleTo(off, game.player), 10);
  if (off.phase === 0 || game.torchDeadUntil > 0 || !game.player.torchOn) return;
  /* By now it has learned where the switch is. */
  game.torchDeadUntil = game.time + OFF.switchesOffFor;
  game.events.push({ type: "torchDies" });
}

/* ---------- light ---------- */

function meetLight(game: Game, off: Robot) {
  const isStriking = off.windup > 0 || off.actionTime > 0;
  const { x, y, z } = robotCentre(off);
  off.windup = 0;
  off.actionTime = 0;
  off.stunTime = 0;
  if (!isStriking || isDecoy(off)) {
    game.events.push({ type: "offVanishes", x, y, z });
    appearInTheDark(game, off, Math.PI, OFF.lurkDistance);
    off.cooldown = Math.max(off.cooldown, 0.9);
    return;
  }
  /* Caught. It ends up just beside the light, and can't move. */
  game.events.push({ type: "offCaught", x, y, z });
  addStyle(game, "caught");
  const side = game.random() < 0.5 ? 1 : -1;
  appearInTheDark(game, off, side * OFF.besideLight, OFF.stunDistance);
  off.stunTime = OFF.stunTime;
  off.cooldown = OFF.stunTime + OFF.strikePause[off.phase];
  loseHealth(game, off, OFF.lightDamage);
}

/* Somewhere the player can walk to in a straight line, at about this angle from where they look. */
function appearInTheDark(game: Game, off: Robot, fromView: number, distance: number) {
  const { player, level } = game;
  for (const extra of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
    for (const share of [1, 0.75, 0.5]) {
      const angle = player.angle + fromView + extra;
      const x = player.x + Math.cos(angle) * distance * share;
      const y = player.y + Math.sin(angle) * distance * share;
      const isInView = angleDifference(fromView + extra, 0) < OFF.besideLight * 0.8;
      const eyes = { x, y, z: player.z + 0.6 };
      if (isInView || isSolid(level, x, y) || !hasLineOfSight(level, eyes, eyesOf(player))) continue;
      Object.assign(off, { x, y, z: player.z });
      return;
    }
  }
}

/* ---------- getting hurt ---------- */

export function hurtOff(game: Game, off: Robot, damage: number) {
  if (isLitByTorch(game, robotCentre(off))) return;
  if (isDecoy(off)) {
    off.health = 0;
    game.events.push({ type: "offVanishes", ...robotCentre(off) });
    return;
  }
  const isHelpless = off.stunTime > 0;
  const total = isHelpless ? damage * OFF.stunMultiplier : damage;
  game.events.push({ type: "robotHit", x: off.x, y: off.y, height: 0.7, damage: total });
  off.hurtTime = 0.12;
  loseHealth(game, off, total);
}

function loseHealth(game: Game, off: Robot, amount: number) {
  off.health -= amount;
  if (off.health <= 0) {
    switchLightsOn(game, off);
    return;
  }
  const phase = 2 - Math.floor((off.health / off.maxHealth) * 2.999);
  if (phase <= off.phase) return;
  off.phase = phase;
  game.events.push({ type: "offPhase", phase });
  for (let count = 0; count < OFF.decoys[phase]; count++) addDecoy(game, off, count);
}

function addDecoy(game: Game, off: Robot, count: number) {
  const decoy = createRobot(game, "off", off, "hunting");
  Object.assign(decoy, { phase: DECOY, health: 1, maxHealth: 1, age: count * 3 });
  appearInTheDark(game, decoy, Math.PI + (count - 1) * 0.9, OFF.lurkDistance * 0.8);
  game.robots.push(decoy);
}

/* That's all it ever was: a meeting room with the light off. */
function switchLightsOn(game: Game, off: Robot) {
  for (const robot of game.robots) robot.health = 0;
  game.level.light.fill(OFF.lightAtTheEnd);
  game.liftPowered = true;
  game.torchDeadUntil = 0;
  game.kills++;
  game.score += OFF.score;
  addStyle(game, "lightsOn");
  game.events.push({ type: "offDies", x: off.x, y: off.y });
}

/* ---------- supplies ---------- */

const SUPPLIES: ItemKind[] = ["battery", "heal", "staples", "battery", "toner", "heal"];
const MAX_SUPPLIES = 5;

export function dropDuelSupplies(game: Game) {
  if (game.liftPowered || game.time < game.nextSupplyAt) return;
  game.nextSupplyAt = game.time + OFF.supplyPause;
  if (game.items.length >= MAX_SUPPLIES) return;
  const place = randomPlace(game);
  dropItem(game, SUPPLIES[Math.floor(game.random() * SUPPLIES.length)], place);
}

function randomPlace(game: Game): Point {
  const { level, player, random } = game;
  for (let attempt = 0; attempt < 30; attempt++) {
    const angle = random() * TURN;
    const distance = 3 + random() * 6;
    const x = Math.floor(player.x + Math.cos(angle) * distance) + 0.5;
    const y = Math.floor(player.y + Math.sin(angle) * distance) + 0.5;
    if (!isSolid(level, x, y)) return { x, y };
  }
  return player;
}
