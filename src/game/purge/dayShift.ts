/* The Day Shift: office workers with a desk lamp for a head, who never clocked out. There are only a few of them, on
   the first floor. As long as they haven't noticed anybody they stand with their face to a wall, or walk around
   slowly. When they notice the player they scream, and then they run. Three hits are enough. And whoever breaks one
   has to pull out its battery as well, or it gets up again. */

import { makeNoise, startHunting } from "./awareness";
import { hurtInternNear } from "./intern";
import { PAULA } from "./colleagues";
import { DAY_SHIFT, LOUDNESS, PLAYER, PUNCH_CLOCK } from "./config";
import { damagePlayer, pushPlayer } from "./damage";
import { angleDifference, distanceBetween, hasLineOfSight, wallBeside } from "./geometry";
import { isSolid, isVoid } from "./level";
import { eyesOf } from "./player";
import { angleToChase, robotSpeed, type View } from "./robotActions";
import { heightOf, walkSafely } from "./robotBody";
import { createRobot } from "./spawn";
import { takeCard } from "./timeCards";
import { haveAllStopped } from "./peace";
import type { Game, HitMethod, Point, Robot, Wreck } from "./types";
import { closestTo } from "./wallSpots";

/* ---------- at work ---------- */

/* Close to a wall it works on that wall, whatever that means, until something disturbs it. */
export function sendToWork(game: Game, robot: Robot) {
  const wall = wallBeside(game.level, robot);
  if (!wall) return;
  robot.x += wall.x * DAY_SHIFT.toWall;
  robot.y += wall.y * DAY_SHIFT.toWall;
  robot.facing = Math.atan2(wall.y, wall.x);
  robot.awareness = "patrol";
  robot.restTime = Infinity;
}

/* Nobody can make out what it says. */
export function mutter(game: Game, { x, y, age, look, awareness }: Robot, seconds: number) {
  const isClose = distanceBetween({ x, y }, game.player) < DAY_SHIFT.mutterRange;
  if (awareness !== "patrol" || !isClose) return;
  const sentence = (time: number) => Math.floor((time + look * 1.3) / DAY_SHIFT.muttersEvery);
  if (sentence(age) !== sentence(age - seconds)) game.events.push({ type: "dayShiftMutters", look, x, y });
}

/* ---------- hunting ---------- */

/* It stands there, stiff, with its lamp on the player. The others hear it. */
function scream(game: Game, robot: Robot, seconds: number) {
  const before = robot.screamTime;
  robot.screamTime = Math.max(0, before - seconds);
  const halfway = DAY_SHIFT.screamTime / 2;
  if (before < halfway || robot.screamTime >= halfway) return;
  for (const other of game.robots) {
    const isColleague = other.kind === "dayshift" && !other.isAtWindow;
    const canHear = isColleague && other.awareness !== "hunting" && other.risesUntil < game.time;
    if (canHear && distanceBetween(robot, other) < DAY_SHIFT.wakesWithin) startHunting(game, other);
  }
}

const isLevelWith = (game: Game, robot: Robot) => Math.abs(robot.z - game.player.z) < 0.8;

/* It throws itself at the place where the player was when it started. */
function swing(game: Game, robot: Robot, view: View, seconds: number) {
  robot.windup -= seconds;
  robot.facing = robot.chargeAngle;
  if (robot.windup > 0) {
    const isFarEnough = view.distance > DAY_SHIFT.closest;
    if (isFarEnough) walkSafely(game, robot, robot.chargeAngle, DAY_SHIFT.lungeSpeed * seconds);
    return;
  }
  robot.windup = 0;
  robot.cooldown = DAY_SHIFT.pause;
  hurtInternNear(game, robot, DAY_SHIFT.reach);
  const hasSteppedAside = angleDifference(view.angle, robot.chargeAngle) > DAY_SHIFT.arc;
  if (view.distance > DAY_SHIFT.reach || hasSteppedAside || !isLevelWith(game, robot)) return;
  damagePlayer(game, DAY_SHIFT.damage, robot, "the Day Shift");
  pushPlayer(game, view.angle, DAY_SHIFT.push);
}

/* It doesn't run evenly. Every step is a bit of falling. */
const lurch = (robot: Robot) => 0.6 + 0.8 * Math.abs(Math.sin(robot.age * DAY_SHIFT.stepsPerSecond));

export function updateDayShift(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.screamTime > 0) {
    scream(game, robot, view.distance < DAY_SHIFT.screamsBeyond ? seconds * 4 : seconds);
    return;
  }
  if (robot.windup > 0) {
    swing(game, robot, view, seconds);
    return;
  }
  const isClose = view.distance < DAY_SHIFT.swingsWithin && isLevelWith(game, robot);
  if (isClose && robot.cooldown <= 0) {
    robot.windup = DAY_SHIFT.swingTime;
    robot.chargeAngle = view.angle;
    game.events.push({ type: "dayShiftSwings", x: robot.x, y: robot.y });
    return;
  }
  /* After a swing it needs a moment. That's the player's chance. */
  const isRecovering = robot.cooldown > 0 && view.distance < DAY_SHIFT.swingsWithin;
  if (isRecovering) return;
  const angle = angleToChase(game, robot, view);
  if (angle !== null) walkSafely(game, robot, angle, robotSpeed(robot) * lurch(robot) * seconds);
}

/* ---------- on the floor ---------- */

/* Called instead of breaking it. */
export function fallDown(game: Game, robot: Robot, method: HitMethod) {
  robot.health = 0;
  const isSilent = method === "backstab";
  if (robot.timesDown === 0) {
    game.kills++;
    if (isSilent) game.silentKills++;
  }
  game.events.push({ type: "dayShiftFalls", x: robot.x, y: robot.y, height: robot.z + heightOf(robot) / 2 });
  makeNoise(game, robot, isSilent ? LOUDNESS.walking : LOUDNESS.landing);
  game.wrecks.push({
    ...placeToLie(game, robot),
    kind: robot.kind,
    fallen: {
      facing: robot.facing,
      look: robot.look,
      fellAt: game.time,
      risesAt: game.time + DAY_SHIFT.liesFor + game.random() * DAY_SHIFT.liesForSpread,
      times: robot.timesDown + 1,
    },
  });
}

/* Nobody falls into the void. Their card would be gone. */
function placeToLie({ level }: Game, { x, y }: Robot): Point {
  if (!isVoid(level, x, y)) return { x, y };
  const places: Point[] = [];
  for (let offsetY = -3; offsetY <= 3; offsetY++) {
    for (let offsetX = -3; offsetX <= 3; offsetX++) {
      const place = { x: Math.floor(x) + offsetX + 0.5, y: Math.floor(y) + offsetY + 0.5 };
      if (!isSolid(level, place.x, place.y) && !isVoid(level, place.x, place.y)) places.push(place);
    }
  }
  return closestTo({ x, y }, places) ?? { x, y };
}

/* From 0 to 1. In the last seconds before it gets up, something in there is trying. */
export function twitchOf({ time }: Pick<Game, "time">, { fallen, isStill }: Wreck): number {
  if (!fallen || isStill) return 0;
  const share = 1 - (fallen.risesAt - time) / DAY_SHIFT.twitchesFor;
  return Math.max(0, Math.min(1, share));
}

/* Called every step. */
export function updateFallen(game: Game, seconds: number) {
  sayWhatSheThinks(game);
  for (const wreck of [...game.wrecks]) {
    const { fallen, isStill, x, y } = wreck;
    if (!fallen || isStill) continue;
    if (haveAllStopped(game)) fallen.risesAt = Infinity;
    const beats = (time: number) => Math.floor(time / DAY_SHIFT.twitchesEvery);
    const isTwitching = twitchOf(game, wreck) > 0;
    if (isTwitching && beats(game.time) !== beats(game.time - seconds)) {
      game.events.push({ type: "dayShiftTwitches", x, y });
    }
    if (game.time >= fallen.risesAt) getUp(game, wreck);
  }
}

/* A moment after the first battery, after Paula's, and after the last card. */
function sayWhatSheThinks(game: Game) {
  const { thinksOf, time } = game;
  if (!thinksOf || time < thinksOf.until) return;
  game.thinksOf = null;
  game.events.push({ type: "chanThinks", line: thinksOf.line });
}

function getUp(game: Game, wreck: Wreck) {
  const fallen = wreck.fallen!;
  game.wrecks = game.wrecks.filter((other) => other !== wreck);
  const robot = createRobot(game, "dayshift", wreck, "patrol");
  const eyes = { x: robot.x, y: robot.y, z: robot.z + heightOf(robot) };
  const isNear = distanceBetween(robot, game.player) < DAY_SHIFT.remembersWithin;
  Object.assign(robot, {
    facing: fallen.facing,
    look: fallen.look,
    isAtWindow: fallen.look === PAULA,
    timesDown: fallen.times,
    health: Math.round(robot.health * DAY_SHIFT.healthAfter),
    risesUntil: game.time + DAY_SHIFT.riseTime,
    restTime: 1,
  });
  game.robots.push(robot);
  game.events.push({ type: "dayShiftRises", x: robot.x, y: robot.y });
  if (isNear && !robot.isAtWindow && hasLineOfSight(game.level, eyes, eyesOf(game.player))) startHunting(game, robot);
}

/* 0 while it's still lying down, 1 when it stands. */
export function howFarRisen({ time }: Pick<Game, "time">, { risesUntil }: Robot): number {
  return Math.min(1, 1 - Math.max(0, risesUntil - time) / DAY_SHIFT.riseTime);
}

/* ---------- pulling out the battery ---------- */

export function fallenInReach({ wrecks, player }: Pick<Game, "wrecks" | "player">): Wreck | null {
  const inReach = wrecks.filter((wreck) => {
    return wreck.fallen && !wreck.isStill && distanceBetween(wreck, player) < DAY_SHIFT.pullReach;
  });
  inReach.sort((first, second) => distanceBetween(first, player) - distanceBetween(second, player));
  return inReach[0] ?? null;
}

/* Called every step. It takes two hands and a while, and letting go means starting again. */
export function updatePulling(game: Game, isHolding: boolean, seconds: number) {
  const wreck = isHolding ? fallenInReach(game) : null;
  if (!wreck) {
    game.pulledFor = 0;
    return;
  }
  if (game.pulledFor === 0) game.events.push({ type: "batteryGrabbed" });
  game.pulledFor += seconds;
  if (game.pulledFor < DAY_SHIFT.pullTime) return;
  const { player, broken } = game;
  game.pulledFor = 0;
  wreck.isStill = true;
  broken.dayshift = (broken.dayshift ?? 0) + 1;
  player.battery = Math.min(PLAYER.maxBattery, player.battery + DAY_SHIFT.charge);
  const { look } = wreck.fallen!;
  const isFirst = game.timeCards.length === 0;
  takeCard(game, look);
  const until = game.time + PUNCH_CLOCK.thinksFor;
  if (look === PAULA) game.thinksOf = { line: "paula", until };
  else if (isFirst) game.thinksOf = { line: "firstBattery", until };
  game.events.push({ type: "batteryPulled", look, x: wreck.x, y: wreck.y });
}
