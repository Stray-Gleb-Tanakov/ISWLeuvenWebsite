/* The window under the ground, seen from the room: a frame, curtains, and glass. What is behind the glass is in
   windowBelowView.ts. */

import type { Color } from "./screen";
import { plain, type Paint } from "./walls";

export const WINDOW_SIZE = { bottom: 0.46, top: 1.24, halfWidth: 0.36 };
const FRAME = 0.035;
const WOOD: Color = [186, 180, 164];
const CURTAIN: Color = [150, 52, 46];
const NIGHT: Color = [44, 60, 92];
const FROST: Color = [206, 218, 234];

/* Null beside it. */
export function paintWindow(across: number, aboveFloor: number): Paint | null {
  const { bottom, top, halfWidth } = WINDOW_SIZE;
  const fromMiddle = Math.abs(across - 0.5);
  const isSill = aboveFloor > bottom - 0.05 && aboveFloor <= bottom && fromMiddle < halfWidth + 0.06;
  if (isSill) return plain("█", WOOD, 1);
  if (fromMiddle > halfWidth || aboveFloor > top || aboveFloor < bottom) return null;
  const isCurtain = fromMiddle > halfWidth - 0.1 + (top - aboveFloor) * 0.04 || aboveFloor > top - 0.08;
  if (isCurtain) return plain("█", CURTAIN, 0.75 + Math.sin(across * 90) * 0.2);
  const isFrame = fromMiddle < FRAME / 2 || Math.abs(aboveFloor - (top - 0.24)) < FRAME / 2;
  if (isFrame) return plain("█", WOOD, 0.95);
  const isFrosted = aboveFloor < bottom + 0.05 + Math.sin(across * 23) * 0.025;
  if (isFrosted) return { glyph: "█", color: FROST, brightness: 0.5, glows: true };
  return { glyph: "█", color: NIGHT, brightness: 0.75, glows: true, seesThrough: true };
}
