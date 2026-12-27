/* The Night Shift: boots that are dragged over the floor, keys, an enamel mug, and somebody who tries to talk with his
   mouth shut. */

import { CENTRED, playNoise, playTone, softer, type SoundPosition } from "./audio";
import { randomBetween } from "./random";
import type { GameEvent, Point } from "./types";

export function playNightShiftSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "nightShiftArrives":
      return playArrival();
    case "nightShiftMoves":
      return playScrape(positionOf(event), 0, 0.5);
    case "nightShiftGrabs":
      return playGrab();
    case "nightShiftShakes":
      return playShake();
    case "nightShiftTouches":
      return playLeaving();
  }
}

/* Two low notes that don't fit together. */
function playArrival() {
  playTone({ from: 58, to: 52, duration: 3, volume: 0.45, wave: "sine" });
  playTone({ from: 61.5, to: 55.5, duration: 3, volume: 0.35, wave: "sine" });
  playNoise({ from: 300, to: 90, duration: 1.4, volume: 0.2, delay: 0.4 });
}

/* Something heavy, dragged over the floor. */
function playScrape(position: SoundPosition, delay: number, share: number) {
  const volume = softer(position, share);
  playNoise({ from: 380, to: 900, duration: 0.3, delay, filter: "bandpass", sharpness: 5, ...volume });
}

/* ---------- in its hands ---------- */

/* Two hands on a jacket, and the breath that goes out of somebody. */
function playGrab() {
  playNoise({ from: 420, to: 70, duration: 0.22, volume: 0.9 });
  playTone({ from: 74, to: 38, duration: 0.3, volume: 0.6, wave: "sine" });
  playNoise({ from: 1900, to: 700, duration: 0.16, delay: 0.03, volume: 0.35, filter: "bandpass", sharpness: 1.4 });
  playNoise({ from: 760, to: 1500, duration: 0.34, delay: 0.12, attack: 0.06, volume: 0.3, filter: "bandpass" });
  playMuffledVoice(0.42);
}

function playShake() {
  playNoise({ from: 900, to: 260, duration: 0.17, volume: 0.55 });
  playNoise({ from: 2300, to: 1100, duration: 0.12, delay: 0.02, volume: 0.24, filter: "bandpass", sharpness: 1.2 });
  playKeys(0.03, 0.09);
  playMug(0.05, 0.12);
  playMuffledVoice(0.1);
}

function playKeys(delay: number, volume: number) {
  for (let key = 0; key < 5; key++) {
    const from = randomBetween(3100, 6200);
    playTone({ from, duration: 0.07, delay: delay + key * 0.024, volume: volume * randomBetween(0.5, 1), wave: "sine" });
  }
}

/* Enamel on a belt buckle. */
function playMug(delay: number, volume: number) {
  for (const [from, share] of [[1180, 1], [1735, 0.6], [2890, 0.35]]) {
    playTone({ from, duration: 0.16, delay, volume: volume * share, wave: "sine" });
  }
}

/* It means something. It just can't get out: a hum that goes up like a question, and then gives up. */
function playMuffledVoice(delay: number) {
  const low = randomBetween(98, 116);
  const high = low * randomBetween(1.4, 1.62);
  const hum = [[1, 0.34], [2, 0.15], [3, 0.05]];
  for (const [overtone, volume] of hum) {
    const [from, to] = [low * overtone, high * overtone];
    playTone({ from, to, duration: 0.3, delay, attack: 0.09, volume, wave: "triangle" });
    playTone({ from: to, to: from * 0.86, duration: 0.3, delay: delay + 0.19, attack: 0.04, volume, wave: "triangle" });
  }
  /* Through the nose. */
  playNoise({ from: 260, to: 420, duration: 0.42, delay, attack: 0.1, volume: 0.16, filter: "bandpass", sharpness: 4 });
}

/* Their eyes are shut, and it goes back to work. */
function playLeaving() {
  playTone({ from: 66, to: 34, duration: 1.2, volume: 0.5, wave: "sine" });
  const steps = [0.35, 0.95, 1.6];
  steps.forEach((delay, step) => playScrape(softer(CENTRED, 1 - step * 0.3), delay, 0.42));
  playMug(1.72, 0.035);
}
