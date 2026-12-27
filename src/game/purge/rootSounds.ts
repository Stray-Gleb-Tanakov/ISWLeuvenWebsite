/* ROOT: wood that bends, leaves that turn around, and something that drinks. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import { randomBetween } from "./random";
import type { GameEvent, Point } from "./types";

export function playRootSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "rootTurns":
      return playTurning(positionOf(event));
    case "rootReaches":
      return playReaching(positionOf(event));
    case "rootDrinks":
      return playDrinking(positionOf(event));
    case "rootFalls":
      return playFalling(positionOf(event));
  }
}

/* A branch that is bent much too far. */
function creak(position: SoundPosition, delay: number, share: number) {
  const from = randomBetween(150, 260);
  const wood = { filter: "bandpass", sharpness: 7, attack: 0.08 } as const;
  playNoise({ from: from * 3, to: from * 4.4, duration: 0.42, delay, ...wood, ...softer(position, share) });
  playTone({
    from,
    to: from * 1.3,
    duration: 0.36,
    delay,
    wave: "sawtooth",
    attack: 0.1,
    ...softer(position, share * 0.05),
  });
}

function rustle(position: SoundPosition, delay: number, share: number) {
  for (let leaf = 0; leaf < 7; leaf++) {
    const later = delay + leaf * 0.05 + Math.random() * 0.05;
    const from = randomBetween(3000, 5600);
    playNoise({ from, to: from * 0.6, duration: 0.05, delay: later, filter: "bandpass", ...softer(position, share) });
  }
}

/* Everything on it turns to the light at once. */
function playTurning(position: SoundPosition) {
  rustle(position, 0, 0.4);
  creak(position, 0.12, 0.9);
  creak(position, 0.5, 0.7);
  playNoise({ from: 130, to: 70, duration: 1.3, delay: 0.1, attack: 0.5, ...softer(position, 0.5) });
}

function playReaching(position: SoundPosition) {
  creak(position, 0, 1);
  creak(position, 0.16, 0.9);
  rustle(position, 0.2, 0.5);
}

function playDrinking(position: SoundPosition) {
  for (let gulp = 0; gulp < 4; gulp++) {
    const delay = gulp * 0.19;
    playNoise({
      from: 300,
      to: 760,
      duration: 0.12,
      delay,
      filter: "bandpass",
      sharpness: 4,
      ...softer(position, 0.8),
    });
    playTone({ from: 140, to: 90, duration: 0.1, delay: delay + 0.04, wave: "sine", ...softer(position, 0.3) });
  }
  /* The flashlight, on its way out. */
  playTone({ from: 1900, to: 120, duration: 0.7, volume: 0.05, wave: "triangle" });
}

function playFalling(position: SoundPosition) {
  for (let branch = 0; branch < 6; branch++) {
    const delay = branch * 0.13 + Math.random() * 0.07;
    playNoise({ from: 1700, to: 300, duration: 0.05, delay, ...softer(position, 0.7) });
  }
  creak(position, 0.1, 0.9);
  playNoise({ from: 200, to: 50, duration: 0.3, delay: 0.6, ...softer(position, 0.9) });
}
