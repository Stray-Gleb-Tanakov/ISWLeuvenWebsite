/* The locker with the suit in it, the cloth, and the buckles at the back. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import type { GameEvent } from "./types";

type SuitEvent = Extract<
  GameEvent,
  { type: "suitLockerOpens" | "liftRefuses" | "suitTaken" | "buckle" | "suitOn" }
>;

export function playSuitSound(event: SuitEvent, position: SoundPosition) {
  switch (event.type) {
    case "suitLockerOpens":
      /* A lock, a door that hasn't moved for years, and a lamp. */
      playNoise({ from: 2400, to: 700, duration: 0.05, filter: "bandpass", ...softer(position, 0.6) });
      playNoise({
        from: 600,
        to: 1300,
        duration: 0.6,
        delay: 0.12,
        filter: "bandpass",
        sharpness: 8,
        ...softer(position, 0.9),
      });
      return playTone({ from: 100, duration: 0.9, delay: 0.7, wave: "sawtooth", ...softer(position, 0.06) });
    case "liftRefuses":
      playTone({ from: 155, duration: 0.22, volume: 0.16, wave: "square" });
      return playTone({ from: 155, duration: 0.38, volume: 0.16, wave: "square", delay: 0.32 });
    case "suitTaken":
      return playCloth();
    case "buckle":
      return playBuckle(event.isLast);
    case "suitOn":
      return playFansStarting();
  }
}

/* Off the hanger, over the head, and one arm after the other. */
function playCloth() {
  playTone({ from: 1900, to: 1700, duration: 0.05, volume: 0.07, wave: "triangle", delay: 0.12 });
  const pulls = [
    { delay: 0.2, duration: 0.35, volume: 0.22 },
    { delay: 0.62, duration: 0.6, volume: 0.38 },
    { delay: 1.45, duration: 0.3, volume: 0.22 },
    { delay: 1.95, duration: 0.32, volume: 0.22 },
  ];
  for (const pull of pulls) playNoise({ from: 900, to: 2300, filter: "bandpass", ...pull });
}

/* Leather through steel, and then the pin. */
function playBuckle(isLast: boolean) {
  const volume = isLast ? 0.56 : 0.36;
  playNoise({ from: 420, to: 950, duration: isLast ? 0.34 : 0.16, volume, filter: "bandpass" });
  const delay = isLast ? 0.36 : 0.17;
  playTone({ from: 2500, to: 2100, duration: 0.045, volume: volume * 0.6, wave: "triangle", delay });
  playNoise({ from: 3400, to: 1800, duration: 0.03, volume: volume * 0.8, filter: "bandpass", delay });
  /* That one was tight. */
  if (isLast) playNoise({ from: 1300, to: 700, duration: 0.26, volume: 0.24, filter: "bandpass", delay: 0.44 });
}

function playFansStarting() {
  playTone({ from: 60, to: 250, duration: 0.9, volume: 0.07, wave: "sawtooth" });
  playNoise({ from: 260, to: 1100, duration: 1.1, volume: 0.09, filter: "bandpass" });
}
