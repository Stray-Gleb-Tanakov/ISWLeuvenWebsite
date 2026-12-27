/* What it's like when the Night Shift has hold of somebody: it turns them around, looks at them, and shakes them. It
   wants to say something, but its mouth has grown shut. In here is what happens when, and where the eyes are
   meanwhile. The rules are in nightShiftGrab.ts, the pictures in shakingFilm.ts, and shakingView.ts shows them. */

import type { EyePlace } from "./closeCamera";
import { HOLDS_AHEAD, stanceWhileShaking, type NightStance } from "./nightShiftPoses";

/* In seconds. */
export const SHAKING = {
  /* Until the player looks at it. */
  turnsFor: 0.34,
  /* Then this goes round and round. */
  loop: 1.08,
  shakesPerLoop: 2,
  /* When it lets go it stands still for a moment and looks at them. */
  looksFor: 0.55,
  /* Then their eyes fall shut, and when they open again it's gone. */
  eyesShutIn: 0.22,
  eyesOpenIn: 0.6,
};

/* From the eyes to the hands on the shoulders, in tiles. */
const TO_HANDS = 0.225;
/* From the feet of the one to the eyes of the other. */
export const HOLDS_AT = HOLDS_AHEAD + TO_HANDS;
const EYES_AT = 0.62;
/* How far the eyes fly back and forth. */
const SWING = 0.06;
const LOOKS_UP = 0.17;
const NODS = 0.08;
/* Into the eyes of whoever it holds. */
const LOOKS_DOWN = 0.34;

interface Moment {
  /* -1 is as close as it gets, and 1 as far. */
  push: number;
  /* The head comes a bit later than the rest. */
  late: number;
  /* To one side, and with the next push to the other. */
  whip: number;
  strain: number;
}

/* time runs from 0 to the end of the loop. */
export function momentAt(time: number): Moment {
  const share = time / SHAKING.loop;
  const phase = share * Math.PI * 2 * SHAKING.shakesPerLoop;
  return {
    push: Math.sin(phase),
    late: Math.sin(phase - 0.9),
    whip: Math.sin(phase / 2 - 0.4),
    strain: Math.sin(share * Math.PI) ** 2,
  };
}

const aheadAt = (push: number): number => HOLDS_AT + push * SWING;

export function stanceAt(time: number): NightStance {
  const { push, late, whip, strain } = momentAt(time);
  const stance = stanceWhileShaking(push, whip, strain, aheadAt(push) - TO_HANDS);
  return { ...stance, nod: LOOKS_DOWN - late * 0.12 };
}

export function eyesAt(time: number): EyePlace {
  const { push, late } = momentAt(time);
  return { ahead: aheadAt(push), height: EYES_AT, tilt: LOOKS_UP + late * NODS };
}
