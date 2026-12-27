/* What Dial-Up is doing, and which of its positions belongs to that. */

import { DIAL_UP } from "./config";
import { dialUpModel, type DialUpLook, type DialUpMood } from "./dialUpModel";
import type { DialUpPoseId } from "./dialUpPoses";
import { distanceBetween } from "./geometry";
import type { Model } from "./model";
import type { Robot } from "./types";

/* Tiles per step. */
const WANDERING_STEP = 0.4;
const COMING_STEP = 0.58;
/* How long it still hangs over whoever it has just hit. */
const HANGS_OVER = 0.45;
/* It turns its head from one side to the other. */
const LISTENS_FOR = 1.1;
const SHAKES_PER_SECOND = 7;

/* Four pictures for two steps. */
const inStep = (walked: number, length: number): number => Math.floor((walked / length) * 2) % 4;

function moodAndPose(robot: Robot): { mood: DialUpMood; pose: DialUpPoseId } {
  const { age, stunTime, windup, awareness, patrolGoal, restTime, walked } = robot;
  if (stunTime > DIAL_UP.offlineFor - HANGS_OVER) return { mood: "connected", pose: "struck" };
  if (stunTime > 0) return { mood: "offline", pose: "offline" };
  if (windup > 0) {
    const isLeft = Math.floor(age * SHAKES_PER_SECOND) % 2 === 0;
    return { mood: "screaming", pose: isLeft ? "screamLeft" : "screamRight" };
  }
  if (awareness !== "hunting" || !patrolGoal) {
    return { mood: "calm", pose: `wander${inStep(walked, WANDERING_STEP)}` as DialUpPoseId };
  }
  const isThere = distanceBetween(robot, patrolGoal) <= 0.4;
  if (!isThere) return { mood: "connected", pose: `come${inStep(walked, COMING_STEP)}` as DialUpPoseId };
  const isLeft = Math.floor(restTime / LISTENS_FOR) % 2 === 0;
  return { mood: "connected", pose: isLeft ? "listenLeft" : "listenRight" };
}

function tiltOf({ mood }: Pick<DialUpLook, "mood">, { age, walked }: Robot): number {
  if (mood === "screaming") return Math.sin(age * 44) * 0.022;
  /* It isn't used to being that long. */
  const swaying = Math.sin(age * 0.9) * 0.018;
  return swaying + Math.sin((walked / COMING_STEP) * Math.PI) * (mood === "connected" ? 0.045 : 0.03);
}

/* up: 1 stands, and less than that is still on its way up from the floor. */
export function dialUpNow(robot: Robot, up: number): Model {
  const look = moodAndPose(robot);
  return dialUpModel({ ...look, time: robot.age, balance: { down: 1 - up, tilt: tiltOf(look, robot) } });
}
