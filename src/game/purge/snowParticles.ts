/* Small things that make a place feel cold: the snow that blows over the ground, the flakes that come in through
   a gap, and the player's breath. */

import { TURN } from "./config";
import type { Particle } from "./effects";
import { floorAt, isSolid } from "./level";
import { randomBetween } from "./random";
import type { Color } from "./screen";
import type { Game, Point, Wind } from "./types";
import { SNOW } from "./walls";

/* Per second, in the strongest wind. */
const DRIFTING_SNOW = 160;
/* Seconds between two breaths. */
const BREATH_PAUSE = 3.1;
const PUFFS_PER_BREATH = 9;
const BREATH: Color = [150, 166, 186];
/* Per second, in the strongest draught. */
const FLAKES = 26;
/* How far away from the gap they show up, in tiles. */
const FLAKE_RANGE = 5.5;

/* Which way the air goes, and how hard. */
export type AirFlow = Pick<Wind, "angle" | "strength">;

/* Low over the ground, always the same way as the wind. */
export function driftingSnow({ player, level }: Game, wind: AirFlow, seconds: number): Particle[] {
  const amount = DRIFTING_SNOW * wind.strength * seconds;
  const count = Math.floor(amount) + (Math.random() < amount % 1 ? 1 : 0);
  const speed = 3 + wind.strength * 8;
  return Array.from({ length: count }, () => {
    const angle = Math.random() * TURN;
    const distance = randomBetween(1, 11);
    const x = player.x + Math.cos(angle) * distance;
    const y = player.y + Math.sin(angle) * distance;
    return {
      x,
      y,
      height: floorAt(level, x, y) + randomBetween(0.03, 0.3),
      speedX: Math.cos(wind.angle) * speed,
      speedY: Math.sin(wind.angle) * speed,
      speedUp: 0,
      timeLeft: randomBetween(0.3, 0.8),
      glyph: "─",
      color: SNOW,
      glows: true,
      drifts: true,
    };
  });
}

/* It hangs in front of the player's face, and then the wind takes it. */
export function breathInTheCold(
  { player, time }: Game,
  wind: AirFlow,
  eyeHeight: number,
  seconds: number,
): Particle[] {
  const breaths = (moment: number) => Math.floor(moment / BREATH_PAUSE);
  if (breaths(time) === breaths(time - seconds)) return [];
  return Array.from({ length: PUFFS_PER_BREATH }, () => {
    const distance = randomBetween(0.5, 0.75);
    const angle = player.angle + randomBetween(-0.28, 0.28);
    return {
      x: player.x + Math.cos(angle) * distance,
      y: player.y + Math.sin(angle) * distance,
      height: eyeHeight - randomBetween(0.16, 0.26),
      speedX: player.speedX * 0.8 + Math.cos(wind.angle) * wind.strength,
      speedY: player.speedY * 0.8 + Math.sin(wind.angle) * wind.strength,
      speedUp: 0.12,
      timeLeft: randomBetween(0.5, 1.1),
      glyph: "░",
      color: BREATH,
      glows: true,
      drifts: true,
    };
  });
}

/* Single ones that sail into the room from a gap somewhere, and sink. */
export function flakesFrom(gap: Point, { level }: Game, wind: AirFlow, seconds: number): Particle[] {
  if (Math.random() > FLAKES * wind.strength * seconds) return [];
  const x = gap.x + randomBetween(-FLAKE_RANGE, FLAKE_RANGE);
  const y = gap.y + randomBetween(-FLAKE_RANGE, FLAKE_RANGE);
  if (isSolid(level, Math.floor(x), Math.floor(y))) return [];
  const speed = randomBetween(0.3, 1.1);
  const flake: Particle = {
    x,
    y,
    height: floorAt(level, x, y) + randomBetween(0.3, 1.5),
    speedX: Math.cos(wind.angle) * speed,
    speedY: Math.sin(wind.angle) * speed,
    speedUp: -0.22,
    timeLeft: randomBetween(1.2, 2.6),
    glyph: Math.random() < 0.3 ? "*" : "·",
    color: SNOW,
    glows: true,
    drifts: true,
  };
  return [flake];
}
