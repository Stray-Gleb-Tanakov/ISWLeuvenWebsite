/* The fourth floor: an old wooden lift on a chain that never stops, and air that comes up through the floor. */

import { playNoise, playTone, softer, type NoiseOptions, type SoundPosition } from "./audio";
import { randomBetween } from "./random";
import type { GameEvent, Point } from "./types";

export function playStoreySound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "cabinPasses":
      return playCabin(positionOf(event));
    case "fallsThrough":
      return playNoise({ from: 420, to: 1500, duration: 0.5, volume: 0.3, filter: "bandpass" });
    case "blownThrough":
      playNoise({ from: 700, to: 2300, duration: 0.8, volume: 0.32, filter: "bandpass" });
      return playTone({ from: 120, to: 190, duration: 0.7, wave: "sine", volume: 0.1 });
    case "ridesOver":
      return playTurning(1);
    case "ridesUnder":
      return playTurning(0.7);
    case "wheelsTurn":
      return playWheel();
    case "ridesOut":
      playNoise({ from: 260, to: 90, duration: 0.4, volume: 0.6 });
      return playTone({ from: 70, to: 58, duration: 0.5, wave: "sine", volume: 0.24 });
    case "riderLetsGo":
      return playFingers();
  }
}

/* A wheel or a chain that needs oil. */
function playSqueak(position: SoundPosition, delay: number, strength: number) {
  const from = randomBetween(430, 640);
  const squeak: NoiseOptions = { from, to: from * 1.22, duration: 0.4, delay, attack: 0.16 };
  playNoise({ ...squeak, filter: "bandpass", sharpness: 18, ...softer(position, strength) });
}

/* A knock from the guide rails, and a chain that needs oil. */
function playCabin(position: SoundPosition) {
  playNoise({ from: 240, to: 110, duration: 0.1, ...softer(position, 1.9) });
  playNoise({ from: 200, to: 90, duration: 0.1, delay: 0.24, ...softer(position, 1.4) });
  playNoise({ from: 95, to: 70, duration: 0.9, attack: 0.2, ...softer(position, 1.2) });
  playSqueak(position, 0.3, 0.7);
}

/* The cabin goes sideways, and everything above it gets very loud. */
function playTurning(strength: number) {
  playNoise({ from: 90, to: 52, duration: 3.2, volume: 0.62 * strength });
  playTone({ from: 48, to: 34, duration: 3.6, wave: "sine", volume: 0.34 * strength });
  playNoise({ from: 1500, to: 500, duration: 0.14, delay: 0.1, volume: 0.35 * strength, filter: "bandpass" });
}

function playWheel() {
  playNoise({ from: 170, to: 80, duration: 0.16, volume: 0.95 });
  playSqueak({ volume: 1, pan: 0 }, 0.12, 0.8);
  playNoise({ from: 74, to: 60, duration: 0.95, volume: 0.8 });
}

/* One after the other. They haven't been moved for a long time. */
function playFingers() {
  for (let finger = 0; finger < 4; finger++) {
    const crack: NoiseOptions = { from: 2400 - finger * 260, to: 900, duration: 0.05, delay: finger * 0.13 };
    playNoise({ ...crack, volume: 1.3, filter: "bandpass", sharpness: 2 });
  }
  playNoise({ from: 900, to: 300, duration: 0.7, delay: 0.55, volume: 0.24, filter: "bandpass" });
}
