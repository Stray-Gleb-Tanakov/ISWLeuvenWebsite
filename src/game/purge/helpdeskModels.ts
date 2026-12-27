/* What the people on hold look like at this moment, and where their cords run. */

import { bodyModel } from "./bodyPictureView";
import { distanceBetween } from "./geometry";
import { HAIR_COLORS, JACKETS, ON_HOLD, TROUSERS } from "./helpdeskConfig";
import { isOnChair } from "./helpdesk";
import type { Model, Vector } from "./model";
import { cordAlong } from "./modelsHelpdesk";
import { isStraining } from "./onHold";
import { albumOf, numberOfPose, type CallerPoseId } from "./onHoldPoses";
import type { Call, CallState, Game, Point, Robot } from "./types";

function poseOf(game: Game, robot: Robot): CallerPoseId {
  const { state, time } = robot.call!;
  switch (state) {
    case "sitting":
    case "listening":
    case "staring":
      return state;
    case "rising":
      return time < ON_HOLD.riseTime * 0.25 ? "staring" : "rising";
    case "hungUp":
      return "slumped";
    case "fallen":
      return "fallen";
    default:
      return standingPose(game, robot);
  }
}

const WALK: CallerPoseId[] = ["walk0", "walk1", "walk2", "walk3"];

function standingPose(game: Game, robot: Robot): CallerPoseId {
  if (robot.windup > 0) return "reaching";
  if (robot.call!.state === "up" && isStraining(game, robot)) {
    return Math.sin(robot.age * 7) > 0.2 ? "straining" : "reaching";
  }
  const isStill = game.time - robot.call!.walkedAt > 0.15;
  return isStill ? "standing" : WALK[Math.floor(robot.age * ON_HOLD.stepsPerSecond * 2) % WALK.length];
}

const pick = <Item>(items: Item[], number: number): Item => items[number % items.length];

function lookOf(pose: CallerPoseId, look: number, isSitting: boolean): Model {
  return bodyModel({
    album: albumOf(look),
    pose: numberOfPose(pose),
    dyes: { jacket: pick(JACKETS, look), trousers: pick(TROUSERS, look), hair: pick(HAIR_COLORS, look) },
    size: isSitting ? ON_HOLD.sittingSize : ON_HOLD.size,
    isMirrored: look % 5 === 3,
  });
}

export function callerModel(game: Game, robot: Robot): Model {
  return lookOf(poseOf(game, robot), robot.look, isOnChair(robot.call!));
}

export const wreckOfCaller = (state: CallState, look: number): Model => {
  return lookOf(state === "hungUp" ? "slumped" : "fallen", look, state === "hungUp");
};

/* ---------- cords ---------- */

const FLOOR = 0.014;
const PIECES = 11;
const SOCKET_HEIGHT = 0.54;

/* On the floor as long as they sit, and through the air once they pull at it. */
export function cordOf({ x, y }: Point, { socket, isCut, state }: Pick<Call, "socket" | "isCut" | "state">): Model {
  const isLow = state === "sitting" || state === "listening" || state === "staring" || state === "hungUp";
  const end: Vector = isCut ? [
    socket.x + 0.12,
    socket.y + (socket.y < y ? 0.3 : -0.3),
    FLOOR,
  ] : [x, y, isLow ? 0.05 : 0.66];
  const distance = distanceBetween(socket, { x: end[0], y: end[1] });
  const slack = Math.max(0, ON_HOLD.cord - distance);
  const points: Vector[] = [];
  for (let piece = 0; piece <= PIECES; piece++) {
    const share = piece / PIECES;
    const bend = Math.sin(share * Math.PI);
    const wander = isLow ? Math.sin(share * 9 + socket.x * 3) * 0.12 * bend : 0;
    const straight = SOCKET_HEIGHT + (end[2] - SOCKET_HEIGHT) * share;
    const hanging = straight - bend * (0.04 + slack * 0.42);
    points.push([
      (end[0] - socket.x) * share + wander,
      (end[1] - socket.y) * share + wander * 0.4,
      Math.max(FLOOR, isLow && share > 0.12 ? FLOOR : hanging),
    ]);
  }
  return cordAlong(points);
}
