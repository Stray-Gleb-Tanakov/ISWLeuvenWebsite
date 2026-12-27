/* How everybody on the second floor holds themselves right now. What they look like is in lunchModel.ts and
   modelsCanteen.ts. */

import { LUNCH } from "./canteenConfig";
import { howFarTurned } from "./copies";
import { distanceBetween } from "./geometry";
import { floorAt } from "./level";
import { howFarUpAgain, hungerOf, lunchInReach } from "./lunch";
import { lunchBreak, mouthOfKneeling, type LunchLook } from "./lunchModel";
import type { LunchPoseId } from "./lunchPoses";
import type { Model } from "./model";
import type { PlacedModel } from "./modelOf";
import { paperPerson } from "./modelsCanteen";
import { armInMouth } from "./modelsLunch";
import * as use from "./modelsUse";
import { bladesAt, SWALLOW } from "./swallowing";
import type { Belly, Game, Robot, Wreck } from "./types";

/* Tiles per step. */
const STEP = 0.3;
/* From here on it already lifts its hands. */
const REACHES_FROM = 2.8;
const BITES_PER_SECOND = 2.6;

type LunchNow = Omit<LunchLook, "glow">;

const STANDS = { down: 0, tilt: 0 };

/* Four pictures for two steps. Every step throws it from one side to the other. */
function walkingLunch(robot: Robot, isClose: boolean): LunchNow {
  const { age, walked } = robot;
  const step = walked / STEP;
  const pose = `${isClose ? "come" : "drag"}${Math.floor(step * 2) % 4}` as LunchPoseId;
  const tilt = Math.sin(step * Math.PI) * 0.055 + Math.sin(age * 0.7) * 0.012;
  return { pose, spin: age * (isClose ? 1.2 : 0.2), isJammed: false, balance: { down: 0, tilt } };
}

function lunchNow(game: Game, robot: Robot): LunchNow {
  const { age, windup, mealTime, stunTime, awareness, isLookingInside } = robot;
  const calm = { isJammed: false, balance: STANDS };
  const risen = howFarUpAgain(game, robot);
  if (risen < 0.45) return { ...calm, pose: "kneeling", spin: 0 };
  if (risen < 1) return { ...calm, pose: "sinking", spin: 0 };
  const { bodyFall } = game;
  if (bodyFall?.eatenBy === robot.id) {
    const pose = bodyFall.time < SWALLOW.headBackAt ? "wide" : "feeding";
    return { ...calm, pose, spin: bladesAt(bodyFall.time) };
  }
  if (game.grab?.robotId === robot.id) {
    const tilt = Math.sin(age * 13) * 0.025;
    return { pose: "wide", spin: age * 2.6, isJammed: false, balance: { down: 0, tilt } };
  }
  if (stunTime > 0) {
    return { pose: "jammed", spin: 0, isJammed: true, balance: { down: 0, tilt: Math.sin(age * 31) * 0.02 } };
  }
  if (mealTime > 0) {
    const isBiting = (age * BITES_PER_SECOND) % 1 < 0.5;
    return { ...calm, pose: isBiting ? "biting" : "chewing", spin: age * 2 };
  }
  if (awareness !== "hunting") return walkingLunch(robot, false);
  if (isLookingInside) return { ...calm, pose: "peeking", spin: age * 0.4 };
  if (windup > 0) {
    const share = 1 - windup / LUNCH.openTime;
    return { ...calm, pose: share > 0.45 ? "wide" : "opening", spin: age * 1.8 };
  }
  return walkingLunch(robot, distanceBetween(robot, game.player) < REACHES_FROM);
}

export const lunchModel = (game: Game, robot: Robot): Model => {
  return lunchBreak({ ...lunchNow(game, robot), glow: robot.belly === "fuse" ? 1 : 0 });
};

/* On its knees. The mouth stays open, so somebody can reach in. */
export function kneelingLunchModel(game: Game, wreck: Wreck): Model {
  const { fellAt, belly } = wreck.fed!;
  const trying = hungerOf(game, wreck);
  const isDown = game.time - fellAt > 0.35;
  const isTrying = trying > 0 && Math.sin(game.time * 3.1) > 0.4 - trying * 0.5;
  const kneeling = isTrying ? "hungry" : "kneeling";
  return lunchBreak({
    pose: isDown ? kneeling : "sinking",
    spin: game.time * trying * 1.5,
    isJammed: trying === 0,
    /* The light leaves together with the hand. */
    glow: belly === "fuse" && shareDone(game, wreck) < HAS_IT_AT ? 1 : 0,
    balance: { down: 0, tilt: isTrying ? Math.sin(game.time * 37) * trying * 0.02 : 0 },
  });
}

export function copyModel(game: Game, robot: Robot): Model {
  const { look, age, stunTime } = robot;
  const reach = howFarTurned(game, robot);
  return paperPerson({ look, age, walking: stunTime > 0 ? 0 : 1, reach, printed: 1, isPinned: stunTime > 0 });
}

/* ---------- the player's arm ---------- */

/* In, then feeling around, and out again with whatever was in there. As shares of the whole time. */
const IS_IN_AT = 0.42;
const HAS_IT_AT = 0.74;

const smooth = (share: number) => share * share * (3 - 2 * share);

function depthOfArm(share: number): number {
  if (share < IS_IN_AT) return smooth(share / IS_IN_AT);
  return share < HAS_IT_AT ? 1 : 1 - smooth((share - HAS_IT_AT) / (1 - HAS_IT_AT));
}

/* How far the player is with this one, from 0 to 1. */
const shareDone = (game: Game, wreck: Wreck): number => {
  return game.pulledFor > 0 && lunchInReach(game) === wreck ? Math.min(1, game.pulledFor / LUNCH.reachTime) : 0;
};

const FOUND: Record<Belly, (time: number) => Model> = {
  fuse: use.fuse,
  shredder: use.toner,
  leftovers: use.medkit,
};

/* While the player is reaching into a mouth. */
export function placeArm(game: Game): PlacedModel | null {
  const { player, time, level } = game;
  const wreck = lunchInReach(game);
  const share = wreck ? shareDone(game, wreck) : 0;
  if (!wreck || share === 0) return null;
  const { x, y } = wreck;
  const { facing, belly } = wreck.fed!;
  const away = { x: player.x - x, y: player.y - y };
  const front = away.x * Math.cos(facing) + away.y * Math.sin(facing);
  const right = away.x * Math.sin(facing) - away.y * Math.cos(facing);
  const holds = share > HAS_IT_AT ? FOUND[belly!](time).parts : [];
  const model = () => armInMouth({
    playerAt: [right, front],
    depth: depthOfArm(share),
    age: time,
    holds,
    mouth: mouthOfKneeling(),
  });
  return { x, y, bottom: floorAt(level, x, y), model, angle: facing, minLight: 0.16 };
}
