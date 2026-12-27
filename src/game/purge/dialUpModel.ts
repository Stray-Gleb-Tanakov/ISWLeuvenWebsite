/* What Dial-Up looks like at this moment: which position it's in, and what its lamps say. */

import { balanced, bodyModel, type Balance } from "./bodyPictureView";
import { outOfPosture } from "./bodyShapes";
import { dialUpAlbum, HEAD_SIZE, numberOfDialUpPose } from "./dialUpBody";
import { LAMPS } from "./dialUpHead";
import { dialUpStance, longBonesOf, type DialUpPoseId } from "./dialUpPoses";
import { ball, type Model, type Part, type Vector } from "./model";
import type { Color } from "./screen";

const SIZE = 0.94;
const LAMP = 0.0052;

const GREEN: Color = [96, 226, 118];
const AMBER: Color = [236, 168, 62];
const RED: Color = [255, 58, 40];
const DARK: Color = [30, 24, 24];
const EMBERS: Color = [150, 30, 22];
const FIRE: Color = [255, 72, 44];

/* calm: it's just walking. connected: it knows where a sound came from. offline: it doesn't hear anything. */
export type DialUpMood = "calm" | "connected" | "screaming" | "offline";

export interface DialUpLook {
  pose: DialUpPoseId;
  mood: DialUpMood;
  /* In seconds, for the lamps. */
  time: number;
  balance: Balance;
}

/* What can be seen in the cups and in the mouth. */
const INSIDES: Record<DialUpMood, { color: Color; glow: number }> = {
  calm: { color: DARK, glow: 0 },
  connected: { color: EMBERS, glow: 0.5 },
  screaming: { color: FIRE, glow: 1 },
  offline: { color: DARK, glow: 0 },
};

function lampColor(mood: DialUpMood, lamp: number, time: number): Color | null {
  if (mood === "screaming" || mood === "connected") return RED;
  /* One of them looks for a line. */
  if (mood === "offline") return lamp === 0 && time % 1.6 < 0.8 ? AMBER : null;
  if (lamp === 0) return AMBER;
  /* Data, but nobody is sending any. */
  return Math.sin(time * (1.3 + lamp * 0.37) + lamp * 2.3) > 0.2 ? GREEN : null;
}

/* They are part of its face, so they are always in the same place for the same pose. */
const lampsOf = new Map<DialUpPoseId, Vector[]>();

function lampsIn(pose: DialUpPoseId): Vector[] {
  let lamps = lampsOf.get(pose);
  if (!lamps) {
    const { head } = longBonesOf(dialUpStance(pose));
    lamps = LAMPS.map((lamp) => outOfPosture({ ...head, size: HEAD_SIZE }, lamp));
    lampsOf.set(pose, lamps);
  }
  return lamps;
}

export function dialUpModel({ pose, mood, time, balance }: DialUpLook): Model {
  const { color, glow } = INSIDES[mood];
  const body = bodyModel({
    album: dialUpAlbum,
    pose: numberOfDialUpPose(pose),
    size: SIZE,
    balance,
    dyes: { lining: color },
    glows: { lining: glow },
  });
  const parts = lampsIn(pose).flatMap((at, lamp): Part[] => {
    const shines = lampColor(mood, lamp, time);
    if (!shines) return [];
    const [x, y, z] = balanced(at, balance);
    return [ball([x * SIZE, y * SIZE, z * SIZE], LAMP, shines, { glow: 1 })];
  });
  return { ...body, parts };
}
