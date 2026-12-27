/* A big lever, lamps that come on one row after the other, a punch clock, and somebody who knocks on the pipes. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import type { GameEvent, Point } from "./types";

export function playWallSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "leverThrown":
      return playLever(positionOf(event));
    case "lampsComeOn":
      return playLampRow(event.distance);
    case "clockedOut":
      return playPunchClock();
    case "radiatorKnocked":
      return [0, 0.26, 0.52].forEach((delay) => playKnock(positionOf(event), delay, 1));
    case "pipeKnocks":
      return playKnock(positionOf(event), 0, event.isAnswer ? 0.8 : 0.45);
    case "achievement":
      return playAchievement();
  }
}

function playLever(position: SoundPosition) {
  playNoise({ from: 700, to: 1500, duration: 0.22, filter: "bandpass", sharpness: 6, ...softer(position, 0.6) });
  playNoise({ from: 900, to: 80, duration: 0.2, delay: 0.24, ...softer(position, 0.65) });
  playTone({ from: 96, to: 48, duration: 0.5, delay: 0.24, wave: "sine", ...softer(position, 0.6) });
  playTone({ from: 50, duration: 1.8, delay: 0.4, wave: "sawtooth", ...softer(position, 0.08) });
}

/* Further away every time. */
function playLampRow(distance: number) {
  const volume = Math.max(0.04, 0.3 - distance * 0.009);
  playNoise({ from: 1900, to: 700, duration: 0.05, volume, filter: "bandpass", sharpness: 3 });
  playTone({ from: 74, to: 60, duration: 0.12, volume: volume * 0.8, wave: "sine" });
}

/* In, and a hammer comes down. */
function playPunchClock() {
  playNoise({ from: 1500, to: 2400, duration: 0.1, volume: 0.14, filter: "bandpass" });
  playNoise({ from: 1600, to: 200, duration: 0.09, volume: 0.6, delay: 0.16 });
  playTone({ from: 190, to: 88, duration: 0.12, volume: 0.35, wave: "triangle", delay: 0.16 });
  playTone({ from: 1568, duration: 0.7, volume: 0.09, wave: "sine", delay: 0.26 });
}

/* A knuckle on an empty pipe. */
function playKnock(position: SoundPosition, delay: number, strength: number) {
  playTone({ from: 236, to: 214, duration: 0.34, delay, wave: "triangle", ...softer(position, 0.5 * strength) });
  playTone({ from: 611, to: 590, duration: 0.16, delay, wave: "sine", ...softer(position, 0.22 * strength) });
  playNoise({ from: 1300, to: 400, duration: 0.03, delay, filter: "bandpass", ...softer(position, 0.8 * strength) });
}

/* Not a fanfare. Just a clock that strikes, somewhere outside. */
function playAchievement() {
  for (const [index, from] of [392, 330, 294, 392, 262].entries()) {
    playTone({ from, duration: 1.4, volume: 0.1, wave: "sine", delay: 0.5 + index * 0.55 });
    playTone({ from: from * 2.01, duration: 0.7, volume: 0.04, wave: "sine", delay: 0.5 + index * 0.55 });
  }
}
