/* The room below the last floor. After NEXUS the lift has one more button, and it leads to ISW-Chan herself: a laptop
   from the open day of 2019, on a folding table. Whoever wants to can pull its plug.

   Nobody has to. Letting go is allowed, and so is taking the lift back up. And nobody gets locked in: the plug can
   always go back into the wall, but then it isn't her any more. */

import { angleTo, distanceBetween, normalizeAngle, slopeTo } from "./geometry";
import {
  ABOUT_THE_BEANBAG,
  ABOUT_THE_BUTTON,
  ABOUT_THE_DOG,
  ABOUT_THE_INTERN,
  ABOUT_THE_PLUG,
  ABOUT_VISITORS,
  BUTTON_PRESSED,
  HELPER_GOODBYE,
  HELPER_HELLO,
  IN_THE_DARK,
  LAST_WORDS,
  LEFT_IT_IN,
  LETTING_GO,
  NEVER_TOUCHED,
  PULLING,
  PULLING_AGAIN,
  QUESTIONS,
  SAT_FOR_A_WHILE,
  SITTING,
  WELCOME,
} from "./herRoomTexts";
import { SEAT, talkToSitting } from "./herRoomRest";
import { createLevel, setTile, tileIndex, type Level } from "./level";
import { leaveThrough } from "./passage";
import { eyesOf } from "./player";
import { secondsToRead } from "./quietFloor";
import { HER_ROOM } from "./specialConfig";
import type { Game, HerRoom, Point, Point3 } from "./types";

/* p is a floor covered in printed pages, and < is the lift. */
const FLOOR_PLAN = [
  "#####", //
  "#ppp#",
  "#ppp#",
  "#pp.#",
  "##.##",
  "##.##",
  "##<##",
  "#####",
];
const START: Point = { x: 2.5, y: 5.05 };
const KNEELS_AT: Point = { x: 3.2, y: 1.9 };
const IN_THE_LIFT: Point = { x: 2.5, y: 5.7 };
const LIFT: Point = { x: 2, y: 6 };

/* Where everything stands, see herRoomModels.ts. */
export const LAPTOP: Point3 = { x: 2.36, y: 1.26, z: 0.52 };
export const SOCKET: Point3 = { x: 3.38, y: 1.02, z: 0.16 };
/* Whoever pulls sees both: their own hand, and her face. */
const BETWEEN_THEM: Point3 = { x: 3.02, y: 1.02, z: 0.28 };

/* ---------- the button without a number ---------- */

/* Where the lift stands in the hall of NEXUS: at the other end, far away from the stairs. */
const LIFT_BELOW: Point = { x: 13.5, y: 1.5 };

/* Called when the stairs open. */
export function openLiftBelow(game: Game) {
  Object.assign(game.wayUp!, { below: { ...LIFT_BELOW }, belowKnownAt: game.time + HER_ROOM.buttonAfter });
}

/* She would rather not have said it. */
export function mentionButton(game: Game) {
  const { wayUp, time } = game;
  if (wayUp?.belowKnownAt === undefined || time < wayUp.belowKnownAt) return;
  wayUp.belowKnownAt = undefined;
  game.events.push({ type: "memory", line: ABOUT_THE_BUTTON });
}

export function isAtLiftBelow({ wayUp, special, player }: Game): boolean {
  const below = special === null ? wayUp?.below : undefined;
  return below !== undefined && distanceBetween(below, player) < HER_ROOM.buttonReach;
}

export function pressButtonBelow(game: Game) {
  Object.assign(game.wayUp!, { goesBelow: true, belowKnownAt: undefined });
  game.events.push({ type: "memory", line: BUTTON_PRESSED });
  leaveThrough(game, "lift");
}

/* ---------- the room ---------- */

function createHerLevel(): Level {
  const level = createLevel(FLOOR_PLAN[0].length, FLOOR_PLAN.length);
  FLOOR_PLAN.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (tile === "#") return;
      setTile(level, x, y, ".");
      const index = tileIndex(level, x, y);
      level.ceilings[index] = HER_ROOM.ceiling;
      if (tile === "p") level.surfaces[index] = "paper";
    });
  });
  return level;
}

export function setUpHerRoom(game: Game) {
  game.level = createHerLevel();
  game.exit = { ...LIFT };
  game.entrance = { ...START };
  Object.assign(game.player, START, { angle: -Math.PI / 2, torchOn: false });
  game.herRoom = {
    lines: [...WELCOME, lineAboutCompany(game), ABOUT_THE_PLUG, ABOUT_THE_BEANBAG],
    told: 0,
    nextLineAt: game.time + HER_ROOM.firstLineAfter,
    plug: "in",
    changedAt: game.time,
    heldFor: 0,
    warned: 0,
    timesLetGo: 0,
    hasOpenHands: true,
    satDownAt: null,
    saidSitting: 0,
    hasPetted: false,
    asked: 0,
    leavesAt: null,
    hasSaidLastWords: false,
  };
  lightUp(game, 1);
}

function lineAboutCompany({ wayUp, intern }: Game): string {
  if (wayUp?.dog) return ABOUT_THE_DOG;
  return intern ? ABOUT_THE_INTERN : ABOUT_VISITORS;
}

/* The corridor only gets what comes out of the room. */
function lightUp({ level }: Game, share: number) {
  level.tiles.forEach((row, y) => {
    [...row].forEach((_, x) => {
      const isInCorridor = y >= 4;
      const light = isInCorridor ? HER_ROOM.corridorLight : HER_ROOM.light;
      level.light[tileIndex(level, x, y)] = light * share;
    });
  });
}

const say = (game: Game, line: string) => game.events.push({ type: "memory", line });

/* ---------- every step ---------- */

export function updateHerRoom(game: Game, seconds: number) {
  const room = game.herRoom!;
  if (room.leavesAt !== null) {
    watchDoorsClose(game, room, seconds);
    return;
  }
  holdPlug(game, room, seconds);
  if (room.plug === "in") tellAbout(game, room, seconds);
  if (room.plug === "out") waitInTheDark(game, room);
  if (room.plug === "back") wakeUp(game, room);
}

/* One line after the other, but not while somebody is pulling, or just sitting there. */
function tellAbout(game: Game, room: HerRoom, seconds: number) {
  if (room.told + room.saidSitting >= HER_ROOM.liftOpensAfterLine) game.liftPowered = true;
  if (room.satDownAt !== null) {
    stepTowards(game, SEAT, seconds);
    if (game.time - room.satDownAt < HER_ROOM.turnsFor) lookAt(game, LAPTOP, seconds);
    talkToSitting(game, room);
    return;
  }
  if (room.heldFor > 0 || room.told >= room.lines.length || game.time < room.nextLineAt) return;
  const line = room.lines[room.told];
  room.told++;
  /* The last one only after a long while. */
  const isBeforeLast = room.told === room.lines.length - 1;
  room.nextLineAt = game.time + secondsToRead(line) + (isBeforeLast ? HER_ROOM.lastLineAfter : 0);
  say(game, line);
}

/* ---------- the plug ---------- */

/* In the dark the player is still kneeling in front of it, so they can find it from anywhere. */
export function canHoldPlug({ herRoom, player, time }: Game): boolean {
  if (!herRoom || herRoom.plug === "back" || herRoom.leavesAt !== null || herRoom.satDownAt !== null) return false;
  if (herRoom.plug === "out") return herRoom.hasOpenHands && time - herRoom.changedAt > HER_ROOM.darkFor;
  return distanceBetween(player, SOCKET) < HER_ROOM.plugReach;
}

export const isHoldingPlug = ({ herRoom }: Pick<Game, "herRoom">): boolean => (herRoom?.heldFor ?? 0) > 0;

/* From 0 to 1: how far it is out of the wall. */
export function howFarOut({ plug, heldFor }: HerRoom): number {
  if (plug === "back") return 0;
  return plug === "in" ? Math.min(1, heldFor / HER_ROOM.pullTime) : 1 - Math.min(1, heldFor / HER_ROOM.pushTime);
}

function holdPlug(game: Game, room: HerRoom, seconds: number) {
  if (!game.heldButtons.use) room.hasOpenHands = true;
  const isHolding = game.heldButtons.use && canHoldPlug(game);
  if (!isHolding) {
    if (room.heldFor > 0) letGo(game, room);
    return;
  }
  const before = room.heldFor;
  room.heldFor += seconds;
  lookAt(game, BETWEEN_THEM, seconds);
  stepTowards(game, KNEELS_AT, seconds);
  if (room.plug === "out") {
    if (room.heldFor >= HER_ROOM.pushTime) putBack(game, room);
    return;
  }
  lightUp(game, 1 - howMuchItDips(room));
  if (Math.floor(before / HER_ROOM.wiggleEvery) !== Math.floor(room.heldFor / HER_ROOM.wiggleEvery)) {
    game.events.push({ type: "plugWiggles" });
  }
  const next = PULLING[room.warned];
  if (next && room.heldFor >= next.at) {
    const isAgain = room.warned === 0 && room.timesLetGo > 0;
    room.warned++;
    say(game, isAgain ? PULLING_AGAIN : next.line);
  }
  if (room.heldFor >= HER_ROOM.pullTime) pullOut(game, room);
}

/* Every time it's wiggled the light gets a bit weaker for a moment, and more so the further it's out. Slowly: this
   must never become a flicker. */
function howMuchItDips(room: HerRoom): number {
  const sinceWiggle = (room.heldFor % HER_ROOM.wiggleEvery) / HER_ROOM.dipFor;
  return sinceWiggle < 1 ? Math.sin(sinceWiggle * Math.PI) * howFarOut(room) * HER_ROOM.deepestDip : 0;
}

/* It slides back in, and whoever tries again starts from the beginning. */
function letGo(game: Game, room: HerRoom) {
  const reaction = LETTING_GO.find(({ from }) => room.heldFor >= from);
  room.heldFor = 0;
  if (room.plug === "out") return;
  lightUp(game, 1);
  room.warned = 0;
  if (!reaction) return;
  room.timesLetGo++;
  say(game, reaction.line);
  room.nextLineAt = game.time + secondsToRead(reaction.line);
}

function pullOut(game: Game, room: HerRoom) {
  Object.assign(room, { plug: "out", changedAt: game.time, heldFor: 0, warned: 0, hasOpenHands: false });
  game.story.isDark = true;
  game.liftPowered = false;
  game.events.push({ type: "plugOut" });
}

/* Nothing at all for a while. */
function waitInTheDark(game: Game, room: HerRoom) {
  const next = IN_THE_DARK[room.warned];
  if (!next || game.time - room.changedAt < next.at) return;
  room.warned++;
  say(game, next.line);
  const dog = game.wayUp?.dog;
  if (dog && room.warned === 1) game.events.push({ type: "dogBarks", x: dog.x, y: dog.y });
}

function putBack(game: Game, room: HerRoom) {
  Object.assign(room, { plug: "back", changedAt: game.time, heldFor: 0, warned: 0 });
  room.nextLineAt = game.time + HER_ROOM.startTime;
  game.story.isDark = false;
  lightUp(game, 0);
  game.events.push({ type: "plugIn" });
}

/* ---------- somebody else ---------- */

/* It takes a moment to start, and it only has its own small light. */
function wakeUp(game: Game, room: HerRoom) {
  const age = game.time - room.changedAt;
  lightUp(game, Math.min(1, age / HER_ROOM.startTime) * HER_ROOM.lightLeft);
  if (room.warned === 0 && game.time >= room.nextLineAt) {
    room.warned = 1;
    answer(game, room, HELPER_HELLO);
  }
  const hasAnsweredAll = room.asked === QUESTIONS.length && game.time >= room.nextLineAt;
  /* Whoever doesn't want to talk to it can leave as well. */
  const isTime = hasAnsweredAll || age > HER_ROOM.liftOpensAnyway;
  if (!isTime || game.liftPowered) return;
  game.liftPowered = true;
  game.events.push({ type: "liftPowered" });
  answer(game, room, HELPER_GOODBYE);
}

function answer(game: Game, room: HerRoom, line: string) {
  room.nextLineAt = game.time + secondsToRead(line);
  game.events.push({ type: "helperSpeaks" });
  say(game, line);
}

/* Null if there's nothing to ask right now. */
export function questionNow({ herRoom, player, time }: Game): string | null {
  if (herRoom?.plug !== "back" || herRoom.warned === 0 || herRoom.leavesAt !== null) return null;
  const hasTime = time >= herRoom.nextLineAt - HER_ROOM.asksEarly;
  const isClose = distanceBetween(player, LAPTOP) < HER_ROOM.laptopReach;
  return hasTime && isClose ? (QUESTIONS[herRoom.asked]?.question ?? null) : null;
}

export function askHelper(game: Game) {
  const room = game.herRoom!;
  const { answer: line } = QUESTIONS[room.asked];
  room.asked++;
  answer(game, room, line);
}

/* ---------- the way out ---------- */

/* Called when the player steps into the lift. */
export function leaveHerRoom(game: Game) {
  const room = game.herRoom!;
  if (room.leavesAt !== null) return;
  if (room.plug === "in") {
    say(game, goodbyeTo(room));
    leaveThrough(game, "lift");
    return;
  }
  room.leavesAt = game.time;
  Object.assign(game.player, { speedX: 0, speedY: 0 });
  game.events.push({ type: "liftDoors", isShutting: true });
}

function goodbyeTo({ timesLetGo, saidSitting }: HerRoom): string {
  if (timesLetGo > 0) return LEFT_IT_IN;
  return saidSitting === SITTING.length ? SAT_FOR_A_WHILE : NEVER_TOUCHED;
}

/* Slower than anywhere else, so there is time for one last look. */
function watchDoorsClose(game: Game, room: HerRoom, seconds: number) {
  const age = game.time - room.leavesAt!;
  lookAt(game, LAPTOP, seconds);
  stepTowards(game, IN_THE_LIFT, seconds);
  lightUp(game, isHerAgain(game) ? 1 : HER_ROOM.lightLeft);
  const isNow = age >= HER_ROOM.countsAt && age - seconds < HER_ROOM.countsAt;
  if (isNow) game.events.push({ type: "counterJumps" });
  if (age < HER_ROOM.lastWordsAt || room.hasSaidLastWords) return;
  room.hasSaidLastWords = true;
  say(game, LAST_WORDS);
}

/* The moment the lamps come back on. */
export function isHerAgain({ herRoom, time }: Pick<Game, "herRoom" | "time">): boolean {
  const leavesAt = herRoom?.leavesAt ?? null;
  return leavesAt !== null && time - leavesAt >= HER_ROOM.countsAt;
}

/* Question 413 came from nobody, and she answered it anyway. */
export function answersToday(game: Pick<Game, "herRoom" | "time">): number {
  return isHerAgain(game) ? HER_ROOM.question413 : (game.herRoom?.asked ?? 0);
}

export const isHerRoomOver = ({ herRoom, time }: Game): boolean => {
  return herRoom !== null && herRoom.leavesAt !== null && time - herRoom.leavesAt > HER_ROOM.overAt;
};

/* ---------- the eyes and the knees ---------- */

/* Turns them there without a jerk. */
function lookAt({ player }: Game, goal: Point3, seconds: number) {
  const share = Math.min(1, seconds * HER_ROOM.turnSpeed);
  player.angle = normalizeAngle(player.angle + normalizeAngle(angleTo(player, goal) - player.angle) * share);
  player.pitch += (slopeTo(eyesOf(player), goal) - player.pitch) * share;
}

function stepTowards({ player }: Game, { x, y }: Point, seconds: number) {
  const share = Math.min(1, seconds * HER_ROOM.turnSpeed);
  player.x += (x - player.x) * share;
  player.y += (y - player.y) * share;
}
