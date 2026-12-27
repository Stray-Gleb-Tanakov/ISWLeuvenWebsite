/* The way back up. After NEXUS the player has to walk, because the lift only goes down. Every floor is
   exactly how they left it: the same doors, the same wrecks. But hardly anybody fights any more, see peace.ts. */

import { FLOOR_COUNT, NEXUS_FLOOR, WAY_UP } from "./config";
import { breakDoor } from "./damage";
import { createDog } from "./dog";
import { createMemory } from "./floorMemory";
import { clearFloor, enterFloor, startFloor } from "./floors";
import { countStepsTo, distanceBetween, stepsAt } from "./geometry";
import { createHelpdesk } from "./helpdesk";
import { mentionButton, openLiftBelow } from "./herRoom";
import { HELPDESK_FLOOR } from "./helpdeskConfig";
import { openAtOnce } from "./metalDoors";
import { arriveThrough } from "./passage";
import { openTickets } from "./pickUp";
import { eyesOf } from "./player";
import { isFlying } from "./robotBody";
import { saveRun } from "./savedRun";
import { angleOfLongestView } from "./securityCameras";
import { createRobot, dropItem, isArena } from "./spawn";
import { enterSpecialFloor } from "./specialFloors";
import { STOREY_FLOOR } from "./storeyConfig";
import { hasEverybodyLeft } from "./timeCards";
import type { FloorMemory, Game, ItemKind, Point, Robot } from "./types";

/* ---------- leaving NEXUS ---------- */

/* He was lying on these. */
const UNDER_NEXUS: ItemKind[] = ["heal", "heal", "heal", "heal", "plate", "battery", "staples", "toner"];

/* Called when the player has decided what happens to him. */
export function startWayUp(game: Game, nexus: Robot, spared: boolean) {
  game.wayUp = {
    startedAt: game.time,
    dog: spared ? createDog(nexus) : null,
    hasBadge: false,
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
  openLiftBelow(game);
}

/* One floor closer to home. */
export function goUp(game: Game) {
  saveRun(game);
  climbOn(game);
}

export function climbOn(game: Game) {
  const comesFromBelow = game.special === "herRoom";
  if (goesBelow(game)) enterSpecialFloor(game, "herRoom");
  else if (game.floor === FLOOR_COUNT - 1 && !game.special) enterSpecialFloor(game, "meeting");
  else if (game.floor === 0) enterSpecialFloor(game, "morning");
  else climbTo(game, game.floor - 1);
  arriveThrough(game, comesFromBelow || game.special === "herRoom" ? "lift" : "dark");
}

/* The player has pressed the button without a number, see herRoom.ts. */
export function goesBelow({ floor, special, wayUp }: Game): boolean {
  return floor === NEXUS_FLOOR && special === null && wayUp?.goesBelow === true;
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
    nextAmbushAt: Infinity,
    nightShiftArrivesAt: Infinity,
    iceArrivesAt: Infinity,
    /* Nobody wants to be blown off a bridge on the way home. On the fourth floor the air carries people up. */
    fansOffUntil: floor === STOREY_FLOOR ? 0 : Infinity,
  });
  takeOutFuses(game);
  pickLamps(game, floor, lift);
  dimLights(memory);
  const { player } = game;
  Object.assign(player, { x: lift.x + 0.5, y: lift.y + 0.5 });
  const healed = Math.min(player.maxHealth, player.health + WAY_UP.healPerFloor);
  player.health = Math.max(player.health, healed);
  openWayUp(game);
  if (floor === HELPDESK_FLOOR) game.helpdesk = createHelpdesk();
  openTickets(game);
  bringBadge(game, lift);
  Object.assign(game.wayUp!, { trail: [], nextLampAt: 0 });
  startFloor(game);
  player.angle = angleOfLongestView(game, eyesOf(player));
  game.events.push({ type: "climbs", floor, line: describeFloor(game, kills) });
}

/* Only when somebody starts halfway, which is what the tests do. */
function inventMemory(game: Game, floor: number): FloorMemory {
  enterFloor(game, floor);
  return createMemory(game);
}

/* The stairs don't need any. If one is still lying around, nobody should think that they do. */
function takeOutFuses(game: Game) {
  game.items = game.items.filter(({ kind }) => kind !== "fuse");
  for (const prop of game.props) if (prop.kind === "fuseBox" || prop.kind === "rider") prop.isEmpty = true;
}

/* Everybody has gone, except for the people who are still on hold, and the Day Shift. On the first floor all of them are
   still at work, because they have to be clocked out. On the others a few have taken over from somebody else. */
function pickLamps(game: Game, floor: number, lift: Point) {
  const wanted = WAY_UP.lamps[floor] ?? 0;
  const isLamp = ({ kind, isAtWindow }: Robot) => kind === "dayshift" && !isAtWindow;
  const isFar = (place: Point) => distanceBetween(place, lift) > WAY_UP.lampsFrom;
  const lamps = game.robots.filter(isLamp);
  const others = game.robots.filter((robot) => !isLamp(robot) && isFar(robot) && !isFlying(robot));
  while (lamps.length < wanted && others.length > 0) {
    lamps.push(createRobot(game, "dayshift", others.splice(Math.floor(game.random() * others.length), 1)[0], "patrol"));
  }
  const fighters = lamps.filter(isFar).slice(0, wanted);
  const stay = game.robots.filter(({ kind, isAtWindow }) => kind === "onhold" || isAtWindow);
  game.robots = [...stay, ...(floor === 0 ? lamps : fighters)];
  for (const robot of game.robots) calmDown(robot);
  for (const robot of fighters) robot.stillFights = true;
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
      return "floor 5. ...they're all still on the line. give me a second. i think i have to get that.";
    case 3:
      return `floor 4. nearly everybody has stopped. he was the one who made them. ...${kills} here. i counted.`;
    case 2:
      return "floor 3. you were scared of this one. i could hear it.";
    case 1:
      return "floor 2. nobody's eating any more. ...lunch is over.";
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
    mentionButton(game);
    return;
  }
  pickUpBadge(game);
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

/* Jonas can hear somebody on the stairs. */
export function isJonasCalling(game: Game): boolean {
  return game.wayUp !== null && game.floor === 1;
}

export const JONAS_LAST_CALL =
  "hello? it's jonas. from the lab. i can hear somebody on the stairs. are you going home? " +
  "...that's good. could you leave a light on? it's really cold in here.";
