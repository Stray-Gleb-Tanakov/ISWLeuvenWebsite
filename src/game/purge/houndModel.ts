/* What NEXUS looks like at this moment, when he's on duty and when he's somebody's dog. There are four small
   lamps on his collar, one for every breaker. In the dark they are all that can be seen of him. */

import { bodyModel } from "./bodyPictureView";
import { cross, normalize, plus } from "./bodyParts";
import { COLLAR, collarOf, houndAlbum, numberOfHoundPose } from "./houndBody";
import { houndPose, type HoundPoseId } from "./houndPoses";
import { ball, type Model, type Part, type Vector } from "./model";
import { NEXUS } from "./config";
import { breakersOut } from "./nexus";
import { isPeaceful } from "./peace";
import type { Color } from "./screen";
import type { Dog, Game, Robot } from "./types";

const DYES = { jacket: [0, 0, 0], trousers: [0, 0, 0], hair: [0, 0, 0] } as const;
/* On duty, and after somebody has patted him. He makes himself smaller then. */
const SIZE = 1.42;
const DOG_SIZE = 1.02;

const CALM: Color = [96, 236, 130];
const SURE: Color = [255, 62, 48];
const WALK: HoundPoseId[] = ["walk0", "walk1", "walk2", "walk3"];
/* In tiles. */
const STEP = 0.34;
const LEAP = 0.75;

interface Look {
  pose: HoundPoseId;
  size: number;
  lamps: number;
  color: Color;
}

/* Around the lower half of his collar. */
function lampsOf({ pose, size, lamps, color }: Look): Part[] {
  const { middle, along } = collarOf(houndPose(pose));
  const right: Vector = [1, 0, 0];
  const down = normalize(cross(right, along));
  const isTurned = down[2] > 0;
  return Array.from({ length: NEXUS.breakers.length }, (_, lamp) => {
    const angle = (lamp - (NEXUS.breakers.length - 1) / 2) * 0.62;
    const out: Vector = [Math.sin(angle), 0, 0];
    const below = plus(out, down, (isTurned ? -1 : 1) * Math.cos(angle));
    const [x, y, z] = plus(middle, below, COLLAR + 0.004);
    const isLit = lamp < lamps;
    return ball([x * size, y * size, z * size], 0.017 * size, isLit ? color : [34, 36, 38], { glow: isLit ? 1.35 : 0 });
  });
}

function houndIn(look: Look): Model {
  const { pose, size } = look;
  const body = bodyModel({ album: houndAlbum, pose: numberOfHoundPose(pose), dyes: DYES, size });
  return { ...body, parts: lampsOf(look), shadow: 0.42 * size };
}

function poseOf({ action, walked, age }: Robot): HoundPoseId {
  switch (action) {
    case "down":
      return "lying";
    case "sit":
      return "sitting";
    case "listen":
      return "listening";
    case "crouch":
      return "crouching";
    case "charge":
      return Math.floor(walked / LEAP) % 2 === 0 ? "stretched" : "gathered";
    case "sniff":
    case "dazed":
      return Math.floor(age / 0.7) % 2 === 0 ? "sniffLeft" : "sniffRight";
    default:
      return WALK[Math.floor(walked / STEP) % WALK.length];
  }
}

export function houndModel(game: Game, robot: Robot): Model {
  const { action, awareness } = robot;
  const isSure = action === "crouch" || awareness === "hunting";
  /* In the opening he's asleep until he isn't. */
  const lamps = awareness === "asleep" ? 0 : NEXUS.breakers.length - breakersOut(game);
  return houndIn({ pose: poseOf(robot), size: SIZE, lamps, color: isSure ? SURE : CALM });
}

/* He walks along, and he sits down when nobody has to be bitten. */
/* In tiles, from one picture to the next. */
const DOG_STEP = 0.5;

export function dogModel(game: Game, { isMoving, biteTime, walked = 0 }: Dog): Model {
  const isResting = isPeaceful(game) && !isMoving;
  const walk = WALK[Math.floor(walked / DOG_STEP) % WALK.length];
  const waiting: HoundPoseId = isResting ? "lying" : "sitting";
  const pose = biteTime > 0 ? "stretched" : isMoving ? walk : waiting;
  /* Somebody has switched one of them back on. */
  return houndIn({ pose, size: DOG_SIZE, lamps: 1, color: CALM });
}
