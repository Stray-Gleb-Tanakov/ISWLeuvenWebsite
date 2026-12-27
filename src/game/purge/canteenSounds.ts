/* The second floor: a motor that never stops, copiers that start by themselves, paper, and servers. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import { SWALLOW } from "./swallowing";
import type { GameEvent, Point } from "./types";

export function playCanteenSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "robotMoves":
      return event.kind === "lunch" ? playDragging(positionOf(event)) : undefined;
    case "lunchOpens":
      return playSpinningUp(positionOf(event));
    case "lunchMisses":
      return playJaws(positionOf(event), 0.6);
    case "lunchGrabs":
      playJaws(positionOf(event), 1);
      return playBlades(positionOf(event), 1.3, 0.3);
    case "lunchBites":
      return playCrunch(positionOf(event), 0.8);
    case "tornLoose":
      return playRip(0.5);
    case "playerEaten":
      return playLastMeal();
    case "lunchEats":
      return playCrunch(positionOf(event), 0.4);
    case "lunchJams":
      return playJam(positionOf(event));
    case "lunchFalls":
      return playFall(positionOf(event));
    case "lunchTwitches":
      return playBlades(positionOf(event), 0.22, 0.16);
    case "lunchRises":
      return playTone({ from: 24, to: 66, duration: 2.5, wave: "sawtooth", ...softer(positionOf(event), 0.3) });
    case "armGoesIn":
      return playNoise({ from: 1500, to: 800, duration: 0.5, volume: 0.24, filter: "bandpass", sharpness: 2 });
    case "bellyEmptied":
      playCrunch(positionOf(event), 0.5);
      return playTone({ from: 520, to: 760, duration: 0.16, volume: 0.14, wave: "triangle", delay: 0.2 });
    case "copierStarts":
      return playPrinting(positionOf(event));
    case "copyPrinted":
      return playNoise({ from: 2600, to: 5200, duration: 0.5, filter: "bandpass", ...softer(positionOf(event), 0.4) });
    case "copierDies":
      return playTone({ from: 190, to: 26, duration: 1.1, wave: "sawtooth", ...softer(positionOf(event), 0.22) });
    case "copyRustles":
      return playRustle(positionOf(event));
    case "copyPinned":
      return playNoise({ from: 1900, to: 160, duration: 0.09, ...softer(positionOf(event), 0.7) });
    case "copyWraps":
      return playWrapping();
    case "wrapTorn":
      return playRip(0.6);
    case "serversHum":
      return playHum(positionOf(event));
  }
}

/* One heavy foot, and the motor that runs all the time. */
function playDragging(position: SoundPosition) {
  playNoise({ from: 210, to: 60, duration: 0.4, ...softer(position, 0.6) });
  playNoise({ from: 900, to: 500, duration: 0.34, filter: "bandpass", delay: 0.06, ...softer(position, 0.16) });
  playTone({ from: 49, to: 52, duration: 0.95, wave: "sawtooth", ...softer(position, 0.14) });
}

function playSpinningUp(position: SoundPosition) {
  playTone({ from: 52, to: 148, duration: 0.85, wave: "sawtooth", ...softer(position, 0.34) });
  playNoise({ from: 700, to: 2700, duration: 0.85, filter: "bandpass", sharpness: 2, ...softer(position, 0.34) });
}

function playJaws(position: SoundPosition, strength: number) {
  playNoise({ from: 1300, to: 90, duration: 0.16, ...softer(position, strength) });
  playTone({ from: 175, to: 58, duration: 0.2, wave: "triangle", ...softer(position, strength * 0.7) });
}

function playBlades(position: SoundPosition, duration: number, strength: number) {
  playTone({ from: 142, to: 118, duration, wave: "sawtooth", ...softer(position, strength) });
  playNoise({ from: 2400, to: 1800, duration, filter: "bandpass", sharpness: 1.6, ...softer(position, strength) });
}

function playCrunch(position: SoundPosition, strength: number) {
  for (const delay of [0, 0.07, 0.17]) {
    const from = 1700 - delay * 3600;
    playNoise({ from, to: 420, duration: 0.09, delay, filter: "bandpass", ...softer(position, strength) });
  }
  playTone({ from: 126, to: 84, duration: 0.3, wave: "sawtooth", ...softer(position, strength * 0.35) });
}

/* It tries three times. */
function playJam(position: SoundPosition) {
  playTone({ from: 2300, to: 1500, duration: 0.12, wave: "triangle", ...softer(position, 0.2) });
  for (let attempt = 0; attempt < 3; attempt++) {
    const delay = 0.12 + attempt * 0.62;
    playTone({ from: 92, to: 41, duration: 0.42, delay, wave: "sawtooth", ...softer(position, 0.34) });
    playNoise({ from: 620, to: 300, duration: 0.3, delay, filter: "bandpass", sharpness: 4, ...softer(position, 0.4) });
  }
}

function playFall(position: SoundPosition) {
  playTone({ from: 120, to: 22, duration: 0.9, wave: "sawtooth", ...softer(position, 0.26) });
  playNoise({ from: 380, to: 40, duration: 0.42, delay: 0.55, ...softer(position, 1) });
  playNoise({ from: 1500, to: 700, duration: 0.3, delay: 0.72, filter: "bandpass", ...softer(position, 0.3) });
}

/* The same times as in swallowing.ts: it lifts them up, breathes on them, speeds up, bites, and then it's paper. */
function playLastMeal() {
  const { liftedAt, goesInAt, jawShutsAt, isInAt, shredsAt, darkAt } = SWALLOW;
  /* Cloth in its hands. */
  playNoise({ from: 700, to: 1500, duration: 0.3, volume: 0.4, filter: "bandpass" });
  playNoise({ from: 320, to: 120, duration: 0.3, delay: liftedAt - 0.2, volume: 0.5 });
  /* Its breath, warm and wet, out of a machine. */
  playNoise({
    from: 420,
    to: 240,
    duration: 0.8,
    delay: liftedAt - 0.1,
    volume: 0.5,
    filter: "bandpass",
    sharpness: 1.4,
  });
  playTone({ from: 46, to: 164, duration: shredsAt, volume: 0.2, wave: "sawtooth" });
  playNoise({
    from: 600,
    to: 3200,
    duration: shredsAt - goesInAt + 0.4,
    delay: goesInAt - 0.4,
    volume: 0.3,
    filter: "bandpass",
    sharpness: 2,
  });
  /* The jaw. */
  playNoise({ from: 1300, to: 80, duration: 0.2, delay: jawShutsAt + 0.2, volume: 0.9 });
  playTone({ from: 150, to: 46, duration: 0.3, delay: jawShutsAt + 0.2, volume: 0.5, wave: "triangle" });
  /* Teeth on teeth, and paper. */
  for (let bite = 0; bite < 9; bite++) {
    const delay = shredsAt + ((darkAt - shredsAt) * bite) / 9;
    playNoise({ from: 1900 + (bite % 3) * 500, to: 380, duration: 0.1, delay, volume: 0.42, filter: "bandpass" });
  }
  playNoise({
    from: 2600,
    to: 4800,
    duration: darkAt - isInAt,
    delay: isInAt,
    volume: 0.34,
    filter: "bandpass",
    sharpness: 1.3,
  });
  /* The motor sounds satisfied. */
  playTone({ from: 132, to: 30, duration: 0.9, delay: darkAt - 0.1, volume: 0.2, wave: "sawtooth" });
}

/* ---------- paper ---------- */

/* Warm up, and then six slow passes of the lamp. */
function playPrinting(position: SoundPosition) {
  playTone({ from: 70, to: 172, duration: 1, wave: "sawtooth", ...softer(position, 0.16) });
  for (let pass = 0; pass < 6; pass++) {
    const delay = 0.9 + pass * 0.82;
    playTone({ from: 330, to: 392, duration: 0.6, delay, wave: "triangle", ...softer(position, 0.13) });
    playNoise({ from: 1400, to: 2300, duration: 0.62, delay, filter: "bandpass", ...softer(position, 0.24) });
    playNoise({ from: 500, to: 160, duration: 0.07, delay: delay + 0.66, ...softer(position, 0.4) });
  }
}

function playRustle(position: SoundPosition) {
  playNoise({ from: 4200, to: 6100, duration: 0.08, filter: "bandpass", ...softer(position, 0.5) });
  playNoise({ from: 5600, to: 3900, duration: 0.11, delay: 0.12, filter: "bandpass", ...softer(position, 0.36) });
}

/* All around the head. */
function playWrapping() {
  for (let fold = 0; fold < 5; fold++) {
    const pan = fold % 2 === 0 ? -0.7 : 0.7;
    const from = 2800 + fold * 420;
    playNoise({ from, to: 1300, duration: 0.14, delay: fold * 0.07, volume: 0.42, filter: "bandpass", pan });
  }
}

function playRip(volume: number) {
  playNoise({ from: 1500, to: 5200, duration: 0.34, volume, filter: "bandpass", sharpness: 1.4 });
  playNoise({ from: 3600, to: 6200, duration: 0.16, volume: volume * 0.6, delay: 0.2, filter: "bandpass" });
}

/* ---------- servers ---------- */

/* Longer than the time until the next one, so there is never a gap. */
function playHum(position: SoundPosition) {
  playTone({ from: 100, to: 100.5, duration: 1.7, wave: "sine", ...softer(position, 0.12) });
  playTone({ from: 150.7, to: 150, duration: 1.7, wave: "sine", ...softer(position, 0.06) });
  playNoise({ from: 760, to: 720, duration: 1.7, filter: "bandpass", sharpness: 1.2, ...softer(position, 0.07) });
}
