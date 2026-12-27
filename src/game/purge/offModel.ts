/* What can be seen of OFF at this moment. The others that it pretends to be are only a pair of eyes. */

import { balanced, bodyModel, type Balance } from "./bodyPictureView";
import { ball, type Model, type Part, type Vector } from "./model";
import { isDecoy } from "./off";
import { facesOf, numberOfOffPose, offAlbum, type OffPoseId } from "./offBody";
import type { Color } from "./screen";
import type { Robot } from "./types";

const SIZE = 0.98;
const EYES: Color = [236, 240, 248];
const TEETH: Color = [206, 214, 224];
/* Dyed spots stay as they are. */
const AS_IT_IS: Color = [200, 200, 200];

/* How well its edges can be seen in the dark. */
const EDGES: Record<OffPoseId, number> = {
  lurkLeft: 0.34,
  lurkRight: 0.34,
  coils: 0.62,
  strikes: 1,
  stunned: 0.9,
};

const faces = new Map<OffPoseId, ReturnType<typeof facesOf>>();

function faceIn(pose: OffPoseId): ReturnType<typeof facesOf> {
  let face = faces.get(pose);
  if (!face) {
    face = facesOf(pose);
    faces.set(pose, face);
  }
  return face;
}

function poseOf({ stunTime, windup, actionTime, age, id }: Robot): OffPoseId {
  if (stunTime > 0) return "stunned";
  if (actionTime > 0) return "strikes";
  if (windup > 0) return "coils";
  return Math.sin(age * 0.8 + id) > 0 ? "lurkLeft" : "lurkRight";
}

export function offNow(robot: Robot): Model {
  const { age, stunTime } = robot;
  const pose = poseOf(robot);
  const isStunned = stunTime > 0;
  const shaking = isStunned ? Math.sin(age * 47) * 0.016 : 0;
  const balance: Balance = { down: 0, tilt: Math.sin(age * 0.8) * 0.035 + shaking };
  const lampAt = (place: Vector, radius: number, color: Color, glow: number): Part => {
    const [x, y, z] = balanced(place, balance);
    return ball([x * SIZE, y * SIZE, z * SIZE], radius, color, { glow });
  };
  const { eyes, teeth } = faceIn(pose);
  const parts = [
    /* In the light they are wide open. */
    ...eyes.map((eye) => lampAt(eye, isStunned ? 0.0215 : 0.0125, EYES, isStunned ? 1.4 : 0.9)),
    ...teeth.map((tooth) => lampAt(tooth, 0.0066, TEETH, 0.8)),
  ];
  if (isDecoy(robot)) return { parts };
  const body = bodyModel({
    album: offAlbum,
    pose: numberOfOffPose(pose),
    size: SIZE,
    balance,
    dyes: { jacket: AS_IT_IS },
    glows: { jacket: EDGES[pose] },
  });
  return { ...body, parts, shadow: 0 };
}
