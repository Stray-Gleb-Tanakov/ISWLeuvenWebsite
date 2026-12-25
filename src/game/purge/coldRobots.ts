/* Three robots that only live where it's cold, and that change how cold the player is.

   Cold Caller: a phone that flies. It doesn't hurt anybody, but every ring makes the player colder.
   Kettle: runs at the player, whistles and boils over. That hurts, and it's warm.
   Radiator: stands against the wall on the stairs, and it really is warm. Until it stands up. */

import { damagePlayer, explode, pushPlayer } from "./damage";
import { distanceBetween } from "./geometry";
import { angleToChase, scaleDamage, walk, type View } from "./robotActions";
import { robotCentre } from "./robotBody";
import type { Game, Robot } from "./types";
import { changeCold } from "./weather";

/* ---------- Cold Caller ---------- */

const CALLER = {
  range: 9,
  rings: 3,
  firstRingAfter: 0.8,
  ringPause: 0.6,
  coldPerRing: 10,
  cooldown: 3.3,
  /* It likes to stay this far away. */
  closest: 3.5,
  furthest: 6,
};
const CALLER_LINES = [
  "hi! are you happy with your current temperature?",
  "do you have a minute? it takes forty.",
  "this call may be recorded. it's just wind.",
  "we noticed that you're still warm. we can fix that.",
  "don't hang up. nobody ever hangs up.",
  "congratulations! you've won a draught.",
];

/* Breaking the line of sight ends the call, and so does breaking the phone. */
export function updateCaller(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.shotsLeft > 0) {
    robot.windup -= seconds;
    if (robot.windup <= 0) ring(game, robot, view);
    return;
  }
  const canCall = view.canSee && robot.cooldown <= 0 && view.distance < CALLER.range;
  if (canCall) {
    robot.shotsLeft = CALLER.rings;
    robot.windup = CALLER.firstRingAfter;
    const line = CALLER_LINES[Math.floor(game.random() * CALLER_LINES.length)];
    game.events.push({ type: "callerSpeaks", line: `[cold caller] ${line}`, x: robot.x, y: robot.y });
    return;
  }
  const hitWall = walk(game, robot, callerAngle(game, robot, view), seconds);
  if (hitWall) robot.strafeSide = robot.strafeSide === 1 ? -1 : 1;
}

function callerAngle(game: Game, robot: Robot, view: View): number | null {
  if (!view.canSee || view.distance > CALLER.furthest) return angleToChase(game, robot, view);
  if (view.distance < CALLER.closest) return view.angle + Math.PI + robot.strafeSide * 0.5;
  return view.angle + (robot.strafeSide * Math.PI) / 2;
}

function ring(game: Game, robot: Robot, view: View) {
  const isHeard = view.canSee && view.distance < CALLER.range + 1;
  if (isHeard) changeCold(game, CALLER.coldPerRing);
  game.events.push({ type: "callerRings", isHeard, ...robotCentre(robot) });
  robot.shotsLeft = isHeard ? robot.shotsLeft - 1 : 0;
  robot.windup = robot.shotsLeft > 0 ? CALLER.ringPause : 0;
  if (robot.shotsLeft === 0) robot.cooldown = CALLER.cooldown + game.random();
}

/* ---------- Kettle ---------- */

const KETTLE = {
  boilsAt: 1.25,
  whistleTime: 0.8,
  blast: 1.6,
  damage: 17,
  /* How far its steam gets, and how much warmer that is. */
  steam: 2.6,
  warmth: 45,
  killer: "a kettle. the water was ready",
};

/* It whistles long enough to run away. Or to stay, for somebody who is freezing. */
export function updateKettle(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.windup > 0) {
    robot.windup -= seconds;
    if (robot.windup > 0) return;
    robot.health = 0;
    boilOver(game, robot, true);
    return;
  }
  const isSameHeight = Math.abs(robot.z - game.player.z) < 1;
  if (view.distance < KETTLE.boilsAt && isSameHeight) {
    robot.windup = KETTLE.whistleTime;
    game.events.push({ type: "kettleWhistles", ...robotCentre(robot) });
    return;
  }
  walk(game, robot, angleToChase(game, robot, view), seconds);
}

/* When the player breaks one, there is only steam. */
export function boilOver(game: Game, robot: Robot, hurtsPlayer: boolean) {
  const damage = scaleDamage(game, KETTLE.damage);
  explode(game, robotCentre(robot), KETTLE.blast, damage, hurtsPlayer, KETTLE.killer);
  if (distanceBetween(robot, game.player) < KETTLE.steam) changeCold(game, -KETTLE.warmth);
}

/* ---------- Radiator ---------- */

const RADIATOR = {
  reach: 1.1,
  windup: 0.55,
  /* Whoever is still this close when it's done gets hugged. */
  hugReach: 1.35,
  damage: 19,
  push: 8,
  warmth: 40,
  cooldown: 1.7,
};

/* Slow, heavy and very affectionate. */
export function updateRadiator(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.windup > 0) {
    robot.windup -= seconds;
    if (robot.windup <= 0) hug(game, robot, view);
    return;
  }
  const isSameHeight = Math.abs(robot.z - game.player.z) < 0.8;
  if (view.distance < RADIATOR.reach && isSameHeight && robot.cooldown <= 0) {
    robot.windup = RADIATOR.windup;
    return;
  }
  if (view.distance > 0.75) walk(game, robot, angleToChase(game, robot, view), seconds);
}

function hug(game: Game, robot: Robot, view: View) {
  robot.cooldown = RADIATOR.cooldown;
  game.events.push({ type: "robotShoots", kind: "radiator", x: robot.x, y: robot.y });
  if (view.distance > RADIATOR.hugReach) return;
  damagePlayer(game, scaleDamage(game, RADIATOR.damage), robot, "a radiator. it only wanted a hug");
  pushPlayer(game, view.angle, RADIATOR.push);
  changeCold(game, -RADIATOR.warmth);
}
