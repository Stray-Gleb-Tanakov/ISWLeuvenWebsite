/* The intercom next to every front door. Whoever types the number of an apartment hears who is in there.
   Numbers that don't exist also get an answer. */

import { FRONT_ANGLES } from "./blocks";
import { DOORS_PER_STAIRWELL, DOORS_PER_STOREY, entranceOf, flatAt, houseOf } from "./flats";
import { angleDifference, angleTo, distanceBetween } from "./geometry";
import { letSomebodyOpen } from "./hosts";
import { ORDINALS } from "./neighbours";
import { stairwellInReach } from "./panelki";
import type { Flat, Game, Point } from "./types";
import { PANELKI } from "./specialConfig";

const LAST_FLAT = DOORS_PER_STAIRWELL * PANELKI.entrances;
/* From the middle of the door to the middle of the intercom, in tiles. */
export const BESIDE_THE_DOOR = 0.62;
const STEPS_AWAY = 2.3;
/* Seconds that it rings. */
const RINGS_FOR = 1.6;
const NOBODY_AFTER = 3.4;
export const LONGEST_NUMBER = 4;

/* ---------- what they say ---------- */

/* Most of the neighbours. */
const ANSWERS = [
  "hello? HELLO? ...this thing never works.",
  "come up. i can't hear a word on this thing.",
  "who is it? don't say 'me'.",
  "do you know what time it is? no, really. my clock stopped.",
];
const ANSWERS_OF: Record<string, string> = {
  television: "WHAT? I CAN'T HEAR THE BELL. THE TV'S ON.",
  child: "eleven twelve fourteen. STOP RINGING. i'm counting.",
  sandwich: "mmf?",
  baby: "SHHHH.",
  nurse: "it's late for visiting hours. come in anyway. it's cold.",
  pizza: "PIZZA? ...no. okay.",
  post: "is it the post? put it through the slot. i'll wait here.",
  party: "the party's upstairs. everybody's upstairs. i'm not.",
  crossword: "six letters! 'rings, but isn't a phone.' ...oh. OH. thank you.",
  soup: "it's only soup. ...no. it's not done. it's never done.",
  phoneCall: "yes. hello. this is VERY important. go on, say something. anything.",
  dog: "woof. ...that was me. he's asleep.",
  lap: "can't. cat.",
  lockedIn: "can you pull the door? from there? no. okay.",
  window: "look up! i'm waving.",
};
const ROBOTS = "kssshhhhkkk. bee-doo. kssshhh.";
const CARETAKER = "nobody's home.";
const CARETAKER_WITHOUT_KEY = "bring it back.";
const OWN_FLAT = [
  "you have a key.",
  "...it's on the stove. i can hear you breathing. come up when you're done.",
];

/* Somebody picks up, wherever that is. The first time, the second time, and so on. */
const NO_SUCH_FLAT = [
  "...there is no flat {number}.",
  "there's no flat {number} either. but hello.",
  "you can keep typing. i like it when it rings.",
  "...it's very quiet here when it doesn't.",
];
const SPECIAL_NUMBERS: Record<number, string> = {
  0: "that's the mailboxes. they don't talk.",
  404: "not found. ha.",
  413: "not here. further down.",
  666: "wrong house.",
  1234: "that's not a number. that's a staircase.",
  1337: "you remembered.",
  2019: "it's always 2019 in here.",
};

/* ---------- standing in front of it ---------- */

/* On the right side of the door, for somebody who looks at it. */
export function intercomPlace({ panelki }: Game, stairwell: number): Point {
  const { front, entrances } = panelki!.houses[houseOf(stairwell)];
  const angle = FRONT_ANGLES[front];
  const out = { x: Math.cos(angle), y: Math.sin(angle) };
  const { x, y } = entrances[entranceOf(stairwell)];
  return { x: x - out.x * 0.6 + out.y * BESIDE_THE_DOOR, y: y - out.y * 0.6 - out.x * BESIDE_THE_DOOR };
}

/* The stairwell whose intercom the player is looking at, and not the door next to it. */
export function intercomInReach(game: Game): number | null {
  const { panelki, player } = game;
  const stairwell = stairwellInReach(game);
  if (stairwell === null || panelki!.intercom) return null;
  const { front, entrances } = panelki!.houses[houseOf(stairwell)];
  const entrance = entrances[entranceOf(stairwell)];
  const angle = FRONT_ANGLES[front];
  const door = { x: entrance.x - Math.cos(angle) * 0.6, y: entrance.y - Math.sin(angle) * 0.6 };
  const offAngle = (place: Point) => angleDifference(angleTo(player, place), player.angle);
  const toIntercom = offAngle(intercomPlace(game, stairwell));
  return toIntercom < offAngle(door) && toIntercom < 0.6 ? stairwell : null;
}

export function openIntercom(game: Game, stairwell: number) {
  letSomebodyOpen(game.panelki!, stairwell);
  game.panelki!.intercom = { stairwell, call: null };
  game.events.push({ type: "intercomOpens" });
}

export function closeIntercom({ panelki }: Game) {
  if (panelki) panelki.intercom = null;
}

/* ---------- a call ---------- */

/* Typed by the player. Anything but a number is ignored. */
export function ringFlat(game: Game, typed: string) {
  const { panelki, time } = game;
  const isNumber = new RegExp(`^\\d{1,${LONGEST_NUMBER}}$`).test(typed);
  if (!panelki?.intercom || panelki.intercom.call || !isNumber) return;
  const { stairwell } = panelki.intercom;
  const line = findAnswer(game, stairwell, Number(typed));
  panelki.intercom.call = { line, answersAt: time + (line ? RINGS_FOR : NOBODY_AFTER) };
  game.events.push({ type: "intercomRings", ...intercomPlace(game, stairwell) });
}

export function updateIntercom(game: Game) {
  const { panelki, player, time } = game;
  const intercom = panelki?.intercom;
  if (!intercom) return;
  const place = intercomPlace(game, intercom.stairwell);
  if (distanceBetween(place, player) > STEPS_AWAY) {
    closeIntercom(game);
    return;
  }
  const { call } = intercom;
  if (!call || time < call.answersAt) return;
  intercom.call = null;
  if (call.line) game.events.push({ type: "intercomAnswers", line: `[intercom] ${call.line}`, ...place });
  else game.events.push({ type: "intercomSilent" });
}

/* Null if nobody picks up. */
export function findAnswer(game: Game, stairwell: number, number: number): string | null {
  const panelki = game.panelki!;
  const isRealNumber = number >= 1 && number <= LAST_FLAT;
  if (!isRealNumber) return answerFromNowhere(game, number);

  const entrance = Math.floor((number - 1) / DOORS_PER_STAIRWELL);
  const own = entranceOf(stairwell);
  if (entrance !== own) {
    const first = own * DOORS_PER_STAIRWELL + 1;
    return `that's on the other stairs. here it's ${first} to ${first + DOORS_PER_STAIRWELL - 1}.`;
  }
  const door = (number - 1) % DOORS_PER_STAIRWELL;
  const storey = Math.floor(door / DOORS_PER_STOREY);
  return answerOf(game, flatAt(panelki, stairwell, storey, door % DOORS_PER_STOREY));
}

function answerFromNowhere({ panelki }: Game, number: number): string {
  const special = SPECIAL_NUMBERS[number];
  if (special) return special;
  const line = NO_SUCH_FLAT[Math.min(NO_SUCH_FLAT.length - 1, panelki!.wrongNumbers)];
  panelki!.wrongNumbers++;
  return line.replace("{number}", String(number));
}

function answerOf({ panelki, isNewHere }: Game, flat: Flat): string | null {
  if (flat.kind === "robots") return ROBOTS;
  if (flat.kind === "caretaker") return panelki!.hasKey ? CARETAKER_WITHOUT_KEY : CARETAKER;
  if (flat.kind === "home" && !isNewHere) {
    const line = OWN_FLAT[Math.min(OWN_FLAT.length - 1, panelki!.callsHome)];
    panelki!.callsHome++;
    return line;
  }
  if (!flat.isLit) return null;
  if (flat.kind === "kitchen") return `it's open. ${ORDINALS[flat.storey]} floor. push, it sticks.`;
  const ownAnswer = flat.neighbour ? ANSWERS_OF[flat.neighbour] : undefined;
  return ownAnswer ?? ANSWERS[(flat.house * 3 + flat.storey + flat.side) % ANSWERS.length];
}
