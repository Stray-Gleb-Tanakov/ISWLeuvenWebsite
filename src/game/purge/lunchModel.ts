/* What one of the Lunch Breaks looks like at this moment: which position it's in, how fast the blades turn, and what
   shines in its belly. */

import { plus } from "./bodyParts";
import { balanced, bodyModel, type Balance } from "./bodyPictureView";
import { outOfPosture } from "./bodyShapes";
import { lunchAlbum, numberOfLunchPose } from "./lunchBody";
import { onJaw, READY_LAMP, ROLLERS } from "./lunchHead";
import { cookBonesOf, headOfLunch, lunchStance, type LunchPoseId } from "./lunchPoses";
import { ball, tube, type Model, type Part, type Vector } from "./model";
import { bladePainter } from "./modelsLunch";
import type { Color } from "./screen";

const STEEL: Color = [150, 154, 158];
const JAMMED: Color = [255, 60, 40];
const THROAT: Color = [150, 34, 26];
const MEAL: Color = [168, 156, 128];
const LIT_MEAL: Color = [255, 150, 62];
const FUSE: Color = [255, 220, 150];

export interface LunchLook {
  pose: LunchPoseId;
  /* How far the blades have turned. */
  spin: number;
  isJammed: boolean;
  /* How brightly the fuse shines in its belly. */
  glow: number;
  balance: Balance;
}

interface Places {
  /* Both ends of both rollers. */
  upper: [Vector, Vector];
  lower: [Vector, Vector];
  lamp: Vector;
  fuse: Vector;
}

const places = new Map<LunchPoseId, Places>();

function placesIn(pose: LunchPoseId): Places {
  const known = places.get(pose);
  if (known) return known;
  const { posture, open } = headOfLunch(pose);
  const { ahead, upper, lower, long } = ROLLERS;
  const ends = (place: (x: number) => Vector): [Vector, Vector] => {
    return [outOfPosture(posture, place(-long / 2)), outOfPosture(posture, place(long / 2))];
  };
  const { belly, out, up } = cookBonesOf(lunchStance(pose));
  const found: Places = {
    upper: ends((x) => [x, ahead, upper]),
    lower: ends((x) => onJaw([x, ahead, lower], open)),
    lamp: outOfPosture(posture, READY_LAMP.at),
    fuse: plus(plus(belly, out, 0.148), [0.022, 0, -0.03 * up[2]]),
  };
  places.set(pose, found);
  return found;
}

export function lunchBreak({ pose, spin, isJammed, glow, balance }: LunchLook): Model {
  const body = bodyModel({
    album: lunchAlbum,
    pose: numberOfLunchPose(pose),
    size: 1,
    balance,
    dyes: { lining: THROAT, hair: glow > 0 ? LIT_MEAL : MEAL },
    glows: { hair: glow * 0.62 },
  });
  const { upper, lower, lamp, fuse } = placesIn(pose);
  const roller = ([from, to]: [Vector, Vector], turned: number): Part => {
    const [start, end] = [balanced(from, balance), balanced(to, balance)];
    return tube(start, end, ROLLERS.thick, STEEL, { paint: bladePainter(turned) });
  };
  const parts = [
    roller(upper, spin),
    roller(lower, -spin),
    ball(balanced(lamp, balance), READY_LAMP.radius, isJammed ? JAMMED : READY_LAMP.color, { glow: 1.1 }),
  ];
  if (glow > 0) parts.push(ball(balanced(fuse, balance), 0.032, FUSE, { glow }));
  return { ...body, parts };
}

/* Where somebody puts their arm when it's on its knees: in front of the teeth, and all the way in. */
export function mouthOfKneeling(): { outside: Vector; inside: Vector } {
  const { posture, open } = headOfLunch("kneeling");
  const lip = onJaw([0, 0.06, -0.06], open);
  const middle: Vector = [0, 0.06, (lip[2] - 0.03) / 2];
  const inside = outOfPosture(posture, plus(middle, [0, -0.07, 0]));
  return { inside, outside: plus(outOfPosture(posture, middle), [0.05, 0.42, 0.03]) };
}
