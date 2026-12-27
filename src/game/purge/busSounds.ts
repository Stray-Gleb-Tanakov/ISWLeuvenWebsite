/* Line 2: four heavy feet far below, doors with compressed air, a loudspeaker from the seventies, and the
   heating. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import { MELODY, ROOT } from "./herMelody";
import type { Game, GameEvent, Point } from "./types";

export function playBusSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "busWalks":
      return playFoot(event.isLeft ? -0.4 : 0.4);
    case "busKneels":
      return playKneeling(event.isGettingUp, positionOf(event));
    case "busDoors":
      return playDoors(event.isShutting);
    case "busChimes":
      playTone({ from: 784, duration: 0.9, volume: 0.1, wave: "triangle" });
      return playTone({ from: 622, duration: 1.4, volume: 0.1, wave: "triangle", delay: 0.34 });
    case "busAsks":
      /* Somebody has pressed the button on a microphone. */
      playNoise({ from: 1900, duration: 0.03, volume: 0.2, filter: "bandpass" });
      return playNoise({ from: 2600, duration: 0.7, attack: 0.08, volume: 0.035, filter: "bandpass", delay: 0.05 });
    case "busClockSet":
      /* The sign clicks to the next minute. Only once. */
      return event.dueAt === null ? undefined : playClick();
    case "busComes":
      return playTone({ from: 116, to: 110, duration: 2.6, attack: 0.5, volume: 0.12, wave: "sawtooth" });
  }
}

/* A small metal flap falls over. */
function playClick() {
  playNoise({ from: 1500, to: 700, duration: 0.07, volume: 0.9, filter: "bandpass" });
  playTone({ from: 620, to: 540, duration: 0.09, volume: 0.09, wave: "triangle", delay: 0.03 });
}

/* From the inside: a thud through the floor, and everything that's loose. */
function playFoot(pan: number) {
  playTone({ from: 58, to: 30, duration: 0.5, volume: 0.3, wave: "sine", pan });
  playNoise({ from: 190, to: 70, duration: 0.32, volume: 0.24, pan });
  playNoise({ from: 2300, to: 1700, duration: 0.09, volume: 0.05, filter: "bandpass", delay: 0.12, pan: -pan });
  playTone({ from: 212, to: 188, duration: 0.5, attack: 0.15, volume: 0.022, wave: "sawtooth", delay: 0.2, pan });
}

/* Joints that haven't been oiled since 2019. */
function playKneeling(isGettingUp: boolean, position: SoundPosition) {
  const [low, high] = [62, 118];
  const slide = isGettingUp ? { from: low, to: high } : { from: high, to: low };
  playTone({ ...slide, duration: 4, attack: 0.5, wave: "sawtooth", ...softer(position, 0.1) });
  const scraping = { from: slide.from * 4, to: slide.to * 4, duration: 3.8, attack: 0.4 };
  playNoise({ ...scraping, filter: "bandpass", ...softer(position, 0.22) });
  for (const delay of [0.6, 1.5, 2.7, 3.6]) {
    playNoise({ from: 320, to: 90, duration: 0.24, delay, ...softer(position, 0.32) });
  }
}

function playDoors(isShutting: boolean) {
  playNoise({ from: 3600, to: 1500, duration: 0.55, volume: 0.34, filter: "bandpass" });
  playNoise({ from: 300, to: 110, duration: 0.18, volume: 0.6, delay: isShutting ? 0.62 : 0.5 });
  if (isShutting) playNoise({ from: 260, to: 100, duration: 0.14, volume: 0.3, delay: 0.76 });
}

/* ---------- what goes on all the time ---------- */

const HEATING_TICKS = 16;
const HEATING_SECONDS = 4.6;
const TICKS_PER_NOTE = 10;

/* Called for every tick of the music. The tune only starts when nobody else is left to hear it. */
export function playBusTick({ busRide }: Game, tick: number, delay: number) {
  const ride = busRide!;
  if (tick % HEATING_TICKS === 0) {
    playNoise({ from: 260, duration: HEATING_SECONDS, attack: 1.3, volume: 0.085, delay });
    playTone({ from: 73, duration: HEATING_SECONDS, attack: 1.3, volume: 0.03, wave: "triangle", delay });
  }
  if (ride.phase !== "walking" || ride.time < 30 || tick % TICKS_PER_NOTE !== 0) return;
  const note = MELODY[(tick / TICKS_PER_NOTE) % MELODY.length];
  if (note === null) return;
  /* An octave lower, and a bit out of tune, like a tape that has been played too often. */
  const from = (ROOT / 2) * 2 ** (note / 12);
  playTone({ from, to: from * 0.994, duration: 3.4, attack: 0.05, volume: 0.045, wave: "triangle", delay, pan: 0.2 });
  playTone({ from: from * 2.01, duration: 1.6, volume: 0.012, wave: "sine", delay: delay + 0.02, pan: 0.2 });
}
