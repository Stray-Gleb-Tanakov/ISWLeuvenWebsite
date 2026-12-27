/* What the Day Shift is doing right now, and which of its positions belongs to that. */

import { hasBody } from "./bodiesReady";
import { AWARENESS, DAY_SHIFT } from "./config";
import { howFarRisen, twitchOf } from "./dayShift";
import { bulbIn } from "./dayShiftBody";
import { DAY_SHIFT_SIZE, dayShiftModel, type DayShiftLook } from "./dayShiftModel";
import { stanceOf, type DayShiftPoseId } from "./dayShiftPoses";
import { angleDifference, angleTo, distanceBetween } from "./geometry";
import type { Model } from "./model";
import { dayShift } from "./modelsDayShift";
import type { Game, Point, Point3, Robot, Wreck } from "./types";

/* ---------- until the real bodies are there ---------- */

/* Their pictures need a few seconds after the page has loaded (see bodiesReady.ts). Whoever is faster than that meets
   somebody who is made of simple parts, in the same position. */
let areBodiesReal = false;

const SEEN_WITHIN = 10;
const SEEN_BESIDE = 1.1;

/* Nobody changes while the player is looking. */
export function giveThemBodies(player: Point & { angle: number }, robots: Robot[]) {
  if (areBodiesReal || !hasBody("dayShift")) return;
  const isSeen = robots.some((robot) => {
    if (robot.kind !== "dayshift" || distanceBetween(player, robot) > SEEN_WITHIN) return false;
    return Math.abs(angleDifference(player.angle, angleTo(player, robot))) < SEEN_BESIDE;
  });
  areBodiesReal = !isSeen;
}

function modelOfLook(look: DayShiftLook): Model {
  if (areBodiesReal) return dayShiftModel(look);
  return dayShift({ ...stanceOf(look.pose), ...look, down: look.balance.down, twitch: 0 });
}

/* ---------- at work ---------- */

/* Tiles per step. */
const RUNNING_STEP = 0.36;
const WALKING_STEP = 0.2;
/* Four pictures for two steps. */
const inStep = (walked: number, length: number): number => Math.floor((walked / length) * 2) % 4;

/* What changes from moment to moment. */
type Now = Pick<DayShiftLook, "pose" | "lamp"> & { tilt: number };

/* Now and then something in it jumps. From -1 to 1, and most of the time 0. */
function spasm(age: number, look: number): number {
  const when = Math.sin(age * 1.7 + look) * Math.sin(age * 0.61 + look * 2);
  return when > 0.62 ? Math.sin(age * 47) : 0;
}

function workingPose(robot: Robot): DayShiftPoseId {
  const { age, look, suspicion, restTime, patrolGoal, awareness, walked, isAtWindow } = robot;
  if (isAtWindow) return "looking";
  if (awareness === "asleep") return "hanging";
  if (suspicion >= AWARENESS.suspicious) return "looking";
  /* Its hands do something on the wall, very slowly. */
  if (restTime === Infinity) return Math.sin(age * 0.9 + look) > 0 ? "wallHigh" : "wallLow";
  const isWalking = restTime <= 0 && patrolGoal !== null;
  return isWalking ? (`shuffle${inStep(walked, WALKING_STEP)}` as DayShiftPoseId) : "hanging";
}

function atWork(robot: Robot, wear: number): Now {
  const { age, look, suspicion, awareness, walked, isAtWindow } = robot;
  const pose = workingPose(robot);
  if (isAtWindow) return { pose, lamp: 0.3, tilt: Math.sin(age * 0.4) * 0.03 };
  if (awareness === "asleep") return { pose, lamp: 0, tilt: 0 };
  const isSuspicious = suspicion >= AWARENESS.suspicious;
  const step = Math.sin((walked / WALKING_STEP) * Math.PI) * 0.03;
  return {
    pose,
    lamp: isSuspicious ? 0.5 + Math.sin(age * 40) * 0.15 : 0.75 - wear * 0.65,
    /* On their last ordinary afternoon they were fine. */
    tilt: Math.sin(age * 0.9 + look) * 0.014 + step + spasm(age, look) * wear * 0.045,
  };
}

/* ---------- after somebody ---------- */

function inTheHunt(robot: Robot): Now {
  const { age, look, screamTime, windup, cooldown, stunTime, walked, isLookingInside } = robot;
  if (stunTime > 0) return { pose: "stunned", lamp: 0.5, tilt: 0.06 + Math.sin(age * 50) * 0.015 };
  if (screamTime > 0) {
    const shake = Math.sin(age * 58);
    return { pose: Math.sin(age * 22) > 0 ? "screamLeft" : "screamRight", lamp: 1.5, tilt: shake * 0.024 };
  }
  /* Its lamp is right in front of the slits. */
  if (isLookingInside) return { pose: "peeking", lamp: 1.2, tilt: Math.sin(age * 1.1) * 0.12 };
  /* It may not flicker: it fills half of the picture when it's close. */
  const lamp = 1.35;
  if (windup > 0) {
    const swing = 1 - windup / DAY_SHIFT.swingTime;
    return { pose: swing > 0.25 ? "raised" : "run1", lamp, tilt: swing * 0.08 };
  }
  if (cooldown > DAY_SHIFT.pause - 0.25) return { pose: "struck", lamp, tilt: -0.05 };
  if (cooldown > 0) return { pose: "peeking", lamp, tilt: Math.sin(age * 9 + look) * 0.03 };
  const step = Math.sin((walked / RUNNING_STEP) * Math.PI);
  const pose = `run${inStep(walked, RUNNING_STEP)}` as DayShiftPoseId;
  return { pose, lamp, tilt: step * 0.05 + spasm(age * 2, look) * 0.06 };
}

/* ---------- on the floor, and up again ---------- */

/* It gets up the way a plank does when somebody pulls at the other end. */
function downWhileRising(share: number, age: number): number {
  const jerks = share + Math.sin(share * Math.PI * 7) * 0.035 * (1 - share);
  const eased = jerks * jerks * (3 - 2 * jerks);
  return Math.max(0, 1 - eased + Math.sin(age * 43) * 0.01 * (1 - share));
}

function lookNow(game: Game, robot: Robot): DayShiftLook {
  const wear = game.level.old?.wear ?? 1;
  const { look, age } = robot;
  const risen = howFarRisen(game, robot);
  if (risen < 1) {
    const lamp = risen > 0.7 ? 0.9 : Math.max(0, Math.sin(age * 14)) * risen;
    const balance = { down: downWhileRising(risen, age), tilt: Math.sin(age * 29) * 0.012 };
    return { pose: "twitching", look, wear, lamp, balance };
  }
  const { pose, lamp, tilt } = robot.awareness === "hunting" ? inTheHunt(robot) : atWork(robot, wear);
  return { pose, look, wear, lamp, balance: { down: 0, tilt } };
}

export const dayShiftNow = (game: Game, robot: Robot): Model => modelOfLook(lookNow(game, robot));

/* In the last seconds on the floor it's trying. */
export function fallenModel(game: Game, wreck: Wreck): Model {
  const { look, fellAt } = wreck.fallen!;
  const trying = twitchOf(game, wreck);
  const isTrying = trying > 0 && Math.sin(game.time * 2.9 + look) > 0.55 - trying * 0.6;
  const falling = Math.min(1, (game.time - fellAt) / 0.5);
  const jerk = isTrying ? trying * Math.sin(game.time * 41) : 0;
  return modelOfLook({
    pose: isTrying ? "twitching" : "fallen",
    look,
    wear: 1,
    lamp: isTrying ? trying * 0.45 : 0,
    balance: { down: falling * falling, tilt: jerk * 0.02 },
  });
}

/* After five o'clock: clean enough, with a warm lamp, waiting for the bus. */
export function waitingModel(look: number, time: number): Model {
  const own = time * (0.7 + (look % 3) * 0.2) + look * 2;
  return modelOfLook({
    pose: "looking",
    look,
    wear: 0.3,
    lamp: 0.75,
    balance: { down: 0, tilt: Math.sin(own * 0.6) * 0.03 },
  });
}

/* ---------- the light of a desk lamp ---------- */

export interface Glare extends Point3 {
  /* The way it shines, and how bright, 0 to 1.5. */
  angle: number;
  strength: number;
}

const HURTS_FROM = 0.8;
/* Bent back this far, it shines at the ceiling. */
const HIGHEST = 1.2;

/* Null as long as it's not bright enough to hurt. */
export function glareOf(game: Game, robot: Robot): Glare | null {
  if (robot.kind !== "dayshift") return null;
  const { pose, lamp, balance } = lookNow(game, robot);
  if (lamp < HURTS_FROM || balance.down > 0.4 || stanceOf(pose).head > HIGHEST) return null;
  const [, ahead, high] = bulbIn(pose);
  const forward = ahead * DAY_SHIFT_SIZE;
  return {
    x: robot.x + Math.cos(robot.facing) * forward,
    y: robot.y + Math.sin(robot.facing) * forward,
    z: robot.z + high * DAY_SHIFT_SIZE,
    angle: robot.facing,
    strength: lamp,
  };
}
