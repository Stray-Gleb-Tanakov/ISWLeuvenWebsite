/* The helpdesk on the way back up. The people in the chairs are still there. After a moment, or when somebody rings the
   bell on the counter, ISW-Chan does what she was supposed to do seven years ago: she picks up. The stairs are open all
   the time. */

import { distanceBetween } from "./geometry";
import { putDown } from "./helpdesk";
import { HELPDESK, HELPDESK_FLOOR, PICK_UP } from "./helpdeskConfig";
import { IN_FRONT, lightWaitingRoom } from "./helpdeskPlan";
import type { Game, Robot } from "./types";

const HELLO = [
  "...helpdesk. this is isw-chan.",
  "sorry about the wait.",
  "i could hear all of you. the whole time. i didn't know what to say.",
  "it isn't your computer. it was never your computer.",
  "you can hang up now. it's okay. i've got it from here.",
];
const NOBODY_LEFT = [
  "...helpdesk. this is isw-chan.",
  "hello?",
  "...",
  "nobody's on the line any more. ...right. of course.",
];
const AFTERWARDS = "open tickets: 0. ...go ahead. i need a minute.";

export const linesFor = (isAnybodyThere: boolean): string[] => (isAnybodyThere ? HELLO : NOBODY_LEFT);

const isOnTheLine = ({ call, health }: Robot): boolean => call !== undefined && health > 0;

/* Called when the player comes back to this floor. */
export function openTickets(game: Game) {
  if (game.floor !== HELPDESK_FLOOR || !game.helpdesk) return;
  Object.assign(game.helpdesk, { serving: HELPDESK.yourNumber, turn: "givenUp", hasTicket: true });
  game.helpdesk.answer = { saidLines: 0, nextAt: Infinity, isDone: false };
  for (const robot of game.robots.filter(isOnTheLine)) {
    const { seat } = robot.call!;
    Object.assign(robot, { x: seat.x, y: seat.y, facing: seat.angle });
    Object.assign(robot.call!, { state: "sitting", time: 0 });
  }
}

export const isWaitingForBell = ({ helpdesk }: Pick<Game, "helpdesk">): boolean => {
  return helpdesk?.answer?.nextAt === Infinity;
};

/* Nobody plays any music while she's talking, or ever again after that. */
export const isPickedUp = ({ helpdesk }: Pick<Game, "helpdesk">): boolean => {
  return helpdesk?.answer != null && helpdesk.answer.nextAt !== Infinity;
};

export function canRingCounter(game: Game): boolean {
  return isWaitingForBell(game) && distanceBetween(game.player, IN_FRONT) < PICK_UP.reach;
}

export function ringCounter(game: Game) {
  const helpdesk = game.helpdesk!;
  helpdesk.answer!.nextAt = game.time + PICK_UP.waitsFor;
  game.events.push({ type: "counterRings" });
}

/* Called every step. */
export function updatePickUp(game: Game) {
  const { helpdesk, time } = game;
  const answer = helpdesk?.answer;
  if (isWaitingForBell(game) && time - game.floorStartedAt > PICK_UP.byHerselfAfter) ringCounter(game);
  if (!answer || answer.isDone || time < answer.nextAt) return;
  const onTheLine = game.robots.filter(isOnTheLine);
  if (answer.saidLines === 0) {
    helpdesk.isMusicOn = false;
    lightWaitingRoom(game.level, PICK_UP.light);
    answer.isAnybodyThere = onTheLine.length > 0;
  }
  const lines = linesFor(answer.isAnybodyThere === true);
  if (answer.saidLines < lines.length) {
    game.events.push({ type: "chanPicksUp", line: lines[answer.saidLines], isFirst: answer.saidLines === 0 });
    answer.saidLines++;
    answer.nextAt = time + PICK_UP.lineTime;
    return;
  }
  /* One click after the other, from the front to the back. */
  if (onTheLine.length > 0) {
    onTheLine.sort((first, second) => distanceBetween(first, IN_FRONT) - distanceBetween(second, IN_FRONT));
    putDown(game, onTheLine[0]);
    answer.nextAt = time + (onTheLine.length > 1 ? PICK_UP.betweenClicks : PICK_UP.lineTime);
    return;
  }
  Object.assign(answer, { isDone: true, nextAt: -Infinity });
  game.events.push({ type: "chanPicksUp", line: AFTERWARDS, isFirst: false });
}
