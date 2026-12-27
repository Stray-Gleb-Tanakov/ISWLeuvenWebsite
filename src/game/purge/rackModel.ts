/* What a Rack Walker looks like at this moment: which position it's in, and which of its lamps are on. */

import { balanced, bodyModel, type Balance } from "./bodyPictureView";
import { ball, type Model, type Part, type Vector } from "./model";
import { walker, type RobotLook } from "./modelsRobots";
import { lampsOfRack, numberOfRackPose, rackAlbum } from "./rackBody";
import type { RackPoseId } from "./rackPoses";
import { hasRealBody } from "./realBodies";
import type { Color } from "./screen";
import type { Robot } from "./types";

const SIZE = 0.92;
/* Tiles per step. */
const STEP = 0.34;
/* It has to get out of its corner first. */
const WAKES_WITHIN = 0.3;
const THROWS_AT = 0.26;
/* Afterwards it stands there for a moment, bent over. */
const SPENT_UNTIL = 1.9;
const FOLLOWS_THROUGH = 0.24;

const RED: Color = [255, 58, 48];
const GREEN: Color = [96, 240, 130];
const AMBER: Color = [255, 186, 66];

const lamps = new Map<RackPoseId, ReturnType<typeof lampsOfRack>>();

function lampsIn(pose: RackPoseId): ReturnType<typeof lampsOfRack> {
  let found = lamps.get(pose);
  if (!found) {
    found = lampsOfRack(pose);
    lamps.set(pose, found);
  }
  return found;
}

function poseOf({ awareness, stunTime, windup, cooldown, walked }: Robot): RackPoseId {
  if (awareness === "asleep") return "hidden";
  if (stunTime > 0) return "stunned";
  if (windup > THROWS_AT) return "pulls";
  if (windup > 0) return "throws";
  if (walked < WAKES_WITHIN) return "waking";
  if (cooldown > SPENT_UNTIL + FOLLOWS_THROUGH) return "throws";
  if (cooldown > SPENT_UNTIL) return "spent";
  /* Four pictures for two steps. */
  return `walk${Math.floor((walked / STEP) * 2) % 4}` as RackPoseId;
}

/* Some of the servers never noticed. */
function lampColor(lamp: number, age: number): Color | null {
  if (Math.sin(age * (0.8 + (lamp % 5) * 0.31) + lamp * 1.9) < -0.1) return null;
  return lamp % 3 === 1 ? AMBER : GREEN;
}

/* up: 1 stands, and less than that is still on its way up from the floor. */
export function rackNow(robot: Robot, look: RobotLook): Model {
  if (!hasRealBody("rack")) return walker(look);
  const { age, walked } = robot;
  const pose = poseOf(robot);
  const isHidden = pose === "hidden";
  const sway = isHidden ? 0 : Math.sin((walked / STEP) * Math.PI) * 0.05;
  const balance: Balance = { down: 0, tilt: sway };
  const body = bodyModel({ album: rackAlbum, pose: numberOfRackPose(pose), size: SIZE, balance, dyes: {} });
  if (isHidden) return { ...body, shadow: 0.3 };

  const { eyes, servers } = lampsIn(pose);
  const lampAt = (place: Vector, radius: number, color: Color, glow: number): Part => {
    const [x, y, z] = balanced(place, balance);
    return ball([x * SIZE, y * SIZE, z * SIZE], radius, color, { glow });
  };
  const parts = [
    ...eyes.map((eye) => lampAt(eye, 0.0095, RED, look.lamp)),
    ...servers.flatMap((place, index) => {
      const color = lampColor(index, age);
      return color ? [lampAt(place, 0.0062, color, 0.85)] : [];
    }),
  ];
  return { ...body, parts, shadow: 0.3 };
}
