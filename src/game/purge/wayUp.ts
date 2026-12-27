/* The way back up. After NEXUS the player has to walk, because the lift only goes down. Every floor is
   exactly how they left it: the same doors, the same wrecks. Some of the wrecks get back up. */

import { FLOOR_COUNT, NIGHT_SHIFT, WAY_UP } from "./config";
import { breakDoor } from "./damage";
import { createDog } from "./dog";
import { createMemory } from "./floorMemory";
import { clearFloor, enterFloor, startFloor } from "./floors";
import { countStepsTo, distanceBetween, hasLineOfSight, stepsAt } from "./geometry";
import { createHelpdesk } from "./helpdesk";
import { HELPDESK_FLOOR } from "./helpdeskConfig";
import { floorAt } from "./level";
import { openAtOnce } from "./metalDoors";
import { arriveThrough } from "./passage";
import { openTickets } from "./pickUp";
import { eyesOf } from "./player";
import { saveRun } from "./savedRun";
import { angleOfLongestView } from "./securityCameras";
import { createRobot, dropItem, isArena } from "./spawn";
import { enterSpecialFloor } from "./specialFloors";
import { hasEverybodyLeft } from "./timeCards";
import type { FloorMemory, Game, ItemKind, Point, Robot, RobotKind, Wreck } from "./types";

/* ---------- leaving NEXUS ---------- */

/* He was lying on these. */
const UNDER_NEXUS: ItemKind[] = ["heal", "heal", "heal", "heal", "plate", "battery", "staples", "toner"];

/* Called when the player has decided what happens to him. */
export function startWayUp(game: Game, nexus: Robot, spared: boolean) {
  game.wayUp = {
    startedAt: game.time,
    dog: spared ? createDog(nexus) : null,
    hasBadge: false,
    risen: 0,
  };
  game.robots = game.robots.filter((robot) => robot !== nexus);
  if (!spared) game.wrecks.push({ x: nexus.x, y: nexus.y, kind: "nexus" });
  UNDER_NEXUS.forEach((kind, index) => {
    const angle = (index / UNDER_NEXUS.length) * Math.PI * 2;
    dropItem(game, kind, { x: nexus.x + Math.cos(angle), y: nexus.y + Math.sin(angle) });
  });
}

/* The stairs are where the player came in. They were there all the time. */
function openStairs(game: Game) {
  game.exit = { x: Math.floor(game.entrance.x), y: Math.floor(game.entrance.y) };
  game.liftPowered = true;
  game.events.push({ type: "stairsOpen" });
}

/* One floor closer to home. */
export function goUp(game: Game) {
  saveRun(game);
  climbOn(game);
}

export function climbOn(game: Game) {
  if (game.floor === FLOOR_COUNT - 1 && !game.special) enterSpecialFloor(game, "meeting");
  else if (game.floor === 0) enterSpecialFloor(game, "morning");
  else climbTo(game, game.floor - 1);
  arriveThrough(game, "dark");
}

/* ---------- the floors ---------- */

export function climbTo(game: Game, floor: number) {
  const memory = game.memories[floor] ?? inventMemory(game, floor);
  clearFloor(game, floor);
  const { entrance, lift, kills, ...things } = memory;
  Object.assign(game, things, {
    entrance,
    exit: { x: Math.floor(entrance.x), y: Math.floor(entrance.y) },
    liftPowered: true,
    nextCallAt: game.time + WAY_UP.phoneAfter,
    nextAmbushAt: game.time + WAY_UP.firstAmbush,
    nightShiftArrivesAt: nightShiftArrival(game, floor),
  });
  game.robots = game.robots.filter((robot) => !isTooCloseToStairs(robot, lift));
  for (const robot of game.robots) calmDown(robot);
  dimLights(memory);
  const { player } = game;
  Object.assign(player, { x: lift.x + 0.5, y: lift.y + 0.5 });
  const healed = Math.min(player.maxHealth, player.health + WAY_UP.healPerFloor);
  player.health = Math.max(player.health, healed);
  openWayUp(game);
  if (floor === HELPDESK_FLOOR) game.helpdesk = createHelpdesk();
  openTickets(game);
  bringBadge(game, lift);
  game.wayUp!.risen = 0;
  startFloor(game);
  player.angle = angleOfLongestView(game, eyesOf(player));
  game.events.push({ type: "climbs", floor, line: describeFloor(game, kills) });
}

/* It leaves people alone who walk with a big dog. */
function nightShiftArrival({ time, wayUp }: Game, floor: number): number {
  const staysAway = wayUp!.dog !== null || floor === 0;
  return staysAway ? Infinity : time + NIGHT_SHIFT.firstArrival * WAY_UP.nightShiftHurry;
}

/* Only when somebody starts halfway, which is what the tests do. */
function inventMemory(game: Game, floor: number): FloorMemory {
  enterFloor(game, floor);
  return createMemory(game);
}

/* Harsh is fine. Dying at the door isn't. */
function isTooCloseToStairs(robot: Robot, lift: Point): boolean {
  return robot.kind === "dialup" && distanceBetween(robot, lift) < WAY_UP.quietAroundStairs;
}

function calmDown(robot: Robot) {
  if (robot.awareness === "hunting") robot.awareness = "patrol";
  Object.assign(robot, { suspicion: 0, lostFor: 0, windup: 0, stunTime: 0, patrolGoal: null });
}

/* Most of the lamps that still worked have given up. */
function dimLights({ level }: FloorMemory) {
  for (let index = 0; index < level.light.length; index++) level.light[index] *= WAY_UP.lightLeft;
}

/* The player may have shut the door behind them on the way down. */
function openWayUp(game: Game) {
  const { level, player, entrance } = game;
  const hasRoute = () => stepsAt(level, countStepsTo(level, entrance), player) >= 0;
  if (hasRoute()) return;
  for (const door of level.metalDoors) openAtOnce(level, door);
  if (hasRoute()) return;
  level.tiles.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (tile === "D") breakDoor(game, x, y);
    });
  });
}

/* ---------- what ISW-Chan says about it ---------- */

function describeFloor(game: Game, kills: number): string {
  if (game.props.some((prop) => prop.kind === "badge")) {
    return "...the small one is on this floor. i left its light on.";
  }
  switch (game.floor) {
    case 4:
      return "floor 5. ...the stairs are locked. i think it's waiting for me. can you ring the bell at the counter?";
    case 3:
      return `floor 4. ${kills} here. i counted. i always count things.`;
    case 2:
      return "floor 3. you were scared of this one. i could hear it.";
    case 1:
      return "floor 2. they're still eating. ...they'll want to share. say no.";
    default: {
      if (hasEverybodyLeft(game)) return "floor 1. ...it's empty. they all went home. you did that.";
      const minutes = Math.max(1, Math.round(game.time / 60));
      return `floor 1. you walked past here ${minutes} minutes ago. you were louder then.`;
    }
  }
}

/* ---------- what was left behind ---------- */

/* When the Intern died somewhere the player can't go back to, somebody brought its badge here. */
function bringBadge(game: Game, lift: Point) {
  const { internDiedAt } = game;
  if (!internDiedAt || internDiedAt.floor !== game.floor || !internDiedAt.isElsewhere) return;
  if (game.props.some((prop) => prop.kind === "badge")) return;
  game.props.push({ kind: "badge", x: lift.x + 0.5, y: lift.y - 0.6 });
}

export function updateWayUp(game: Game) {
  if (!game.wayUp || game.special !== null) return;
  if (isArena(game)) {
    const isTime = game.time > game.wayUp.startedAt + WAY_UP.stairsOpenAfter;
    if (isTime && !game.liftPowered) openStairs(game);
    return;
  }
  pickUpBadge(game);
  wakeWrecks(game);
}

function pickUpBadge(game: Game) {
  const badge = game.props.find((prop) => {
    return prop.kind === "badge" && distanceBetween(prop, game.player) < WAY_UP.badgeReach;
  });
  if (!badge) return;
  game.props = game.props.filter((prop) => prop !== badge);
  game.wayUp!.hasBadge = true;
  game.events.push({ type: "badgeFound" });
}

const CAN_GET_UP: RobotKind[] = ["sweeper", "drone", "walker", "crawler", "mouse", "firewall"];

/* Every wreck gets one chance, at the moment the player walks past it. */
function wakeWrecks(game: Game) {
  const { player, level } = game;
  const wayUp = game.wayUp!;
  if (game.time - game.floorStartedAt < WAY_UP.wrecksLieStillFor) return;
  for (const wreck of [...game.wrecks]) {
    if (wreck.isStill || wreck.fallen || distanceBetween(wreck, player) > WAY_UP.wakesWithin) continue;
    const middle = { ...wreck, z: floorAt(level, wreck.x, wreck.y) + 0.3 };
    if (!hasLineOfSight(level, eyesOf(player), middle)) continue;
    const canRise = CAN_GET_UP.includes(wreck.kind) && wayUp.risen < WAY_UP.mostRise;
    if (canRise && game.random() < WAY_UP.riseChance) raise(game, wreck);
    else wreck.isStill = true;
  }
}

function raise(game: Game, wreck: Wreck) {
  game.wayUp!.risen++;
  game.wrecks = game.wrecks.filter((other) => other !== wreck);
  const robot = createRobot(game, wreck.kind, wreck, "hunting");
  robot.maxHealth = Math.round(robot.maxHealth * WAY_UP.healthLeft);
  robot.health = robot.maxHealth;
  robot.isBroken = true;
  robot.risesUntil = game.time + WAY_UP.riseTime;
  robot.stunTime = WAY_UP.riseTime;
  game.robots.push(robot);
  game.events.push({ type: "wreckRises", x: robot.x, y: robot.y });
}

/* From 0, still on the floor, to 1. */
export function howFarUp(game: Game, robot: Robot): number {
  const left = Math.max(0, robot.risesUntil - game.time) / WAY_UP.riseTime;
  return 1 - left;
}

/* Jonas can hear somebody on the stairs. */
export function isJonasCalling(game: Game): boolean {
  return game.wayUp !== null && game.floor === 1;
}

export const JONAS_LAST_CALL =
  "hello? it's jonas. from the lab. i can hear somebody on the stairs. are you going home? " +
  "...that's good. could you leave a light on? it's really cold in here.";
