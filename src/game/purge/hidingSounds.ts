/* Inside a locker: a door, somebody's breath, and somebody's heart. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import type { GameEvent, Point } from "./types";

export function playHidingSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "lockerShuts":
      playNoise({ from: 1300, to: 600, duration: 0.3, volume: 0.36, filter: "bandpass", sharpness: 7 });
      return playNoise({ from: 420, to: 90, duration: 0.09, volume: 0.8, delay: 0.32 });
    case "lockerLeft":
      return playNoise({ from: 600, to: 1500, duration: 0.3, volume: 0.9, filter: "bandpass", sharpness: 7 });
    case "breathes":
      return event.isGasp ? playGasp() : playBreath();
    case "heartBeats":
      playTone({ from: 62, to: 40, duration: 0.12, volume: 0.5, wave: "sine" });
      return playTone({ from: 54, to: 38, duration: 0.1, volume: 0.34, wave: "sine", delay: 0.17 });
    case "looksInside":
      return playLookingInside(positionOf(event));
    case "draggedOut":
      playNoise({ from: 1700, to: 200, duration: 0.35, ...softer(positionOf(event), 1) });
      return playTone({ from: 340, to: 90, duration: 0.4, wave: "sawtooth", ...softer(positionOf(event), 0.3) });
  }
}

function playBreath() {
  playNoise({ from: 600, to: 1050, duration: 0.45, volume: 0.2, filter: "bandpass", sharpness: 1.4 });
  playNoise({ from: 820, to: 380, duration: 0.6, volume: 0.22, filter: "bandpass", sharpness: 1.2, delay: 0.55 });
}

function playGasp() {
  playNoise({ from: 900, to: 2100, duration: 0.34, volume: 0.4, filter: "bandpass", sharpness: 1.4 });
  playNoise({ from: 1300, to: 480, duration: 0.5, volume: 0.24, filter: "bandpass", delay: 0.38 });
}

/* A hand on the outside of the door. */
function playLookingInside(position: SoundPosition) {
  playNoise({ from: 1500, to: 900, duration: 0.7, filter: "bandpass", sharpness: 9, ...softer(position, 0.85) });
  playTone({ from: 118, duration: 1.4, wave: "sawtooth", ...softer(position, 0.05) });
}
