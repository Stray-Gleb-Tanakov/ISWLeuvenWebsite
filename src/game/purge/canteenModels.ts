/* How everybody on the second floor holds themselves right now. What they look like is in modelsLunch.ts and
   modelsCanteen.ts. */

import { LUNCH } from "./canteenConfig";
import { howFarTurned } from "./copies";
import { distanceBetween } from "./geometry";
import { floorAt } from "./level";
import { howFarUpAgain, hungerOf, lunchInReach } from "./lunch";
import type { Model } from "./model";
import type { PlacedModel } from "./modelOf";
import { paperPerson } from "./modelsCanteen";
import { armInMouth, lunch, type LunchPose } from "./modelsLunch";
import * as use from "./modelsUse";
import type { Belly, Game, Robot, Wreck } from "./types";

/* How it holds itself while it's only walking around. */
function wandering(robot: Robot): LunchPose {
  const { age, walked, belly } = robot;
  return {
    age,
    step: walked / LUNCH_STEP,
    walking: 1,
    open: 0.1 + Math.max(0, Math.sin(age * 0.7)) * 0.1,
    reach: 0,
    lean: 0.1,
    sag: 0.6,
    spin: age * 0.2,
    isJammed: false,
    glow: belly === "fuse" ? 1 : 0,
    down: 0,
  };
}

const LUNCH_STEP = 0.3;
/* From here on it already lifts its hands. */
const REACHES_FROM = 2.8;

function lunchPose(game: Game, robot: Robot): LunchPose {
  const { age, windup, mealTime, stunTime, awareness, isLookingInside } = robot;
  const pose = wandering(robot);
  const still = { ...pose, walking: 0 };
  const risen = howFarUpAgain(game, robot);
  if (risen < 1) return { ...still, down: 1 - risen, sag: 0.2, open: 0.3 };
  if (game.grab?.robotId === robot.id) {
    const open = Math.min(1, 0.7 + game.grab.time * 0.6);
    return { ...still, open, reach: 1, lean: 0.26, sag: 0, spin: age * 2.6 };
  }
  if (stunTime > 0) return { ...still, open: 0.24, lean: -0.12, sag: 0.8, spin: 0, isJammed: true };
  if (mealTime > 0) return { ...still, open: 0.3 + Math.sin(age * 9) * 0.22, lean: 0.55, sag: 1, spin: age * 2 };
  if (awareness !== "hunting") return pose;
  if (isLookingInside) return { ...still, open: 0.3 + Math.sin(age * 2) * 0.16, lean: 0.2, reach: 0.3, sag: 0 };
  if (windup > 0) {
    const share = 1 - windup / LUNCH.openTime;
    const reach = 0.55 + share * 0.45;
    return { ...pose, open: 0.45 + share * 0.55, reach, lean: 0.12 + share * 0.14, sag: 0, spin: age * 1.8 };
  }
  const near = Math.max(0, Math.min(1, (REACHES_FROM - distanceBetween(robot, game.player)) / 1.4));
  const spin = age * (0.3 + near);
  return { ...pose, open: 0.14 + near * 0.3, reach: near * 0.55, lean: 0.12, sag: 0.45 - near * 0.4, spin };
}

export const lunchModel = (game: Game, robot: Robot): Model => lunch(lunchPose(game, robot));

/* On its knees. The mouth stays open, so somebody can reach in. */
export function kneelingLunchModel(game: Game, wreck: Wreck): Model {
  const fed = wreck.fed!;
  const trying = hungerOf(game, wreck);
  const falling = Math.min(1, (game.time - fed.fellAt) / 0.7);
  const jerk = trying * Math.max(0, Math.sin(game.time * 3.1)) * Math.sin(game.time * 37);
  return lunch({
    age: game.time,
    step: 0,
    walking: 0,
    open: 0.8 + jerk * 0.2 - trying * 0.25,
    reach: 0.12 + Math.abs(jerk) * 0.3,
    lean: 0.2,
    sag: 0,
    spin: trying > 0 ? game.time * trying * 1.5 : 0,
    isJammed: trying === 0,
    /* The light leaves together with the hand. */
    glow: fed.belly === "fuse" && shareDone(game, wreck) < HAS_IT_AT ? 1 : 0,
    down: falling * falling,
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
  const model = () => armInMouth({ playerAt: [right, front], depth: depthOfArm(share), age: time, holds });
  return { x, y, bottom: floorAt(level, x, y), model, angle: facing, minLight: 0.16 };
}
