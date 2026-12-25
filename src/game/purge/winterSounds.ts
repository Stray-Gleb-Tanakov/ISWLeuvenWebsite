/* The sounds of the robots that only live where it's cold. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import type { GameEvent, Point, RobotKind } from "./types";

export function playWinterSound(event: GameEvent, placeOf: (point: Point) => SoundPosition) {
  switch (event.type) {
    case "callerRings":
      return playRing(event.isHeard, placeOf(event));
    case "kettleWhistles":
      return playWhistle(placeOf(event));
    case "augerDigs":
      return playDigging(placeOf(event));
    case "augerComesUp":
      return playEruption(placeOf(event));
    case "plowRevs":
      return playEngine(placeOf(event));
    case "plowCrashes":
      return playCrash(placeOf(event));
    case "robotMoves":
      return playWinterSteps(event.kind, placeOf(event));
  }
}

/* An old ringtone, and after it a breath of cold air. */
function playRing(isHeard: boolean, position: SoundPosition) {
  [1318, 1175, 740, 831].forEach((from, index) => {
    playTone({ from, duration: 0.075, delay: index * 0.085, ...softer(position, 0.2) });
  });
  if (!isHeard) return;
  playNoise({ from: 3800, to: 700, duration: 0.5, filter: "bandpass", delay: 0.12, volume: 0.22 });
}

/* Higher and higher. */
function playWhistle(position: SoundPosition) {
  playTone({ from: 900, to: 2450, duration: 0.85, wave: "sine", ...softer(position, 0.3) });
  playTone({ from: 915, to: 2490, duration: 0.85, wave: "sine", ...softer(position, 0.2) });
  playNoise({ from: 2400, to: 6500, duration: 0.85, filter: "bandpass", ...softer(position, 0.25) });
}

function playDigging(position: SoundPosition) {
  for (let crunch = 0; crunch < 7; crunch++) {
    const from = 240 + crunch * 45;
    playNoise({ from, to: 90, duration: 0.11, delay: crunch * 0.1, ...softer(position, 0.7) });
  }
  playTone({ from: 48, to: 96, duration: 0.75, wave: "sawtooth", ...softer(position, 0.3) });
}

function playEruption(position: SoundPosition) {
  playNoise({ from: 1700, to: 130, duration: 0.45, ...softer(position, 0.95) });
  playTone({ from: 210, to: 520, duration: 1.6, wave: "sawtooth", ...softer(position, 0.1) });
}

function playEngine(position: SoundPosition) {
  playTone({ from: 46, to: 118, duration: 1.15, wave: "sawtooth", ...softer(position, 0.6) });
  playTone({ from: 47.5, to: 122, duration: 1.15, wave: "sawtooth", ...softer(position, 0.4) });
  playNoise({ from: 180, to: 520, duration: 1.15, ...softer(position, 0.5) });
}

function playCrash(position: SoundPosition) {
  playNoise({ from: 1300, to: 55, duration: 0.7, ...position });
  playTone({ from: 92, to: 30, duration: 0.6, wave: "sine", ...softer(position, 0.9) });
  playTone({ from: 740, to: 690, duration: 0.5, delay: 0.1, ...softer(position, 0.1) });
}

function playWinterSteps(kind: RobotKind, position: SoundPosition) {
  if (kind === "auger") {
    playNoise({ from: 520, to: 160, duration: 0.12, ...softer(position, 0.4) });
  } else if (kind === "plow") {
    playTone({ from: 52, to: 47, duration: 0.32, wave: "sawtooth", ...softer(position, 0.35) });
  } else if (kind === "kettle") {
    playTone({ from: 1250, to: 980, duration: 0.05, wave: "triangle", ...softer(position, 0.18) });
  } else if (kind === "radiator") {
    playTone({ from: 190, to: 172, duration: 0.3, wave: "triangle", ...softer(position, 0.45) });
    playNoise({ from: 260, to: 60, duration: 0.15, ...softer(position, 0.5) });
  }
}
