/* The sounds outside: steps in the snow and on the ice, the generator, and the bus. The wind has its own
   file, windSound.ts. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";

/* A crunch is a handful of tiny breaks, each a bit different, and the weight that comes after. */
const CRUNCH_GRAINS = 6;

export function playSnowStep(loudness: number) {
  const volume = 0.06 + loudness * 0.028;
  for (let grain = 0; grain < CRUNCH_GRAINS; grain++) {
    playNoise({
      from: 1100 + Math.random() * 2300,
      to: 700,
      duration: 0.03 + Math.random() * 0.035,
      filter: "bandpass",
      sharpness: 1.8,
      volume: volume * (0.6 + Math.random() * 0.7),
      delay: grain * 0.021 + Math.random() * 0.012,
    });
  }
  playNoise({ from: 210, to: 70, duration: 0.13, volume: volume * 1.1, delay: 0.05 });
}

export function playIceStep(loudness: number) {
  const volume = 0.04 + loudness * 0.02;
  playNoise({ from: 4200, to: 2600, duration: 0.03, volume, filter: "bandpass", sharpness: 3 });
  playTone({ from: 310, to: 250, duration: 0.22, volume: volume * 0.7, wave: "sine" });
}

/* A frozen lake sings when it cracks: a falling tone that comes back from the other shore. */
export function playIceCrack(amount: number) {
  playNoise({ from: 5200, to: 900, duration: 0.09, volume: 0.35 + amount * 0.3, filter: "highpass" });
  for (let echo = 0; echo < 4; echo++) {
    playTone({
      from: 1900 - echo * 210,
      to: 190,
      duration: 0.3 + echo * 0.08,
      volume: (0.16 + amount * 0.14) / (echo + 1),
      wave: "sine",
      delay: echo * 0.13,
      pan: echo % 2 === 0 ? -0.4 : 0.5,
    });
  }
}

/* The ground answers a moment later. */
export function playBusStep(position: SoundPosition) {
  playTone({ from: 58, to: 24, duration: 0.9, wave: "sine", ...softer(position, 1) });
  playNoise({ from: 170, to: 40, duration: 0.7, ...softer(position, 0.9) });
  playNoise({ from: 420, to: 160, duration: 1.2, delay: 0.25, ...softer(position, 0.22) });
  playTone({ from: 118, to: 96, duration: 1.5, wave: "sawtooth", delay: 0.4, ...softer(position, 0.07) });
}

/* It coughs, and the last time it keeps coughing until it runs. */
const ENGINE_BEATS = 26;

export function playGenerator(starts: boolean) {
  playNoise({ from: 700, to: 2400, duration: 0.28, volume: 0.3, filter: "bandpass", sharpness: 3 });
  const beats = starts ? ENGINE_BEATS : 4;
  let delay = 0.25;
  for (let beat = 0; beat < beats; beat++) {
    const volume = starts ? 0.42 : 0.34 - beat * 0.07;
    playTone({ from: 72, to: 44, duration: 0.09, volume, wave: "sawtooth", delay });
    playNoise({ from: 520, to: 130, duration: 0.08, volume: volume * 0.8, delay });
    delay += starts ? Math.max(0.055, 0.17 - beat * 0.006) : 0.13 + beat * 0.05;
  }
}
