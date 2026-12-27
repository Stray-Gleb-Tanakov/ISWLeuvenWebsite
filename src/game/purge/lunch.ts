/* The Lunch Break: somebody from the canteen who went to eat in 2019. It has a paper shredder for a mouth, and
   it eats everything. It's slower than somebody who walks, and it never stops. First it opens its arms, then it
   grabs, and then the player has to tear themselves loose, if they are still strong enough for that.

   Nobody can break one. It sinks to its knees with its mouth open, stays there for half a minute, and gets up
   again. In the meantime somebody can reach in and take back what it has swallowed. */

import { makeNoise, startHunting } from "./awareness";
import { hurtInternNear } from "./intern";
import { LOUDNESS, PLAYER } from "./config";
import { LUNCH } from "./canteenConfig";
import { damagePlayer, killPlayer, pushPlayer } from "./damage";
import {
  angleDifference,
  angleTo,
  castRay,
  distanceBetween,
  hasLineOfSight,
  moveWithCollision,
  normalizeAngle,
} from "./geometry";
import { leaveLocker } from "./hiding";
import { eyesOf, takeItem } from "./player";
import { angleToChase, robotSpeed, type View } from "./robotActions";
import { heightOf, robotCentre, walkSafely } from "./robotBody";
import { createRobot, dropItem } from "./spawn";
import { haveAllStopped } from "./peace";
import type { Belly, Fed, Game, HitMethod, Input, Point, Robot, Wreck } from "./types";

const KILLER = "the Lunch Break";
const EATEN = `${KILLER}. you were delicious`;

/* ---------- walking ---------- */

/* Down a corridor, and around a corner when it comes to one. It only turns back when there's nothing else. */
export function pickCorridor(game: Game, robot: Robot): Point | null {
  const turns = game.random() < 0.5 ? [0, 1, -1, 2] : [0, -1, 1, 2];
  const centre = robotCentre(robot);
  const straight = Math.round(robot.facing / (Math.PI / 2));
  for (const turn of turns) {
    const isTurningEarly = turn === 0 && game.random() < 0.3;
    if (isTurningEarly) continue;
    const angle = (straight + turn) * (Math.PI / 2);
    const free = castRay(game.level, centre, angle, 0, 8).distance;
    if (free < 2.4) continue;
    const distance = Math.min(free - 1, 2 + game.random() * 5);
    return { x: robot.x + Math.cos(angle) * distance, y: robot.y + Math.sin(angle) * distance };
  }
  return null;
}

/* One side after the other. */
const lurch = ({ age }: Robot) => 0.45 + 1.1 * Math.max(0, Math.sin(age * LUNCH.lurchesPerSecond * Math.PI * 2)) ** 0.7;

function speedOf(game: Game, robot: Robot): number {
  const isHungry = robot.belly === null;
  const share = game.wrapped ? LUNCH.smellsPaper : isHungry ? LUNCH.hungry : 1;
  return robotSpeed(robot) * lurch(robot) * share;
}

const isLevelWith = (robot: Robot, { z }: { z: number }) => Math.abs(robot.z - z) < 0.7;

/* ---------- hunting ---------- */

export function updateLunch(game: Game, robot: Robot, view: View, seconds: number) {
  if (robot.windup > 0) {
    closeArms(game, robot, view, seconds);
    return;
  }
  const isBusyEating = robot.mealTime > 0 && view.distance > LUNCH.leavesMealFor;
  if (isBusyEating) {
    chew(game, robot, seconds);
    return;
  }
  robot.mealTime = 0;
  const isClose = view.distance < LUNCH.opensWithin && isLevelWith(robot, game.player);
  if (isClose && view.canSee && robot.cooldown <= 0 && !game.grab) {
    robot.windup = LUNCH.openTime;
    robot.chargeAngle = view.angle;
    game.events.push({ type: "lunchOpens", x: robot.x, y: robot.y });
    return;
  }
  /* After a miss it stands there for a moment with its mouth full of nothing. */
  if (robot.cooldown > 0 && view.distance < LUNCH.opensWithin) return;
  const meal = view.distance > LUNCH.leavesMealFor ? findMeal(game, robot) : null;
  if (meal) {
    goToMeal(game, robot, meal, seconds);
    return;
  }
  chase(game, robot, view, seconds);
}

/* Straight at the player, and around whatever stands in between. */
function chase(game: Game, robot: Robot, view: View, seconds: number) {
  robot.stuckTime = Math.max(0, robot.stuckTime - seconds);
  const isGoingAround = robot.stuckTime > 0;
  const angle = angleToChase(game, robot, { ...view, canSee: view.canSee && !isGoingAround }) ?? view.angle;
  const hasHitSomething = walkSafely(game, robot, angle, speedOf(game, robot) * seconds);
  if (hasHitSomething && !isGoingAround) robot.stuckTime = LUNCH.goesAroundFor;
}

/* It leans forward while its arms close, so one step back isn't enough. */
function closeArms(game: Game, robot: Robot, view: View, seconds: number) {
  robot.windup -= seconds;
  robot.facing = robot.chargeAngle;
  if (robot.windup > 0) {
    if (view.distance > LUNCH.closest) walkSafely(game, robot, robot.chargeAngle, LUNCH.lungeSpeed * seconds);
    return;
  }
  robot.windup = 0;
  robot.cooldown = LUNCH.pause;
  hurtInternNear(game, robot, LUNCH.grabsWithin);
  const isBeside = angleDifference(view.angle, robot.chargeAngle) > LUNCH.arc;
  const isGone = view.distance > LUNCH.grabsWithin || isBeside || !isLevelWith(robot, game.player);
  if (isGone || game.grab) {
    game.events.push({ type: "lunchMisses", x: robot.x, y: robot.y });
    return;
  }
  grabPlayer(game, robot);
}

/* ---------- eating paper ---------- */

/* What is left of a copy, or a copy that comes too close. */
function findMeal({ wrecks, robots, level }: Game, robot: Robot): Point | null {
  const paper: Point[] = [
    ...wrecks.filter(({ kind }) => kind === "copy"),
    ...robots.filter(({ kind, health }) => kind === "copy" && health > 0),
  ];
  const centre = robotCentre(robot);
  const near = paper.filter((point) => {
    const isNear = distanceBetween(point, robot) < LUNCH.smellsWithin;
    return isNear && hasLineOfSight(level, centre, { x: point.x, y: point.y, z: robot.z + 0.3 });
  });
  near.sort((first, second) => distanceBetween(first, robot) - distanceBetween(second, robot));
  return near[0] ?? null;
}

function goToMeal(game: Game, robot: Robot, meal: Point, seconds: number) {
  const angle = angleTo(robot, meal);
  robot.facing = angle;
  if (distanceBetween(robot, meal) > LUNCH.bitesInto) {
    walkSafely(game, robot, angle, speedOf(game, robot) * seconds);
    return;
  }
  robot.mealTime = LUNCH.mealTime;
  game.wrecks = game.wrecks.filter((wreck) => wreck !== meal);
  for (const copy of game.robots) if (copy === meal) copy.health = 0;
  game.events.push({ type: "lunchEats", x: robot.x, y: robot.y });
}

function chew(game: Game, robot: Robot, seconds: number) {
  const before = robot.mealTime;
  robot.mealTime = Math.max(0, before - seconds);
  if (Math.floor(before) !== Math.floor(robot.mealTime)) {
    game.events.push({ type: "lunchEats", x: robot.x, y: robot.y });
  }
}

/* ---------- it has the player ---------- */

export const grabberOf = ({ grab, robots }: Pick<Game, "grab" | "robots">): Robot | null => {
  return robots.find(({ id }) => id === grab?.robotId) ?? null;
};

export function grabPlayer(game: Game, robot: Robot) {
  const { player } = game;
  leaveLocker(game);
  const isMeal = player.health <= LUNCH.eatsBelow;
  game.grab = { by: "lunch", robotId: robot.id, time: 0, tornFor: 0, isMeal, isFirst: false, letsGoAt: null };
  Object.assign(player, { speedX: 0, speedY: 0 });
  game.openTerminal = null;
  game.events.push({ type: "lunchGrabs", x: robot.x, y: robot.y });
  if (isMeal) return;
  damagePlayer(game, LUNCH.grabDamage, robot, EATEN);
  if (game.status === "dead") swallowPlayer(game, robot);
}

/* Nobody dies in its hands without being eaten. See swallowing.ts. */
function swallowPlayer(game: Game, robot: Robot) {
  if (!game.bodyFall) return;
  game.grab = null;
  Object.assign(game.bodyFall, { eatenBy: robot.id, eyesWere: eyesOf(game.player).z });
  game.events.push({ type: "playerEaten" });
}

/* Called every step. */
export function updateGrab(game: Game, input: Input, seconds: number) {
  const { grab, player } = game;
  if (grab?.by !== "lunch") return;
  const robot = grabberOf(game);
  /* A staple in its teeth, or something worse. */
  if (!robot || robot.stunTime > 0) {
    letGo(game, robot);
    return;
  }
  const before = grab.time;
  grab.time += seconds;
  lookIntoMouth(game, robot, seconds);
  const angle = angleTo(robot, player);
  robot.facing = angle;
  if (distanceBetween(robot, player) > LUNCH.closest) walkSafely(game, robot, angle, LUNCH.lungeSpeed * seconds);

  if (game.dayOff && grab.time > LUNCH.spitsOutAfter) {
    letGo(game, robot);
    return;
  }
  const bites = (time: number) => Math.floor(time / LUNCH.biteEvery);
  if (bites(before) !== bites(grab.time)) {
    game.events.push({ type: "lunchBites", x: robot.x, y: robot.y });
    if (!grab.isMeal) damagePlayer(game, LUNCH.biteDamage, robot, EATEN);
    if (game.status === "dead") {
      swallowPlayer(game, robot);
      return;
    }
  }
  if (grab.isMeal && grab.time > LUNCH.eatTime) {
    killPlayer(game, robot, EATEN);
    swallowPlayer(game, robot);
    return;
  }
  grab.tornFor = input.use ? grab.tornFor + seconds : Math.max(0, grab.tornFor - seconds);
  if (grab.tornFor < LUNCH.tearTime || grab.isMeal) return;
  game.events.push({ type: "tornLoose" });
  letGo(game, robot);
}

/* There is nothing else to look at. */
function lookIntoMouth({ player }: Game, robot: Robot, seconds: number) {
  const turn = normalizeAngle(angleTo(player, robot) - player.angle);
  const share = Math.min(1, seconds * 9);
  player.angle = normalizeAngle(player.angle + turn * share);
  player.pitch += (0.04 - player.pitch) * share;
}

function letGo(game: Game, robot: Robot | null) {
  game.grab = null;
  if (!robot) return;
  robot.stunTime = Math.max(robot.stunTime, LUNCH.letsGoFor);
  robot.cooldown = LUNCH.pause;
  pushPlayer(game, angleTo(robot, game.player), LUNCH.push);
}

/* ---------- hitting it ---------- */

/* What's left of a hit. From the front most of it lands on a steel case. */
export function throughArmour(robot: Robot, source: Point, damage: number): number {
  const isFromFront = angleDifference(angleTo(robot, source), robot.facing) < LUNCH.frontArc;
  const isHelpless = robot.stunTime > 0 || robot.awareness !== "hunting";
  return isFromFront && !isHelpless ? damage * LUNCH.frontArmour : damage;
}

/* Everybody knows what a staple does to a shredder. Another one right after that doesn't make it any worse. */
export function jam(game: Game, robot: Robot) {
  if (game.time < robot.jamsAgainAt) return;
  robot.jamsAgainAt = game.time + LUNCH.jamTime + LUNCH.swallowTime;
  robot.stunTime = LUNCH.jamTime;
  robot.windup = 0;
  robot.mealTime = 0;
  game.events.push({ type: "lunchJams", x: robot.x, y: robot.y });
}

/* ---------- on its knees ---------- */

/* Called instead of breaking it. */
export function lunchFalls(game: Game, robot: Robot, method: HitMethod) {
  robot.health = 0;
  if (robot.timesDown === 0) {
    game.kills++;
    if (method === "backstab") game.silentKills++;
  }
  makeNoise(game, robot, LOUDNESS.landing);
  game.events.push({ type: "lunchFalls", x: robot.x, y: robot.y, height: robot.z + heightOf(robot) / 2 });
  game.wrecks.push({
    x: robot.x,
    y: robot.y,
    kind: "lunch",
    fed: {
      facing: robot.facing,
      mouth: mouthOf(robot),
      belly: robot.belly,
      fellAt: game.time,
      risesAt: game.time + LUNCH.liesFor + game.random() * LUNCH.liesForSpread,
      times: robot.timesDown + 1,
    },
  });
}

/* Right in front of it. */
const mouthOf = ({ x, y, facing }: Robot): Point => {
  return { x: x + Math.cos(facing) * LUNCH.mouthAt, y: y + Math.sin(facing) * LUNCH.mouthAt };
};

/* From 0 to 1, in the last seconds before it gets up. */
export function hungerOf({ time }: Pick<Game, "time">, { fed }: Wreck): number {
  if (!fed) return 0;
  return Math.max(0, Math.min(1, 1 - (fed.risesAt - time) / LUNCH.twitchesFor));
}

/* Called every step. */
export function updateLying(game: Game, seconds: number) {
  for (const wreck of [...game.wrecks]) {
    const { fed, x, y } = wreck;
    if (!fed) continue;
    if (haveAllStopped(game)) fed.risesAt = Infinity;
    const beats = (time: number) => Math.floor(time / LUNCH.twitchesEvery);
    const isTwitching = hungerOf(game, wreck) > 0 && beats(game.time) !== beats(game.time - seconds);
    if (isTwitching) game.events.push({ type: "lunchTwitches", x, y });
    if (game.time >= fed.risesAt) getUp(game, wreck);
  }
}

function getUp(game: Game, wreck: Wreck) {
  const fed = wreck.fed!;
  const hadArmInside = game.pulledFor > 0 && lunchInReach(game) === wreck;
  game.wrecks = game.wrecks.filter((other) => other !== wreck);
  const robot = createRobot(game, "lunch", wreck, "patrol");
  Object.assign(robot, {
    facing: fed.facing,
    belly: fed.belly,
    timesDown: fed.times,
    health: Math.round(robot.health * LUNCH.healthAfter),
    risesUntil: game.time + LUNCH.riseTime,
    restTime: 1,
  });
  game.robots.push(robot);
  game.events.push({ type: "lunchRises", x: robot.x, y: robot.y });
  const isNear = distanceBetween(robot, game.player) < LUNCH.remembersWithin;
  const eyes = { x: robot.x, y: robot.y, z: robot.z + heightOf(robot) };
  if (isNear && hasLineOfSight(game.level, eyes, eyesOf(game.player))) startHunting(game, robot);
  if (!hadArmInside) return;
  game.pulledFor = 0;
  damagePlayer(game, LUNCH.caughtDamage, robot, `${KILLER}. your arm was still in there`);
  pushPlayer(game, angleTo(robot, game.player), LUNCH.push);
}

/* 0 while it's still on its knees, 1 when it stands. */
export const howFarUpAgain = ({ time }: Pick<Game, "time">, { risesUntil }: Robot): number => {
  return Math.min(1, 1 - Math.max(0, risesUntil - time) / LUNCH.riseTime);
};

/* ---------- reaching into its mouth ---------- */

export function lunchInReach({ wrecks, player }: Pick<Game, "wrecks" | "player">): Wreck | null {
  const inReach = wrecks.filter(({ fed }) => {
    return fed && fed.belly !== null && distanceBetween(fed.mouth, player) < LUNCH.reach;
  });
  inReach.sort((first, second) => distanceBetween(first, player) - distanceBetween(second, player));
  return inReach[0] ?? null;
}

/* Called every step while there is one in reach. Letting go means starting again. */
export function updateReaching(game: Game, isHolding: boolean, seconds: number) {
  const wreck = lunchInReach(game);
  if (!wreck || !isHolding) {
    game.pulledFor = 0;
    return;
  }
  if (game.pulledFor === 0) game.events.push({ type: "armGoesIn" });
  game.pulledFor += seconds;
  standAtMouth(game, wreck.fed!, seconds);
  if (game.pulledFor < LUNCH.reachTime) return;
  game.pulledFor = 0;
  const { belly } = wreck.fed!;
  wreck.fed!.belly = null;
  game.events.push({ type: "bellyEmptied", belly: belly!, x: wreck.x, y: wreck.y });
  takeOut(game, belly!);
}

/* Right in front of it, and looking down its throat. */
function standAtMouth({ player, level }: Game, { mouth, facing }: Fed, seconds: number) {
  const place = {
    x: mouth.x + Math.cos(facing) * LUNCH.armsLength,
    y: mouth.y + Math.sin(facing) * LUNCH.armsLength,
  };
  const step = Math.min(distanceBetween(player, place), LUNCH.stepsThere * seconds);
  const way = angleTo(player, place);
  moveWithCollision(level, player, Math.cos(way) * step, Math.sin(way) * step, PLAYER.body);

  const share = Math.min(1, seconds * 7);
  const down = (LUNCH.mouthHeight - PLAYER.eyeHeight) / LUNCH.armsLength;
  player.angle = normalizeAngle(player.angle + normalizeAngle(angleTo(player, mouth) - player.angle) * share);
  player.pitch += (down - player.pitch) * share;
}

function takeOut(game: Game, belly: Belly) {
  if (belly === "fuse") takeItem(game, "fuse");
  /* The gun comes with the toner that's in it. */
  if (belly === "shredder") takeItem(game, "toner");
  if (belly === "leftovers" && !takeItem(game, "heal")) dropItem(game, "heal", game.player);
}
