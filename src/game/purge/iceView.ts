/* What the frozen lake looks like: dark, with cracks in it, and with lights under it. */

import type { Color } from "./screen";
import { hashTile } from "./walls";

const DEEP: Color = [30, 58, 84];
const SHALLOW: Color = [92, 136, 164];
const CRACK: Color = [214, 232, 244];
const LAMP: Color = [255, 74, 58];
/* One in so many tiles has something under it. */
const TILES_PER_ROBOT = 7;

/* crack goes from 0 to 1. The cracks get wider with it. */
export function iceColor(x: number, y: number, crack: number, time: number): Color {
  if (isCrack(x, y, crack)) return CRACK;
  const lamp = lampBelow(x, y, time);
  if (lamp > 0) return mix(DEEP, LAMP, lamp);
  const cloudy = 0.5 + 0.5 * Math.sin(x * 1.3 + Math.sin(y * 0.9) * 2);
  return mix(DEEP, SHALLOW, cloudy * cloudy * 0.7);
}

function isCrack(x: number, y: number, crack: number): boolean {
  const width = 0.014 + crack * 0.075;
  const first = Math.abs(Math.sin(x * 1.1 + Math.sin(y * 1.9) * 1.1));
  const second = Math.abs(Math.sin(y * 1.2 + Math.sin(x * 1.5 + 2) * 1.3));
  return first < width || (crack > 0.25 && second < width);
}

/* Two red eyes, deep down. They go on and off very slowly. */
function lampBelow(x: number, y: number, time: number): number {
  const hash = hashTile(Math.floor(x), Math.floor(y));
  if (hash % TILES_PER_ROBOT !== 0) return 0;
  const insideX = x - Math.floor(x);
  const insideY = y - Math.floor(y);
  const distance = Math.hypot(Math.abs(insideX - 0.5) - 0.15, insideY - 0.5);
  const size = 0.13;
  if (distance > size) return 0;
  const glow = 0.5 + 0.5 * Math.sin(time * 0.5 + (hash % 63));
  return (1 - distance / size) * glow * 0.9;
}

function mix(from: Color, to: Color, share: number): Color {
  return [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ];
}
