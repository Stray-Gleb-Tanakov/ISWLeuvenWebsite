/* The sounds of the stuck lift. Everything here has to sound heavy: low, slow, and with metal that
   gives way a moment after the weight lands on it. */

import { CENTRED, playNoise, playTone, softer, type SoundPosition } from "./audio";
import type { GameEvent } from "./types";

type PositionOf = (source: { x: number; y: number }) => SoundPosition;

export function playLiftSound(event: GameEvent, positionOf: PositionOf) {
  switch (event.type) {
    case "liftStops":
      playMusicDying();
      playThud(CENTRED, 1);
      return playMetalGroan(CENTRED, 0.9, 0.2);
    case "liftGroans":
      return playMetalGroan({ volume: 1, pan: Math.random() - 0.5 }, event.strength * 0.7);
    case "liftStrains":
      return playCableStrain();
    case "liftSlips":
      return playSlip();
    case "canHits":
      return playCan(positionOf(event));
    case "roofLands":
      playThud(CENTRED, 1.3);
      playMetalGroan(CENTRED, 1, 0.25);
      playMetalGroan({ volume: 1, pan: 0.5 }, 0.8, 1.3);
      return playCableStrain(0.4);
    case "roofSteps":
      playThud(softer(positionOf(event), 1.5), 0.7);
      return playBuckle(positionOf(event), 0.05);
    case "roofListens":
      return playBreath(positionOf(event));
    case "roofAims":
      return playCeilingGivesWay(positionOf(event));
    case "roofStabs":
      return playStab(positionOf(event));
    case "roofTears":
      return playTear(positionOf(event));
    case "roofGone":
      return playSomethingFalls();
    case "brakesOff":
      return playBrakesOff();
    case "liftArrives":
      return playArrival();
  }
}

/* A weight on a steel roof: more felt than heard. */
function playThud(position: SoundPosition, size: number) {
  playTone({ from: 66, to: 26, duration: 0.55 * size, wave: "sine", ...softer(position, 0.95) });
  playTone({ from: 41, to: 23, duration: 0.9 * size, wave: "sine", ...softer(position, 0.6) });
  playNoise({ from: 260, to: 45, duration: 0.4 * size, ...softer(position, 0.8) });
  /* The same bang an octave higher, for speakers that are too small for the rest. */
  playTone({ from: 148, to: 64, duration: 0.3 * size, wave: "triangle", ...softer(position, 0.55) });
}

/* The sheet of metal bends a little, and jumps back. */
function playBuckle(position: SoundPosition, delay: number) {
  const pitch = 150 + Math.random() * 60;
  const shape = { duration: 0.3, wave: "triangle", delay } as const;
  playTone({ from: pitch, to: pitch * 0.86, ...shape, ...softer(position, 0.16) });
  playTone({ from: pitch * 2.37, to: pitch * 2.1, ...shape, ...softer(position, 0.06) });
  for (let rattle = 0; rattle < 3; rattle++) {
    playNoise({
      from: 2100 + rattle * 500,
      duration: 0.03,
      filter: "bandpass",
      sharpness: 6,
      delay: delay + 0.08 + rattle * 0.055,
      ...softer(position, 0.12 / (rattle + 1)),
    });
  }
}

/* Big metal under tension. Its overtones don't fit together, that's what makes it sound wrong. */
const OVERTONES = [1, 1.51, 2.37, 3.42];

function playMetalGroan(position: SoundPosition, strength: number, delay = 0) {
  const pitch = 96 + Math.random() * 48;
  const duration = 1.1 + strength * 1.3;
  const goesUp = Math.random() < 0.4;
  OVERTONES.forEach((overtone, index) => {
    const from = pitch * overtone;
    playNoise({
      from,
      to: from * (goesUp ? 1.22 : 0.8),
      duration: duration * (1 - index * 0.12),
      filter: "bandpass",
      sharpness: 26,
      delay: delay + index * 0.03,
      ...softer(position, ((1.2 + strength * 5) * strength ** 0.3) / (index + 1)),
    });
  });
  const hum = { from: pitch * 0.5, to: pitch * 0.42, duration, wave: "sawtooth" } as const;
  playTone({ ...hum, delay, ...softer(position, 0.05 + strength * 0.13) });
}

/* The cable sings: high, clear, and getting higher. */
function playCableStrain(delay = 0) {
  playTone({ from: 1180, to: 1420, duration: 1.5, volume: 0.05, wave: "triangle", delay });
  playTone({ from: 1786, to: 2130, duration: 1.3, volume: 0.03, wave: "sine", delay, pan: 0.3 });
  playMetalGroan(CENTRED, 0.6, delay);
}

function playSlip() {
  playTone({ from: 1700, to: 760, duration: 0.45, volume: 0.13, wave: "sawtooth" });
  playNoise({ from: 3400, to: 1300, duration: 0.5, volume: 0.4, filter: "bandpass", sharpness: 3 });
  playNoise({ from: 320, to: 40, duration: 0.7, volume: 0.95, delay: 0.42 });
  playTone({ from: 58, to: 24, duration: 0.9, volume: 0.9, wave: "sine", delay: 0.42 });
  playMetalGroan(CENTRED, 0.9, 0.6);
}

/* It listens. So does the player. */
function playBreath(position: SoundPosition) {
  const breath = { filter: "bandpass", sharpness: 2.5 } as const;
  playNoise({ from: 190, to: 330, duration: 0.7, ...breath, ...softer(position, 1.1) });
  playNoise({ from: 300, to: 150, duration: 1.1, delay: 0.75, ...breath, ...softer(position, 1.5) });
}

/* The warning: all of its weight on one leg. */
function playCeilingGivesWay(position: SoundPosition) {
  playNoise({
    from: 210,
    to: 520,
    duration: 0.95,
    filter: "bandpass",
    sharpness: 12,
    ...softer(position, 4),
  });
  playTone({ from: 74, to: 128, duration: 0.95, wave: "sawtooth", ...softer(position, 0.2) });
  for (let tick = 0; tick < 5; tick++) playBuckle(softer(position, 1.6), 0.12 + tick * 0.17);
}

function playStab(position: SoundPosition) {
  playNoise({ from: 6200, to: 900, duration: 0.22, filter: "highpass", ...softer(position, 0.75) });
  playTone({ from: 940, to: 300, duration: 0.2, wave: "sawtooth", ...softer(position, 0.22) });
  playThud(softer(position, 0.9), 0.8);
}

function playTear(position: SoundPosition) {
  playNoise({ from: 900, to: 3800, duration: 1.2, filter: "bandpass", ...softer(position, 1.3) });
  playTone({ from: 260, to: 940, duration: 1.1, wave: "sawtooth", ...softer(position, 0.18) });
  playMetalGroan(position, 1, 0.3);
}

/* Further and further down. The last bang is very far away. */
function playSomethingFalls() {
  playNoise({ from: 2600, to: 300, duration: 0.8, volume: 0.6 });
  playTone({ from: 620, to: 70, duration: 3.4, volume: 0.13, wave: "sawtooth" });
  [0.5, 1.2, 2.1, 3.6].forEach((delay, index) => {
    const volume = 0.5 / (index + 1);
    playNoise({ from: 700 - index * 130, to: 60, duration: 0.5, volume, delay });
  });
}

function playBrakesOff() {
  playNoise({ from: 2400, to: 500, duration: 0.16, volume: 0.6, filter: "bandpass" });
  playNoise({ from: 220, to: 1700, duration: 4.6, volume: 0.6, filter: "bandpass", delay: 0.15 });
  playTone({ from: 48, to: 118, duration: 4.4, volume: 0.24, wave: "sawtooth", delay: 0.15 });
  /* Then the brakes think again. */
  playTone({ from: 2100, to: 620, duration: 1.1, volume: 0.16, wave: "sawtooth", delay: 4.1 });
  playNoise({ from: 4200, to: 1100, duration: 1.1, volume: 0.45, filter: "bandpass", delay: 4.1 });
}

function playArrival() {
  playThud(CENTRED, 1.1);
  playMetalGroan(CENTRED, 0.6, 0.2);
  playTone({ from: 1046, duration: 0.7, volume: 0.2, wave: "sine", delay: 1 });
  playTone({ from: 784, duration: 1.1, volume: 0.2, wave: "sine", delay: 1.3 });
}

/* The tape stops, from one bar to the next. */
function playMusicDying() {
  playTone({ from: 523, to: 48, duration: 1.3, volume: 0.13, wave: "triangle" });
  playTone({ from: 392, to: 36, duration: 1.4, volume: 0.12, wave: "triangle" });
  playTone({ from: 330, to: 30, duration: 1.5, volume: 0.1, wave: "triangle" });
}

function playCan(position: SoundPosition) {
  playTone({ from: 2350, to: 2050, duration: 0.07, wave: "triangle", ...softer(position, 0.1) });
  playTone({ from: 3620, to: 3300, duration: 0.05, wave: "sine", ...softer(position, 0.06) });
}
