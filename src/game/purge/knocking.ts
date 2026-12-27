/* Knocking on doors, and what happens behind them. Every neighbour has a script, see neighbours.ts. */

import { makeNoise } from "./awareness";
import { LOUDNESS } from "./config";
import { findFlat, flatsOfStairwell, stairwellOf } from "./flats";
import { angleDifference, angleTo, distanceBetween } from "./geometry";
import { callFromTheDoor } from "./hosts";
import { visitedFlat } from "./indoors";
import { isSolid } from "./level";
import { CLUES, ORDINALS } from "./neighbours";
import { createRobot, dropItem } from "./spawn";
import { doorFront, FRONT_DOOR_INSIDE, HALL, intoFlat, openDoorTile, placeInKitchen } from "./stairwell";
import type { Flat, Game, ItemKind, Panelki, RobotKind } from "./types";
import { PANELKI } from "./specialConfig";

/* Seconds until somebody goes on talking. */
const KEY_TAKES = 1.5;
const KEY_FROM_DOOR = 0.3;
const KEY_ON_TABLE = 0.47;
const BEHIND_ROBOT_DOORS: RobotKind[] = ["kettle", "caller"];
const VISITORS: RobotKind[] = ["kettle", "kettle", "caller"];
/* What is lying around in a kitchen, and what robots have been sitting on. */
const KITCHEN_ITEMS: ItemKind[] = ["heal", "heal", "battery", "staples"];
const ROBOT_ITEMS: ItemKind[] = ["plate", "toner", "pings", "heal", "heal", "battery"];

export function updateKnocking(game: Game) {
  const panelki = game.panelki!;
  if (panelki.stairwell === null) return;
  noticeOwnDoor(game, panelki);
  noticeSoup(game, panelki);
  callFromTheDoor(game, panelki);
  finishOpening(game, panelki);
  goOnInside(game, panelki);
  goOnTalking(game, panelki);
  letVisitorsIn(game, panelki);
}

/* ---------- knocking ---------- */

/* The closed door the player is standing at and looking at. */
export function flatInReach(game: Game): Flat | null {
  const { panelki, player } = game;
  if (!panelki || panelki.stairwell === null) return null;
  const offAngle = (flat: Flat) => angleDifference(angleTo(player, doorFront(flat)), player.angle);
  const inReach = flatsOfStairwell(panelki, panelki.stairwell).filter((flat) => {
    const isClose = distanceBetween(player, doorFront(flat)) < PANELKI.doorReach;
    return flat.door === "shut" && isClose && offAngle(flat) < 1;
  });
  /* On a landing there can be three. The one they're looking at counts. */
  inReach.sort((first, second) => offAngle(first) - offAngle(second));
  return inReach[0] ?? null;
}

/* Not while somebody is still talking. */
export function canKnock(game: Game): boolean {
  return flatInReach(game) !== null && game.panelki!.talk === null;
}

export function knock(game: Game) {
  const panelki = game.panelki!;
  const flat = flatInReach(game)!;
  const stairwell = panelki.stairwell!;
  game.events.push({ type: "knocks", ...doorFront(flat) });
  makeNoise(game, game.player, LOUDNESS.knocking);
  panelki.knocks[stairwell]++;
  const isTooMuch = panelki.knocks[stairwell] % PANELKI.knocksPerVisit === 0;
  if (isTooMuch) panelki.visitorsAt = game.time + PANELKI.visitorsAfter;

  const isQuiet = flat.kind === "robots" || flat.kind === "nobody";
  const pause = isQuiet ? PANELKI.silence : PANELKI.answersAfter;
  panelki.talk = { flat, nextAt: game.time + pause };
}

/* ---------- the scripts ---------- */

/* Quicker than ISW-Chan's stories: these people are standing in a doorway. */
const secondsToHear = (line: string) => 1.7 + line.length * 0.055;

function goOnTalking(game: Game, panelki: Panelki) {
  const { talk } = panelki;
  if (!talk) return;
  const isGone = distanceBetween(game.player, doorFront(talk.flat)) > PANELKI.listeningRange;
  const isVisiting = visitedFlat(game) === talk.flat;
  if (isGone && !isVisiting) {
    panelki.talk = null;
    return;
  }
  if (game.time < talk.nextAt) return;
  const step = talk.flat.script[talk.flat.nextStep];
  if (step === undefined) {
    panelki.talk = null;
    return;
  }
  talk.flat.nextStep++;
  talk.nextAt = game.time + runStep(game, panelki, talk.flat, step);
}

/* Does one step of a script. Returns how many seconds it takes. */
function runStep(game: Game, panelki: Panelki, flat: Flat, step: string): number {
  const door = doorFront(flat);
  switch (step) {
    case "[waits]":
    case "[inside]":
      panelki.talk = null;
      return 0;
    case "[nobody]":
      game.events.push({ type: "nobodyAnswers", ...door });
      return 0;
    case "[cups]":
      game.events.push({ type: "cupsPutDown", ...door });
      return 2.4;
    case "[key]":
      pushKeyOut(game, flat);
      return KEY_TAKES;
    case "[robots]":
      return PANELKI.silence;
    case "[opens]":
      startOpening(game, flat);
      return PANELKI.doorOpensIn;
    case "[light]":
      switchLightOff(game, flat);
      return 0;
    case "[clue]":
      return tellClue(game, panelki, flat);
    default:
      return say(game, flat, step);
  }
}

/* It slides over the floor, and stops at the player's feet. */
function pushKeyOut(game: Game, flat: Flat) {
  const door = doorFront(flat);
  const into = intoFlat(flat);
  const place = { x: door.x - into.x * KEY_FROM_DOOR, y: door.y - into.y * KEY_FROM_DOOR };
  /* The model lies on a table. */
  game.props.push({ kind: "key", ...place, above: -KEY_ON_TABLE });
  game.events.push({ type: "keyUnderDoor", ...door });
}

function say(game: Game, flat: Flat, words: string): number {
  const place = flat.door === "shut" ? "behind the door" : "next room";
  game.events.push({ type: "doorAnswers", line: `[${place}] ${words}`, ...doorFront(flat) });
  return secondsToHear(words);
}

function switchLightOff(game: Game, flat: Flat) {
  flat.isLit = false;
  game.events.push({ type: "flatLightGoesOff", ...doorFront(flat) });
}

/* Everybody knows one more thing than the player. When there is nothing left to know, they say nothing. */
function tellClue(game: Game, panelki: Panelki, flat: Flat): number {
  const lines = CLUES[panelki.clues];
  if (!lines || panelki.hasKey) return 0;
  const { house, entrance, storey } = findFlat(panelki, "caretaker");
  const line = lines[flat.side % lines.length]
    .replace("{house}", String(house + 1))
    .replace("{entrance}", ORDINALS[entrance])
    .replace("{floor}", ORDINALS[storey]);
  panelki.clues++;
  return say(game, flat, line);
}

/* Somebody who was let in: once the player has walked in, the voice in the next room goes on. */
function goOnInside(game: Game, panelki: Panelki) {
  const flat = visitedFlat(game);
  if (!flat || panelki.talk?.flat === flat) return;
  const isWaiting = flat.script[flat.nextStep - 1] === "[inside]" && flat.nextStep < flat.script.length;
  if (isWaiting) panelki.talk = { flat, nextAt: game.time + 0.6 };
}

/* ---------- doors that open ---------- */

function startOpening(game: Game, flat: Flat) {
  flat.door = "opening";
  flat.openedAt = game.time;
  openDoorTile(game.level, flat);
  furnish(game, flat);
  game.events.push({ type: "flatOpens", isDark: !flat.isLit, ...doorFront(flat) });
}

function finishOpening(game: Game, panelki: Panelki) {
  for (const flat of flatsOfStairwell(panelki, panelki.stairwell!)) {
    const isDone = flat.door === "opening" && game.time - flat.openedAt >= PANELKI.doorOpensIn;
    if (!isDone) continue;
    flat.door = "open";
  }
}

/* Everything is already in there when the door swings open. */
function furnish(game: Game, flat: Flat) {
  const isRobots = flat.kind === "robots";
  const items = isRobots ? ROBOT_ITEMS : KITCHEN_ITEMS;
  items.forEach((kind, index) => {
    dropItem(game, kind, placeInKitchen(flat, 0.45 + (index % 3) * 0.7, index < 3 ? -0.8 : 0.6));
  });
  if (!isRobots) return;
  BEHIND_ROBOT_DOORS.forEach((kind, index) => {
    const robot = createRobot(game, kind, placeInKitchen(flat, 0.6 + index, 0), "hunting");
    robot.stunTime = PANELKI.doorOpensIn;
    game.robots.push(robot);
  });
}

/* ---------- visitors ---------- */

/* The front door opens downstairs, and somebody comes up. */
function letVisitorsIn(game: Game, panelki: Panelki) {
  if (game.time < panelki.visitorsAt) return;
  panelki.visitorsAt = Infinity;
  const hunters = game.robots.filter((robot) => robot.awareness === "hunting").length;
  const amount = Math.min(PANELKI.visitors, PANELKI.mostHunters - hunters);
  if (amount <= 0) return;
  for (let count = 0; count < amount; count++) {
    const kind = VISITORS[Math.floor(game.random() * VISITORS.length)];
    const place = { x: HALL.x - count * 0.8, y: HALL.y };
    if (!isSolid(game.level, place.x, place.y)) {
      game.robots.push(createRobot(game, kind, place, "hunting"));
    }
  }
  game.events.push({ type: "visitorsCome", ...FRONT_DOOR_INSIDE });
}

/* ---------- the player's own door ---------- */

const READING_DISTANCE = 2.6;
const SMELLING_DISTANCE = 3.2;

/* On the way there, one floor below. */
function noticeSoup(game: Game, panelki: Panelki) {
  if (panelki.hasSmelledSoup) return;
  const soup = panelki.flats.find(({ neighbour }) => neighbour === "soup");
  if (!soup || stairwellOf(soup) !== panelki.stairwell) return;
  if (distanceBetween(game.player, doorFront(soup)) > SMELLING_DISTANCE) return;
  panelki.hasSmelledSoup = true;
  game.events.push({ type: "soupSmelled" });
}

function noticeOwnDoor(game: Game, panelki: Panelki) {
  if (panelki.hasSeenOwnDoor) return;
  const home = findFlat(panelki, "home");
  if (stairwellOf(home) !== panelki.stairwell) return;
  if (distanceBetween(game.player, doorFront(home)) > READING_DISTANCE) return;
  panelki.hasSeenOwnDoor = true;
  game.events.push({ type: "ownDoorSeen", isNewHere: game.isNewHere });
}
