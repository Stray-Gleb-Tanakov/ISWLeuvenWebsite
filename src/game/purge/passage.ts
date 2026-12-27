/* The way from one place to the next: the doors of a lift, the front door of an apartment block, or just
   the dark of a staircase. Everything else stands still until the player is through, so nothing can hit
   somebody who is already leaving. */

import { angleTo, normalizeAngle } from "./geometry";
import { HER_ROOM } from "./specialConfig";
import type { Game, Passage, PassageGoal, PassageKind, Point } from "./types";

/* In seconds. */
const LEAVING: Record<PassageKind, number> = { lift: 0.75, dark: 0.45, frontDoor: 0.95 };
const ARRIVING: Record<PassageKind, number> = { lift: 0.8, dark: 0.6, frontDoor: 0.5 };

/* The player turns towards the front door first, and then walks through it. */
const TURNS_UNTIL = 0.4;
const WALKS_FROM = 0.35;
const TURN_SPEED = 9;
const DOOR_OPENS = { from: 0.08, until: 0.6 };
const WIDE_OPEN = 1.35;
const DARK_FROM = 0.68;

export function leaveThrough(game: Game, kind: PassageKind, goal: PassageGoal = { type: "floor" }) {
  startLeaving(game, { kind, goal, door: null });
}

export function leaveThroughFrontDoor(game: Game, door: Point, goal: PassageGoal) {
  startLeaving(game, { kind: "frontDoor", goal, door });
}

function startLeaving(game: Game, passage: Pick<Passage, "kind" | "goal" | "door">) {
  const { kind } = passage;
  game.passage = { ...passage, isArriving: false, time: 0 };
  if (kind === "lift") game.events.push({ type: "liftDoors", isShutting: true });
  if (kind === "dark") game.events.push({ type: "stairsTaken" });
  if (kind === "frontDoor") game.events.push({ type: "frontDoorOpens" });
}

export function arriveThrough(game: Game, kind: PassageKind) {
  game.passage = { kind, goal: { type: "floor" }, door: null, isArriving: true, time: 0 };
  if (kind === "lift") game.events.push({ type: "liftDoors", isShutting: false });
}

/* Only as long as the player hasn't left yet. */
export const isLeaving = ({ passage }: Game) => passage !== null && !passage.isArriving;

/* Returns true at the moment the player is through. */
export function updateLeaving(game: Game, seconds: number): boolean {
  const passage = game.passage!;
  passage.time += seconds;
  if (passage.door) walkThrough(game, passage, passage.door, seconds);
  return passage.time >= LEAVING[passage.kind];
}

export function updateArriving(game: Game, seconds: number) {
  const { passage } = game;
  if (!passage) return;
  passage.time += seconds;
  if (passage.time >= ARRIVING[passage.kind]) game.passage = null;
}

/* Eyes on the door, level, and one step forward. */
function walkThrough({ player }: Game, { time }: Passage, door: Point, seconds: number) {
  if (time < TURNS_UNTIL) {
    const turn = normalizeAngle(angleTo(player, door) - player.angle);
    player.angle = normalizeAngle(player.angle + turn * Math.min(1, seconds * TURN_SPEED));
  }
  player.pitch *= Math.max(0, 1 - seconds * TURN_SPEED);
  if (time < WALKS_FROM) return;
  const share = Math.min(1, seconds / Math.max(seconds, LEAVING.frontDoor - time));
  player.x += (door.x - player.x) * share;
  player.y += (door.y - player.y) * share;
}

/* ---------- what it looks like ---------- */

/* From 0 to 1 between two moments, slow at both ends. */
function shareBetween(time: number, from: number, to: number): number {
  const share = Math.max(0, Math.min(1, (time - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

/* How far the doors of the lift are shut, from 0 to 1. */
export function liftDoorsShut({ passage, status, herRoom, time: now }: Game): number {
  const leavesAt = herRoom?.leavesAt ?? null;
  if (leavesAt !== null) return shareBetween(now - leavesAt, HER_ROOM.doorsFrom, HER_ROOM.doorsUntil);
  if (passage?.kind !== "lift") return 0;
  if (status === "choosingUpgrade") return 1;
  const { time, isArriving } = passage;
  return isArriving ? 1 - shareBetween(time, 0.15, ARRIVING.lift) : shareBetween(time, 0, LEAVING.lift - 0.1);
}

/* How dark it is, from 0 to 1. */
export function passageDarkness({ passage }: Game): number {
  if (!passage || passage.kind === "lift") return 0;
  const { kind, time, isArriving } = passage;
  if (isArriving) return 1 - shareBetween(time, 0, ARRIVING[kind]);
  return shareBetween(time, kind === "frontDoor" ? DARK_FROM : 0, LEAVING[kind] - 0.05);
}

/* How far the front door is open that the player goes through, in radians. */
export function frontDoorAngle({ passage }: Game): number {
  if (passage?.kind !== "frontDoor" || passage.isArriving) return 0;
  return shareBetween(passage.time, DOOR_OPENS.from, DOOR_OPENS.until) * WIDE_OPEN;
}
