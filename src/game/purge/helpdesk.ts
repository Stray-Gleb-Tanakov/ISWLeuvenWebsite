/* The helpdesk: who sits where, what makes them angry, and what calms them down again. How one of them moves is in
   onHold.ts. */

import { makeNoise } from "./awareness";
import { canReach, distanceBetween, shuffle } from "./geometry";
import { coverTiles, DESK, NEXT_BUTTON, WAITING_ROOM } from "./helpdeskPlan";
import { HELPDESK, HELPDESK_FLOOR, ON_HOLD } from "./helpdeskConfig";
import { surfaceAt } from "./level";
import { isPickedUp } from "./pickUp";
import { createRobot, dropItem } from "./spawn";
import { haveAllStopped } from "./peace";
import type { Call, CallState, Game, Helpdesk, Point, Prop, Robot } from "./types";
import { giveUpTurn, isForgiven, isYourTurn, updateYourTurn } from "./yourTurn";

export const isHelpdesk = ({ floor, special }: Pick<Game, "floor" | "special">): boolean => {
  return floor === HELPDESK_FLOOR && special === null;
};

export const createHelpdesk = (): Helpdesk => ({
  serving: HELPDESK.firstNumber,
  hasTicket: false,
  isMusicOn: true,
  angryUntil: -Infinity,
  pressedAt: -Infinity,
  wasOnDesk: false,
  turn: "waiting",
  untilYourTurn: HELPDESK.untilYourTurn,
  answer: null,
});

/* ---------- who sits where ---------- */

/* The middle of every bench in the waiting room, and which way it looks. */
const BENCH = { seats: 4, apart: 0.56, deep: 0.17 };
const BENCH_ROWS = [13.6, 15.5, 17.4];
const BENCH_BLOCKS = [14.15, 18.85];

interface Bench extends Point {
  angle: number;
}

const BENCHES: Bench[] = BENCH_ROWS.flatMap((x) => BENCH_BLOCKS.map((y) => ({ x, y, angle: 0 })));
/* The people who were supposed to pick up. */
const OPERATORS: Bench[] = [
  { x: 17, y: 4.6, angle: Math.PI / 2 },
  { x: 23, y: 4.6, angle: Math.PI / 2 },
  { x: 20, y: 7.6, angle: -Math.PI / 2 },
];
const GUESTS = 11;
const OPERATOR_COUNT = 6;

/* Their room is as deep as two cords. */
const toOperatorsWall = (y: number): number => (y < 6 ? 2.08 : 9.92);

interface Seat extends Point {
  angle: number;
  /* The phone on the wall that belongs to it. */
  socket: Point;
}

function seatsOf({ x, y, angle }: Bench, socketY: (y: number) => number): Seat[] {
  return Array.from({ length: BENCH.seats }, (_, index) => {
    const along = (index - (BENCH.seats - 1) / 2) * BENCH.apart;
    const seat = { x: x - Math.sin(angle) * along, y: y + Math.cos(angle) * along };
    return { ...seat, angle, socket: { x: seat.x + (index - 1.5) * 0.24, y: socketY(seat.y) } };
  });
}

const toCloserWall = (y: number): number => {
  const { top, bottom, middle } = WAITING_ROOM;
  return y < middle ? top + 0.08 : bottom - 0.08;
};

export function furnishHelpdesk(game: Game) {
  const { level, props, random } = game;
  game.helpdesk = createHelpdesk();
  props.push({ kind: "helpDesk", x: DESK.x - 0.02, y: (DESK.from + DESK.to) / 2, angle: Math.PI });
  props.push({ kind: "ticketMachine", x: 11.6, y: 14.6, angle: Math.PI });
  props.push({ kind: "nextButton", ...NEXT_BUTTON, angle: 0, above: 0.55 });
  props.push({ kind: "helpdeskShelf", x: 26.6, y: 16.5, angle: Math.PI });
  for (const [index, bench] of [...BENCHES, ...OPERATORS].entries()) {
    props.push({ kind: "bench", ...bench, look: index });
    level.obstacles.push(boxAround(bench));
    coverTiles(level, boxAround(bench));
  }
  const waiting = shuffle(BENCHES.flatMap((bench) => seatsOf(bench, toCloserWall)), random).slice(0, GUESTS);
  const operators = shuffle(
    OPERATORS.flatMap((bench) => seatsOf(bench, toOperatorsWall)),
    random,
  ).slice(0, OPERATOR_COUNT);
  [...waiting, ...operators].forEach((seat, index) => sitDown(game, seat, index));
  placeFuses(game);
}

function boxAround({ x, y, angle }: Bench) {
  const long = (BENCH.seats * BENCH.apart) / 2;
  const isAlongY = Math.abs(Math.cos(angle)) > 0.5;
  const [halfX, halfY] = isAlongY ? [BENCH.deep, long] : [long, BENCH.deep];
  return { left: x - halfX, right: x + halfX, top: y - halfY, bottom: y + halfY };
}

function sitDown(game: Game, { x, y, angle, socket }: Seat, index: number) {
  const robot = createRobot(game, "onhold", { x, y }, "patrol");
  robot.facing = angle;
  robot.look = index;
  robot.call = {
    state: "sitting",
    time: game.random() * 9,
    waits: 0,
    seat: { x, y, angle },
    socket,
    number: HELPDESK.firstNumber + 1 + index,
    isCut: false,
    walkedAt: -Infinity,
  };
  game.robots.push(robot);
  const wall = socket.y < y ? Math.PI / 2 : -Math.PI / 2;
  game.props.push({ kind: "wallPhone", x: socket.x, y: socket.y, angle: wall, look: robot.id });
}

/* One that can be seen through the window, one with the people who don't pick up, and one with the servers. */
function placeFuses(game: Game) {
  const spots: Point[] = [
    { x: 26.5, y: 14.4 },
    { x: 14.5, y: 3.5 },
    game.random() < 0.5 ? { x: 41.5, y: 19.5 } : { x: 13.5, y: 29.5 },
  ];
  game.fusesNeeded = spots.length;
  for (const spot of spots) dropItem(game, "fuse", spot);
}

/* Nothing else lies around where people sit. */
export function isReserved({ helpdesk }: Game, { x, y }: Point): boolean {
  return helpdesk !== null && (isInWaitingRoom({ x, y }) || (y < 10 && x < 28));
}

/* ---------- the mood ---------- */

const isInWaitingRoom = ({ x, y }: Point): boolean => {
  const { left, right, top, bottom } = WAITING_ROOM;
  return x >= left && x < right && y >= top && y < bottom;
};


export const isAngry = (game: Game): boolean => {
  return game.helpdesk !== null && (isYourTurn(game) || game.time < game.helpdesk.angryUntil);
};

/* Whoever sits there doesn't pay attention, and can be surprised. */
const MINDS_THE_PLAYER: CallState[] = ["staring", "rising", "up", "called"];

export function changeState(robot: Robot, state: CallState, waits = 0) {
  Object.assign(robot.call!, { state, time: 0, waits });
  robot.awareness = MINDS_THE_PLAYER.includes(state) ? "hunting" : "patrol";
}

/* The people in front of the counter, and the ones behind it. */
export type Side = "guests" | "operators";
export const sideOf = ({ call }: Robot): Side => (isInWaitingRoom(call!.seat) ? "guests" : "operators");

/* Everybody on that side who is still there. */
export function callersOn(game: Game, side: Side): Robot[] {
  return game.robots.filter((robot) => robot.call && robot.health > 0 && sideOf(robot) === side);
}

const CALM: CallState[] = ["sitting", "listening", "returning"];

/* Somebody has cut the line, or done something just as bad. */
export function cutLine(game: Game, side: Side) {
  if (haveAllStopped(game)) return;
  const helpdesk = game.helpdesk;
  if (!helpdesk) return;
  helpdesk.angryUntil = game.time + HELPDESK.staysAngryFor;
  if (helpdesk.isMusicOn) {
    helpdesk.isMusicOn = false;
    game.events.push({ type: "musicStops" });
  }
  for (const robot of callersOn(game, side)) {
    if (!CALM.includes(robot.call!.state)) continue;
    changeState(robot, "staring", ON_HOLD.staresFor + game.random() * ON_HOLD.staresForSpread);
  }
}

/* What one of them makes of a noise. See makeNoise in awareness.ts. */
export function hearsWhileOnHold(game: Game, robot: Robot, source: Point, loudness: number) {
  const call = robot.call!;
  if (robot.health <= 0 || !CALM.includes(call.state)) return;
  const distance = distanceBetween(robot, source);
  if (loudness >= ON_HOLD.annoyedFrom && distance < loudness) {
    cutLine(game, sideOf(robot));
    return;
  }
  /* With a ticket somebody may walk past. */
  const isPolite = (isForgiven(game) || game.helpdesk?.hasTicket === true) && loudness < 2.5;
  if (distance > loudness * 0.62 || isPolite) return;
  if (call.state === "sitting") {
    changeState(robot, "listening");
    game.events.push({ type: "callerListens", x: robot.x, y: robot.y });
  } else if (call.state === "listening" && call.time > ON_HOLD.listensFrom) cutLine(game, sideOf(robot));
}

/* Called every step. */
export function updateHelpdesk(game: Game, seconds: number) {
  const { helpdesk, player, level, time } = game;
  if (!helpdesk || !isHelpdesk(game)) return;
  const isOnDesk = Math.floor(player.x) === DESK.x && surfaceAt(level, player.x, player.y) === "table";
  if (isOnDesk && !helpdesk.wasOnDesk) {
    game.events.push({ type: "climbsOverDesk" });
    if (!isForgiven(game)) cutLine(game, "guests");
  }
  helpdesk.wasOnDesk = isOnDesk;
  const wasYourTurn = isYourTurn(game);
  updateYourTurn(game, seconds);
  if (isYourTurn(game) && !wasYourTurn) cutLine(game, "guests");
  if (!helpdesk.isMusicOn && !isAngry(game) && !isPickedUp(game)) {
    helpdesk.isMusicOn = true;
    game.events.push({ type: "musicStarts" });
  }
  playMusic(game, seconds, time);
}

/* One bar after the other, out of every phone that is still on the line. */
function playMusic(game: Game, seconds: number, time: number) {
  const bar = Math.floor(time / HELPDESK.barTime);
  if (!game.helpdesk!.isMusicOn || bar === Math.floor((time - seconds) / HELPDESK.barTime)) return;
  let closest: Robot | null = null;
  for (const robot of game.robots) {
    if (!robot.call || robot.health <= 0) continue;
    const isCloser = !closest || distanceBetween(robot, game.player) < distanceBetween(closest, game.player);
    if (isCloser) closest = robot;
  }
  if (!closest || distanceBetween(closest, game.player) > HELPDESK.hearsMusicWithin) return;
  game.events.push({ type: "holdMusic", x: closest.x, y: closest.y, bar });
}

/* ---------- things to press ---------- */

const inReach = (game: Game, kind: Prop["kind"]): Prop | null => {
  if (!game.helpdesk) return null;
  const isIt = (prop: Prop) => prop.kind === kind && canReach(game.player, prop, HELPDESK.readsWithin);
  return game.props.find(isIt) ?? null;
};

export const ticketMachineInReach = (game: Game): Prop | null => {
  return game.helpdesk?.hasTicket ? null : inReach(game, "ticketMachine");
};

export function pullTicket(game: Game) {
  game.helpdesk!.hasTicket = true;
  game.events.push({ type: "ticketPulled" });
}

export function buttonInReach(game: Game): Prop | null {
  if (haveAllStopped(game)) return null;
  const { helpdesk, time } = game;
  if (!helpdesk || time < helpdesk.pressedAt + HELPDESK.buttonPause) return null;
  return inReach(game, "nextButton");
}

/* Whoever sits has to get up first. */
function call(robot: Robot) {
  robot.call!.isNext = true;
  changeState(robot, isOnChair(robot.call!) ? "rising" : "called");
}

/* The line moves. That's all any of them ever wanted, except for the one whose number it is. */
export function callNext(game: Game) {
  const helpdesk = game.helpdesk!;
  helpdesk.pressedAt = game.time;
  helpdesk.serving++;
  helpdesk.angryUntil = -Infinity;
  giveUpTurn(game);
  const isWaiting = (robot: Robot) => robot.call !== undefined && robot.health > 0 && isInWaitingRoom(robot.call.seat);
  const next = game.robots.find((robot) => isWaiting(robot) && robot.call!.number === helpdesk.serving);
  if (next) call(next);
  const { x, y } = game.player;
  game.events.push({ type: "numberCalled", number: helpdesk.serving, isSomebodyThere: next !== undefined, x, y });
}

/* The robot at the other end of a phone on the wall, as long as somebody is there. */
export function lineInReach(game: Game): Robot | null {
  const phone = inReach(game, "wallPhone");
  const robot = phone && game.robots.find(({ id }) => id === phone.look);
  return robot && robot.health > 0 && !robot.call!.isCut ? robot : null;
}

/* The click can be heard. */
export function pullLine(game: Game, robot: Robot) {
  hangUp(game, robot);
  makeNoise(game, robot.call!.socket, ON_HOLD.click);
}

const ON_A_CHAIR: CallState[] = ["sitting", "listening", "staring", "hungUp"];
export const isOnChair = ({ state }: Call): boolean => ON_A_CHAIR.includes(state);

/* There's nobody on the line any more, and nobody in there either. */
export function hangUp(game: Game, robot: Robot) {
  game.kills++;
  putDown(game, robot);
}

export function putDown(game: Game, robot: Robot) {
  const call = robot.call!;
  const isSitting = isOnChair(call);
  robot.health = 0;
  robot.awareness = "asleep";
  changeState(robot, isSitting ? "hungUp" : "fallen");
  const { x, y, facing, look = 0 } = robot;
  const state = isSitting ? "hungUp" : "fallen";
  game.wrecks.push({ x, y, kind: "onhold", look, caller: { state, facing, socket: call.socket, isCut: call.isCut } });
  game.events.push({ type: "lineDies", x, y, wasStanding: !isSitting });
}
