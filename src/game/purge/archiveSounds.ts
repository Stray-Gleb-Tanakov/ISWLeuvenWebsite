/* The sounds of the archive: the heap, the lock of the vault, and the sword. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import type { GameEvent } from "./types";

type PositionOf = (source: { x: number; y: number }) => SoundPosition;

/* The four numbers sound like a phone. */
const DIGIT_PITCHES = [941, 770, 697, 852];

export function playArchiveSound(event: GameEvent, positionOf: PositionOf) {
  switch (event.type) {
    case "heapWakes":
      playTone({ from: 48, to: 31, duration: 2.6, volume: 0.6, wave: "sawtooth" });
      playNoise({ from: 200, to: 900, duration: 1.8, volume: 0.6, filter: "bandpass" });
      return playScrapMetal({ volume: 1, pan: 0 }, 9);
    case "heapWindsUp":
      playTone({ from: 70, to: 210, duration: 0.8, wave: "sawtooth", ...softer(positionOf(event), 0.4) });
      return playScrapMetal(positionOf(event), 5);
    case "heapCollapses":
      playNoise({ from: 600, to: 50, duration: 0.9, ...softer(positionOf(event), 1) });
      return playScrapMetal(positionOf(event), 12);
    case "heapEats":
      playNoise({ from: 1200, to: 240, duration: 0.24, ...softer(positionOf(event), 0.4) });
      return playTone({
        from: event.isMeal ? 130 : 90,
        to: 60,
        duration: 0.22,
        wave: "sawtooth",
        ...softer(positionOf(event), 0.22),
      });
    case "heapFalls":
      playNoise({ from: 900, to: 40, duration: 2, volume: 0.9 });
      playTone({ from: 90, to: 24, duration: 1.8, volume: 0.6, wave: "sawtooth" });
      return playScrapMetal({ volume: 1, pan: 0 }, 22);
    case "keypadBeeps": {
      const from = DIGIT_PITCHES[event.digit - 1] ?? 697;
      playTone({ from, duration: 0.16, volume: 0.13, wave: "sine" });
      return playTone({ from: from * 1.73, duration: 0.16, volume: 0.1, wave: "sine" });
    }
    case "wrongNumber":
      playTone({ from: 220, duration: 0.18, volume: 0.2, wave: "square" });
      return playTone({ from: 165, duration: 0.4, volume: 0.2, wave: "square", delay: 0.2 });
    case "vaultOpens":
      return playChord([0, 7, 12, 16], 0.12, 2.6);
    case "swordPulled":
      playNoise({ from: 1800, to: 6200, duration: 0.9, volume: 0.4, filter: "bandpass", sharpness: 6 });
      return playChord([0, 4, 7, 12, 16, 19, 24], 0.1, 3.4);
    case "hyperBeam":
      return playHyperBeam();
  }
}

/* A lot of small things that hit each other. */
function playScrapMetal(position: SoundPosition, pieces: number) {
  for (let piece = 0; piece < pieces; piece++) {
    const from = 500 + Math.random() * 2600;
    playTone({
      from,
      to: from * 0.8,
      duration: 0.05 + Math.random() * 0.12,
      wave: "triangle",
      delay: Math.random() * 0.09 * pieces,
      ...softer(position, 0.1),
    });
  }
}

/* One note after the other, going up. */
function playChord(notes: number[], pause: number, duration: number) {
  notes.forEach((note, index) => {
    const from = 261.6 * 2 ** (note / 12);
    const pan = (index / notes.length) * 0.8 - 0.4;
    playTone({ from, duration, volume: 0.12, wave: "triangle", delay: index * pause, pan });
  });
}

function playHyperBeam() {
  playTone({ from: 1400, to: 110, duration: 0.5, volume: 0.3, wave: "sawtooth" });
  playTone({ from: 2100, to: 330, duration: 0.42, volume: 0.16, wave: "square" });
  playTone({ from: 70, to: 34, duration: 0.6, volume: 0.6, wave: "sine" });
  playNoise({ from: 7000, to: 500, duration: 0.45, volume: 0.45, filter: "bandpass" });
}
