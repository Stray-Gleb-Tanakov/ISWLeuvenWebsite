/* The Day Shift. In the dark they can be heard before they can be seen: shoes, one of which drags, and somebody who
   talks to themselves. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import type { GameEvent, Point } from "./types";

export function playDayShiftSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "robotNotices":
      if (event.kind === "dayshift") playScream(positionOf(event));
      return;
    case "robotMoves":
      if (event.kind === "dayshift") playShoe(positionOf(event));
      return;
    case "dayShiftMutters":
      return playMutter(positionOf(event));
    case "dayShiftSwings":
      return playSwingComing(positionOf(event));
    case "dayShiftFalls":
      return playFall(positionOf(event));
    case "dayShiftTwitches":
      return playTwitch(positionOf(event));
    case "dayShiftRises":
      return playRising(positionOf(event));
    case "batteryGrabbed":
      return playGrab();
    case "batteryPulled":
      return playPull(positionOf(event));
  }
}

/* A kettle, a printer that jams, and somebody. */
function playScream(position: SoundPosition) {
  playTone({ from: 240, to: 980, duration: 0.34, wave: "sawtooth", ...softer(position, 0.3) });
  playTone({ from: 980, to: 690, duration: 0.62, delay: 0.3, wave: "sawtooth", ...softer(position, 0.3) });
  playTone({ from: 1011, to: 640, duration: 0.6, delay: 0.32, wave: "sawtooth", ...softer(position, 0.24) });
  playNoise({ from: 1500, to: 3600, duration: 0.9, filter: "bandpass", sharpness: 2.5, ...softer(position, 0.7) });
  playTone({ from: 92, to: 58, duration: 0.8, wave: "square", ...softer(position, 0.2) });
}

let isDragging = false;

/* One shoe steps, and the other one is pulled along. */
function playShoe(position: SoundPosition) {
  isDragging = !isDragging;
  if (isDragging) {
    playNoise({ from: 700, to: 380, duration: 0.2, filter: "bandpass", ...softer(position, 0.5) });
    return;
  }
  playNoise({ from: 1500, to: 300, duration: 0.05, ...softer(position, 0.6) });
  playTone({ from: 130, to: 62, duration: 0.09, wave: "sine", ...softer(position, 0.6) });
}

/* It sounds like words, from the other side of a wall. */
const SYLLABLES = [0, 0.13, 0.22, 0.41, 0.52, 0.7];

function playMutter(position: SoundPosition) {
  const voice = 92 + Math.random() * 26;
  for (const delay of SYLLABLES) {
    if (Math.random() < 0.2) continue;
    const pitch = voice * (0.92 + Math.random() * 0.2);
    const duration = 0.08 + Math.random() * 0.07;
    playTone({ from: pitch, to: pitch * 0.94, duration, delay, wave: "sawtooth", ...softer(position, 0.09) });
    const mouth = { from: 420 + Math.random() * 500, filter: "bandpass", sharpness: 4 } as const;
    playNoise({ ...mouth, duration, delay, ...softer(position, 0.3) });
  }
}

function playSwingComing(position: SoundPosition) {
  playTone({ from: 180, to: 330, duration: 0.3, wave: "sawtooth", ...softer(position, 0.16) });
  playNoise({ from: 400, to: 1900, duration: 0.18, delay: 0.26, filter: "bandpass", ...softer(position, 0.6) });
}

/* A body, and the glass of a bulb. */
function playFall(position: SoundPosition) {
  playTone({ from: 620, to: 70, duration: 0.5, wave: "sawtooth", ...softer(position, 0.16) });
  playNoise({ from: 420, to: 70, duration: 0.24, delay: 0.42, ...softer(position, 1) });
  playNoise({ from: 5200, to: 3400, duration: 0.12, delay: 0.46, filter: "highpass", ...softer(position, 0.2) });
}

/* Fingernails on linoleum. */
function playTwitch(position: SoundPosition) {
  const nail = { from: 2600, to: 1900, duration: 0.035, filter: "bandpass", sharpness: 3 } as const;
  for (const delay of [0, 0.06, 0.11, 0.2]) {
    playNoise({ ...nail, delay, ...softer(position, 0.6) });
  }
  playTone({ from: 74, to: 110, duration: 0.16, wave: "sawtooth", ...softer(position, 0.1) });
}

function playRising(position: SoundPosition) {
  playTone({ from: 48, to: 190, duration: 2.1, wave: "sawtooth", ...softer(position, 0.14) });
  const joint = { from: 1700, to: 500, duration: 0.05, filter: "bandpass", sharpness: 2 } as const;
  for (const delay of [0.3, 0.75, 1.1, 1.35, 1.8]) {
    playNoise({ ...joint, delay, ...softer(position, 0.8) });
  }
}

function playGrab() {
  playNoise({ from: 1100, to: 1700, duration: 0.3, volume: 0.2, filter: "bandpass" });
  playNoise({ from: 900, to: 2100, duration: 0.9, volume: 0.16, delay: 0.4, filter: "bandpass" });
}

/* Out, and then it's very quiet. */
function playPull(position: SoundPosition) {
  playNoise({ from: 2600, to: 500, duration: 0.07, filter: "bandpass", ...softer(position, 0.9) });
  playTone({ from: 210, to: 34, duration: 1.1, wave: "sawtooth", ...softer(position, 0.18) });
}
