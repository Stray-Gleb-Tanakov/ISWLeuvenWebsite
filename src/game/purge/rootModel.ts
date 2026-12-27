/* What ROOT looks like at this moment. */

import { bodyModel } from "./bodyPictureView";
import type { Model } from "./model";
import { numberOfRootPose, rootAlbum, type RootPoseId } from "./rootBody";
import { ROOT } from "./rootConfig";
import type { Game, Robot } from "./types";

const DYES = { jacket: [0, 0, 0], trousers: [0, 0, 0], hair: [0, 0, 0] } as const;
const WALK: RootPoseId[] = ["walk0", "walk1", "walk2", "walk3"];

function inPose(pose: RootPoseId, isMirrored: boolean): Model {
  return bodyModel({ album: rootAlbum, pose: numberOfRootPose(pose), dyes: DYES, size: ROOT.size, isMirrored });
}

export function rootModel(game: Game, robot: Robot): Model {
  const { state, walkedAt } = robot.growth!;
  const isMirrored = robot.id % 2 === 1;
  if (robot.windup > 0) return inPose(robot.windup < ROOT.windup * 0.3 ? "holding" : "reaching", isMirrored);
  if (state === "basking") return inPose("basking", isMirrored);
  const isWalking = game.time - walkedAt < 0.15;
  return inPose(isWalking ? WALK[Math.floor(robot.age * ROOT.stepsPerSecond * 2) % WALK.length] : "walk1", isMirrored);
}

export const witheredRoot = (isMirrored: boolean): Model => inPose("withered", isMirrored);
