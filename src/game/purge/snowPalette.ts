/* The colours outside: a storm at night, or the morning after it. */

import { SNOW_FLOOR } from "./specialConfig";
import { blizzardStrength, eyeOpening } from "./weather";
import type { Color } from "./screen";
import type { Game } from "./types";

export interface SnowPalette {
  /* The air far away, which is also the bottom of the sky. */
  fog: Color;
  skyTop: Color;
  /* Snow is never black: its shadows are blue. */
  shade: Color;
  /* Where the light comes from, and where the moon hangs. As angles. */
  lightAngle: number;
  moonAngle: number;
  /* Null at night. */
  sun: { angle: number; height: number; color: Color } | null;
}

const NIGHT: SnowPalette = {
  fog: [54, 68, 88],
  skyTop: [7, 9, 17],
  shade: [13, 21, 39],
  lightAngle: SNOW_FLOOR.moonAngle,
  moonAngle: SNOW_FLOOR.moonAngle,
  sun: null,
};
const MORNING: SnowPalette = {
  fog: [226, 176, 158],
  skyTop: [92, 126, 178],
  shade: [44, 46, 78],
  lightAngle: 0,
  /* Behind the player, when they walk home. */
  moonAngle: Math.PI - 0.12,
  sun: { angle: 0.1, height: 0.07, color: [255, 214, 150] },
};

export function paletteOf({ special }: Game): SnowPalette {
  return special === "morning" ? MORNING : NIGHT;
}

/* How much the wind hides, from 0 to 1. */
export function hazeOf({ special, time }: Game): number {
  return special === "morning" ? 0 : blizzardStrength(time);
}

/* In the morning she doesn't blink. She shuts it when the player is gone. */
export function moonOpening({ special, time, morning }: Game): number {
  if (special !== "morning" || !morning) return eyeOpening(time);
  const sinceGoodbye = morning.choice ? time - morning.chosenAt : 0;
  return Math.max(0, 1 - sinceGoodbye / 2.5);
}
