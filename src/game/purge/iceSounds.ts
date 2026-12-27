/* The third floor: ice that is dragged over a carpet, steam, and somebody's skin. Ice doesn't beep, so nearly all of
   this is noise: short, sharp and high when it cracks, and slow and low when all of it moves. */

import { playNoise, playTone, softer, type NoiseOptions, type SoundPosition } from "./audio";
import { randomBetween } from "./random";
import type { GameEvent, Point } from "./types";

const HERE: SoundPosition = { volume: 1, pan: 0 };

export function playIceSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "iceArrives":
      return playSliding(positionOf(event));
    case "iceCreaks":
      return playSliding(softer(positionOf(event), 0.6));
    case "iceKnocks":
      return playKnocking(positionOf(event));
    case "iceBreathes":
      return playBreath();
    case "iceIsThin":
      return playCracks(positionOf(event), 9, 1.8, 1.1);
    case "iceShatters":
      return playShattering(softer(positionOf(event), 0.75));
    case "sticksToIce":
      playNoise({ from: 1300, to: 420, duration: 0.09, volume: 0.7, filter: "bandpass" });
      /* Warm skin on something this cold. */
      return playTicks(HERE, { count: 26, seconds: 0.9, strength: 0.55, from: 3000, to: 7500 });
    case "freezes":
      playCracks(HERE, 4, 0.5, 0.7);
      return playTicks(HERE, { count: 18, seconds: 0.8, strength: 0.22, from: 4000, to: 9000 });
    case "tornOffIce":
      return playTearing();
    case "playerFrozen":
      playCracks(HERE, 12, 0.6, 2);
      return playNoise({ from: 420, to: 50, duration: 3.2, volume: 0.8, attack: 0.9 });
    case "valveOpens":
      return playValve(positionOf(event));
    case "valveIsEmpty":
      return playClack(positionOf(event));
  }
}

/* ---------- all of it moves ---------- */

/* It groans, comes loose, and grinds over the floor in a lot of small jerks. */
function playSliding(position: SoundPosition) {
  const groan = randomBetween(82, 118);
  playNoise({
    from: groan,
    to: groan * 0.7,
    duration: 0.7,
    attack: 0.25,
    filter: "bandpass",
    sharpness: 9,
    ...softer(position, 2.4),
  });
  let time = 0.14;
  while (time < 0.78) {
    /* The hardest in the middle of the jerk. */
    const strength = Math.sin(((time - 0.14) / 0.64) * Math.PI) * randomBetween(0.5, 1);
    const from = randomBetween(170, 520);
    const duration = randomBetween(0.05, 0.12);
    playNoise({ from, to: from * 0.55, duration, delay: time, sharpness: 1.4, ...softer(position, strength * 0.85) });
    time += randomBetween(0.022, 0.06);
  }
  playTone({ from: 46, to: 33, duration: 0.9, delay: 0.12, attack: 0.2, wave: "sine", ...softer(position, 0.6) });
  playCracks(position, 2, 0.4, 1);
}

/* ---------- it cracks ---------- */

/* A crack runs through a big block so fast that the high part of it arrives first. */
function playCracks(position: SoundPosition, count: number, strength: number, seconds: number) {
  for (let crack = 0; crack < count; crack++) {
    const delay = Math.random() * seconds;
    const share = randomBetween(0.4, 1) * strength;
    const from = randomBetween(4200, 7800);
    const snap: NoiseOptions = { from, to: 380, duration: 0.07, delay, filter: "bandpass", sharpness: 2.2 };
    playNoise({ ...snap, ...softer(position, share) });
    const deep = randomBetween(240, 420);
    playNoise({ from: deep, to: 90, duration: 0.13, delay: delay + 0.008, ...softer(position, share * 0.7) });
  }
}

interface Ticks {
  count: number;
  seconds: number;
  strength: number;
  from: number;
  to: number;
}

/* Like a frying pan, but the other way around. More of them at the start. */
function playTicks(position: SoundPosition, { count, seconds, strength, from, to }: Ticks) {
  for (let tick = 0; tick < count; tick++) {
    const pitch = randomBetween(from, to);
    const delay = Math.random() ** 1.6 * seconds;
    const share = randomBetween(0.25, 1) * strength;
    const click: NoiseOptions = { from: pitch, duration: 0.012, delay, filter: "bandpass", sharpness: 3 };
    playNoise({ ...click, ...softer(position, share) });
  }
}

/* One blow, the pieces that come down after it, and the small ones that keep sliding for a while. */
function playShattering(position: SoundPosition) {
  playNoise({ from: 5200, to: 300, duration: 0.16, sharpness: 0.6, ...softer(position, 1.1) });
  playNoise({ from: 900, to: 60, duration: 0.6, ...softer(position, 0.9) });
  playTone({ from: 74, to: 28, duration: 0.7, wave: "sine", ...softer(position, 0.7) });
  for (let piece = 0; piece < 9; piece++) {
    const delay = randomBetween(0.18, 0.95);
    const from = randomBetween(260, 620);
    playNoise({ from, to: 80, duration: 0.12, delay, ...softer(position, randomBetween(0.3, 0.8)) });
    playCracksAt(position, delay, randomBetween(0.15, 0.4));
  }
  playTicks(position, { count: 60, seconds: 2.4, strength: 0.4, from: 2400, to: 8200 });
}

function playCracksAt(position: SoundPosition, delay: number, strength: number) {
  const from = randomBetween(3000, 6500);
  playNoise({ from, to: 700, duration: 0.05, delay, filter: "bandpass", sharpness: 2, ...softer(position, strength) });
}

/* ---------- somebody ---------- */

/* When, and how hard. */
const KNOCKS = [
  [0.45, 0.85],
  [0.8, 1],
  [1.75, 0.7],
];

/* A flat hand, a long way inside. Twice, and once more when nobody answers. */
function playKnocking(position: SoundPosition) {
  for (const [delay, strength] of KNOCKS) {
    playNoise({ from: 230, to: 60, duration: 0.11, delay, ...softer(position, 1.9 * strength) });
    playTone({ from: 78, to: 55, duration: 0.13, delay, wave: "sine", ...softer(position, 0.4 * strength) });
    /* What it does to the ice. */
    const ring: NoiseOptions = { from: 640, to: 260, duration: 0.2, delay, filter: "bandpass", sharpness: 5 };
    playNoise({ ...ring, ...softer(position, 0.3) });
  }
}

/* In, out. Not the player's. */
function playBreath() {
  playNoise({ from: 520, to: 1150, duration: 0.8, attack: 0.5, volume: 0.42, filter: "bandpass", sharpness: 1.1 });
  playNoise({ from: 900, to: 300, duration: 1.5, delay: 0.95, attack: 0.3, volume: 0.7, filter: "bandpass" });
  playNoise({ from: 210, to: 140, duration: 1.2, delay: 1, attack: 0.3, volume: 0.35 });
}

/* Slowly, and then all at once. */
function playTearing() {
  playTicks(HERE, { count: 14, seconds: 0.12, strength: 0.6, from: 1400, to: 3600 });
  playNoise({ from: 700, to: 3800, duration: 0.24, attack: 0.16, volume: 0.9, filter: "bandpass", sharpness: 1.2 });
  playNoise({ from: 420, to: 120, duration: 0.14, delay: 0.2, volume: 0.6 });
}

/* ---------- the radiators ---------- */

/* A wheel that hasn't moved for years, and then everything that was behind it. */
function playValve(position: SoundPosition) {
  for (let turn = 0; turn < 3; turn++) {
    const from = randomBetween(820, 1050);
    const squeak = { from, to: from * 1.35, duration: 0.13, delay: turn * 0.15, attack: 0.05 };
    playNoise({ ...squeak, filter: "bandpass", sharpness: 16, ...softer(position, 1.1) });
  }
  const steam: Omit<NoiseOptions, "from"> = { duration: 5.2, delay: 0.42, attack: 0.3, filter: "bandpass" };
  playNoise({ ...steam, from: 5200, to: 4300, ...softer(position, 0.34) });
  playNoise({ ...steam, from: 1500, to: 900, ...softer(position, 0.3) });
}

/* It turns, and nothing comes. */
function playClack(position: SoundPosition) {
  for (const delay of [0, 0.12]) {
    const metal: NoiseOptions = { from: 1900, to: 700, duration: 0.05, delay, filter: "bandpass", sharpness: 6 };
    playNoise({ ...metal, ...softer(position, 2.2) });
    playNoise({ from: 300, to: 140, duration: 0.07, delay, ...softer(position, 1.2) });
  }
}
