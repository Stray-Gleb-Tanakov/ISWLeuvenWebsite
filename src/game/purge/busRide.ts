/* On line 2. Nobody drives it, and nothing happens here: it walks through the night, the snow goes by far
   below, and a voice says the names of the stops. What it says is in busTalk.ts, and what goes by outside in
   busOutside.ts. */

import { startPhase } from "./busPhase";
import { beginTalk, isDoneTalking, updateTalk } from "./busTalk";
import { HE_NODS } from "./busTexts";
import { angleDifference, angleTo, distanceBetween } from "./geometry";
import { createLevel, setTile, type Level } from "./level";
import { leaveThrough } from "./passage";
import { BUS, BUS_RIDE } from "./specialConfig";
import type { BusRide, Game, Point } from "./types";

/* Inside it's two tiles wide and eight long. The front is in the north. */
export const INSIDE = { width: 4, height: 10, middle: { x: 2, y: 5 } };
export const DOORS: Point = { x: 2.72, y: 2.5 };
export const DOOR_TILE: Point = { x: 3, y: 2 };

/* One row of seats at every window. The man with the mug has one of them. */
const LEFT = 1.27;
const RIGHT = 2.73;
export const SEATS: Point[] = [
  ...[3.5, 4.5, 5.5, 6.5, 7.5].map((y) => ({ x: LEFT, y })),
  ...[4.5, 5.5, 7.5].map((y) => ({ x: RIGHT, y })),
];
export const HIS_SEAT: Point = { x: RIGHT, y: 6.5 };

export function setUpBusRide(game: Game) {
  game.level = createInside();
  game.exit = { x: -1, y: -1 };
  Object.assign(game.player, { x: 2.35, y: 2.5, angle: Math.PI * 0.55, torchOn: false });
  game.busRide = {
    phase: "gettingUp",
    time: 0,
    walked: 0,
    height: 0,
    leanX: 0,
    leanY: 0,
    step: 0,
    nextAt: 0,
    replies: [],
    question: null,
    askedAt: 0,
    seat: null,
    hasBeenAskedToSit: false,
    hasGreeted: false,
    hasSaidBye: false,
    storm: 0,
  };
  beginTalk(game);
  game.events.push({ type: "busDoors", isShutting: true });
}

function createInside(): Level {
  const { width, height } = INSIDE;
  const level = createLevel(width, height);
  level.ceilings.fill(BUS_RIDE.ceiling);
  level.light.fill(BUS_RIDE.light);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) setTile(level, x, y, ".");
  }
  return level;
}

/* ---------- every step ---------- */

export function updateBusRide(game: Game, seconds: number) {
  const ride = game.busRide!;
  ride.time += seconds;
  if (ride.phase === "gettingUp") moveUp(game, ride, seconds, 1);
  if (ride.phase === "walking") walk(game, ride, seconds);
  if (ride.phase === "kneeling") moveUp(game, ride, seconds, -1);
  if (ride.seat) Object.assign(game.player, ride.seat, { speedX: 0, speedY: 0 });
  updateTalk(game, ride, seconds);
}

/* First one end, and then the other, like a camel. */
function moveUp(game: Game, ride: BusRide, seconds: number, way: 1 | -1) {
  if (ride.time <= seconds) {
    const { x, y } = INSIDE.middle;
    game.events.push({ type: "busKneels", isGettingUp: way > 0, x, y });
  }
  ride.height = Math.max(0, Math.min(1, ride.height + (way * seconds) / BUS_RIDE.getsUpIn));
  const share = way > 0 ? ride.height : 1 - ride.height;
  ride.leanY = Math.sin(share * Math.PI * 2) * 0.09 * way;
  ride.leanX = Math.sin(share * Math.PI * 3) * 0.02;
  if (share < 1) return;
  startPhase(ride, way > 0 ? "walking" : "arrived");
  if (way < 0) game.events.push({ type: "busDoors", isShutting: false });
}

/* It leans to the side of the foot that stands on the ground. */
function walk(game: Game, ride: BusRide, seconds: number) {
  const stepsBefore = Math.floor(ride.walked / BUS.stride);
  ride.walked += BUS_RIDE.speed * seconds;
  const steps = ride.walked / BUS.stride;
  ride.leanX = Math.sin(steps * Math.PI) * BUS_RIDE.lean;
  ride.leanY = Math.sin(steps * Math.PI * 2 + 0.6) * BUS_RIDE.lean * 0.4;
  if (Math.floor(steps) === stepsBefore) return;
  game.events.push({ type: "busWalks", isLeft: Math.floor(steps) % 2 === 0 });
}

/* How far it goes up and down with every step, in tiles. */
export const bobOf = ({ walked }: BusRide): number => {
  return Math.abs(Math.sin((walked / BUS.stride) * Math.PI)) * BUS_RIDE.bob;
};

/* ---------- what the player can do ---------- */

export const isOnSeat = ({ busRide }: Pick<Game, "busRide">): boolean => (busRide?.seat ?? null) !== null;

/* Null if there's no free one in reach. */
export function seatInReach({ busRide, player }: Game): Point | null {
  if (!busRide || busRide.seat) return null;
  const [closest] = [...SEATS].sort((a, b) => distanceBetween(a, player) - distanceBetween(b, player));
  return distanceBetween(closest, player) < BUS_RIDE.sitReach ? closest : null;
}

export function takeSeat(game: Game, seat: Point) {
  /* On the side of the window, so there's something to see. */
  const isLeft = seat.x === LEFT;
  game.busRide!.seat = { x: seat.x + (isLeft ? 0.06 : -0.06), y: seat.y - 0.04 };
  game.player.size = BUS_RIDE.sitsAt;
}

export function standUp(game: Game) {
  game.busRide!.seat = null;
  Object.assign(game.player, { x: INSIDE.middle.x, size: 1 });
}

export function canGreetHim({ busRide, player }: Game): boolean {
  if (!busRide || busRide.seat || busRide.hasGreeted) return false;
  const isLooking = angleDifference(angleTo(player, HIS_SEAT), player.angle) < 0.7;
  return isLooking && distanceBetween(HIS_SEAT, player) < BUS_RIDE.sitReach + 0.2;
}

export function greetHim(game: Game) {
  Object.assign(game.busRide!, { hasGreeted: true, greetedAt: game.time });
  game.events.push({ type: "memory", line: HE_NODS });
}

/* Nobody has to stay until the voice has said everything. But first the bus has to be on the ground. */
export function canGetOff(game: Game): boolean {
  const { busRide, player } = game;
  if (busRide?.phase !== "arrived" || busRide.seat) return false;
  return distanceBetween(DOORS, player) < BUS_RIDE.doorReach;
}

export function getOff(game: Game) {
  leaveThrough(game, "dark");
}

/* For whoever is in a hurry: the red button on the pole. It skips to the last stop. */
export const STOP_BUTTON: Point = { x: 2.42, y: 3.1 };

export function canPressStop(game: Game): boolean {
  const { busRide, player } = game;
  if (busRide?.phase !== "walking" || busRide.seat || isDoneTalking(busRide)) return false;
  return distanceBetween(STOP_BUTTON, player) < 0.55;
}
