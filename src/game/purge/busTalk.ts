/* The voice of line 2. It says one thing after the other, with a lot of nothing in between, and sometimes it asks
   something. The player can answer with a number key, or say nothing at all. */

import { startPhase } from "./busPhase";
import { BYE, PLEASE_SIT, QUESTIONS, RIDE, type Answer } from "./busTexts";
import { secondsToRead } from "./quietFloor";
import { BUS_RIDE } from "./specialConfig";
import type { BusRide, Game } from "./types";

const FIRST_WORDS_AFTER = 1.6;

export function beginTalk(game: Game) {
  game.busRide!.nextAt = game.time + FIRST_WORDS_AFTER;
}

/* pause: how long there is nothing after it. */
function say(game: Game, line: string, pause = 0) {
  const ride = game.busRide!;
  ride.nextAt = game.time + secondsToRead(line) + pause;
  if (/\] (Next|Last|Line)/.test(line)) game.events.push({ type: "busChimes" });
  game.events.push({ type: "memory", line });
}

export const isDoneTalking = ({ step }: BusRide): boolean => step >= RIDE.length;

export function updateTalk(game: Game, ride: BusRide, seconds: number) {
  const isInStorm = RIDE.slice(0, ride.step).some((step) => "does" in step && step.does === "storm");
  if (isInStorm) ride.storm = Math.min(1, ride.storm + seconds / BUS_RIDE.stormTakes);
  if (ride.question) {
    if (game.time > ride.askedAt + BUS_RIDE.waitsForAnswer) saysNothing(ride, game);
    return;
  }
  if (game.time < ride.nextAt) return;
  const reply = ride.replies.shift();
  if (reply !== undefined) say(game, reply, ride.replies.length > 0 ? 0 : 3);
  else if (needsToSit(ride)) askToSit(game, ride);
  else takeNextStep(game, ride);
}

const needsToSit = ({ phase, time, seat, hasBeenAskedToSit }: BusRide): boolean => {
  return phase === "walking" && time > BUS_RIDE.asksToSitAfter && !seat && !hasBeenAskedToSit;
};

function askToSit(game: Game, ride: BusRide) {
  ride.hasBeenAskedToSit = true;
  say(game, PLEASE_SIT, 4);
}

function takeNextStep(game: Game, ride: BusRide) {
  const step = RIDE[ride.step];
  /* Everything has been said, or it's still getting down. */
  if (!step || (ride.phase === "kneeling" && "says" in step)) return;
  ride.step++;
  if ("says" in step) say(game, step.says, step.pause);
  else if ("asks" in step) ask(game, ride, step.asks);
  else if (step.does === "kneel") startPhase(ride, "kneeling");
}

/* ---------- questions ---------- */

function ask(game: Game, ride: BusRide, id: keyof typeof QUESTIONS) {
  ride.question = id;
  ride.askedAt = game.time;
  game.events.push({ type: "busAsks" }, { type: "memory", line: QUESTIONS[id].asks });
}

/* What the player could say right now, in the order of the number keys. */
export function choicesNow({ busRide }: Pick<Game, "busRide">): string[] {
  if (!busRide) return [];
  if (busRide.question) return QUESTIONS[busRide.question].answers.map(({ says }) => says);
  const canSayBye = busRide.phase === "arrived" && isDoneTalking(busRide) && !busRide.hasSaidBye;
  return canSayBye ? [BYE.says] : [];
}

/* choice: 0 is the first one. */
export function answerVoice(game: Game, choice: number) {
  const ride = game.busRide!;
  if (choice >= choicesNow(game).length) return;
  if (!ride.question) {
    ride.hasSaidBye = true;
    speak(game, ride, { says: BYE.says, reply: [BYE.reply] });
    return;
  }
  const { id, answers } = QUESTIONS[ride.question];
  const answer = answers[choice];
  const { busAnswers } = game;
  if (busAnswers && id !== "lastStop") busAnswers[id] = choice;
  if (busAnswers && answer.promises) busAnswers.hasPromised = true;
  speak(game, ride, answer);
}

function speak(game: Game, ride: BusRide, { says, reply }: Answer) {
  ride.question = null;
  ride.replies = [...reply];
  say(game, `[you] ${says}`);
}

function saysNothing(ride: BusRide, game: Game) {
  const { silence } = QUESTIONS[ride.question!];
  ride.question = null;
  ride.replies = [...silence];
  ride.nextAt = game.time;
}

/* ---------- the red button ---------- */

/* Everything that would still have been said is left out, except for the last stop. */
export function pressStop(game: Game) {
  const ride = game.busRide!;
  ride.question = null;
  ride.replies = [];
  ride.step = RIDE.findIndex((step) => "does" in step && step.does === "kneel");
  ride.storm = 1;
  ride.nextAt = game.time + 1;
  game.events.push({ type: "busChimes" });
}
