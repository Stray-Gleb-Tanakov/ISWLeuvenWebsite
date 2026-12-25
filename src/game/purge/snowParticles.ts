/* Two small things that make the snow feel cold: the snow that blows over the ground, and the player's
   breath. */

import { TURN } from "./config";
import type { Particle } from "./effects";
import { floorAt } from "./level";
import { randomBetween } from "./random";
import type { Color } from "./screen";
import type { Game, Wind } from "./types";
import { SNOW } from "./walls";

/* Per second, in the strongest wind. */
const DRIFTING_SNOW = 160;
/* Seconds between two breaths. */
const BREATH_PAUSE = 3.1;
const PUFFS_PER_BREATH = 9;
const BREATH: Color = [150, 166, 186];

/* Low over the ground, always the same way as the wind. */
export function driftingSnow({ player, level }: Game, wind: Wind, seconds: number): Particle[] {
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
  wind: Wind,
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
