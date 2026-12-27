/* The helpdesk: a tune that has been playing for seven years, and what happens when it stops. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import type { GameEvent, Point } from "./types";

export function playHelpdeskSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "holdMusic":
      return playBar(event.bar, positionOf(event));
    case "musicStops":
      return playSilence();
    case "musicStarts":
      return playPickUp();
    case "numberCalled":
      return playGong(positionOf(event));
    case "counterRings":
      return playCounterBell();
    case "chanPicksUp":
      return event.isFirst ? playPickUp() : undefined;
    case "yourTurn":
      return playYourTurn();
    case "ticketPulled":
      return playNoise({ from: 2400, to: 900, duration: 0.24, volume: 0.22, filter: "bandpass", attack: 0.02 });
    case "callerListens":
      return playCreak(positionOf(event), 0.5);
    case "callerRises":
      return playRising(positionOf(event));
    case "callerReaches":
      return playBreath(positionOf(event));
    case "cordTight":
      return playCord(positionOf(event));
    case "cordCut":
      return playSnap(positionOf(event));
    case "lineDies":
      return playClickAndFall(positionOf(event), event.wasStanding);
  }
}

/* ---------- the tune ---------- */

const BEAT = 0.3;
/* In half notes above a low A. Four bars that never get to an end. */
const MELODY: (number | null)[][] = [
  [19, null, 16, 19, 21, null, 19, 16],
  [17, null, 14, 17, 19, null, 14, null],
  [16, null, 12, 16, 17, 16, 14, 12],
  [14, null, 11, 14, 16, null, null, null],
];
const BASS = [0, 5, 9, 7];

const pitchOf = (halfNotes: number): number => 220 * 2 ** (halfNotes / 12);

/* Out of a very small loudspeaker, so there is nothing low in it. */
function playBar(bar: number, position: SoundPosition) {
  const line = MELODY[bar % MELODY.length];
  line.forEach((note, beat) => {
    if (note === null) return;
    const delay = beat * BEAT + (beat % 2) * 0.05;
    const from = pitchOf(note);
    playTone({ from, duration: 0.2, delay, wave: "triangle", ...softer(position, 0.05) });
    playTone({ from: from * 2.01, duration: 0.09, delay, wave: "square", ...softer(position, 0.009) });
  });
  const root = pitchOf(BASS[bar % BASS.length]);
  for (const beat of [0, 3, 4, 7]) {
    playTone({ from: root, duration: 0.13, delay: beat * BEAT, wave: "square", ...softer(position, 0.011) });
  }
  playNoise({ from: 1800, to: 1700, duration: 2.3, attack: 0.3, filter: "bandpass", ...softer(position, 0.012) });
}

/* A bell to hit with a flat hand, like in a hotel. It has waited a long time for this. */
function playCounterBell() {
  playNoise({ from: 3000, to: 1200, duration: 0.03, volume: 0.3 });
  playTone({ from: 2093, duration: 2.6, volume: 0.2, wave: "sine" });
  playTone({ from: 4405, duration: 1.3, volume: 0.06, wave: "sine" });
}

/* The same gong, out of every loudspeaker on the floor, and then eleven people who put their hands on their knees. */
function playYourTurn() {
  playGong({ volume: 1, pan: 0 });
  playNoise({ from: 300, to: 90, duration: 1.1, delay: 1.6, volume: 0.3, attack: 0.25 });
  playTone({ from: 82, to: 61, duration: 1.6, delay: 1.7, volume: 0.1, wave: "sawtooth", attack: 0.5 });
}

/* Every receiver at once. Then nothing at all, and that's worse. */
function playSilence() {
  playNoise({ from: 2600, to: 500, duration: 0.05, volume: 0.42, filter: "bandpass" });
  playTone({ from: 425, to: 418, duration: 0.55, delay: 0.09, volume: 0.09, wave: "triangle" });
  playNoise({ from: 120, to: 50, duration: 1.8, delay: 0.5, volume: 0.2, attack: 0.7 });
}

function playPickUp() {
  playNoise({ from: 900, to: 2100, duration: 0.06, volume: 0.2, filter: "bandpass" });
}

/* Ding, dong. */
function playGong(position: SoundPosition) {
  playTone({ from: 659, to: 655, duration: 1.1, wave: "sine", ...softer(position, 0.24) });
  playTone({ from: 523, to: 520, duration: 1.5, delay: 0.42, wave: "sine", ...softer(position, 0.24) });
}

/* ---------- the people ---------- */

function playCreak(position: SoundPosition, share: number) {
  const plastic = { filter: "bandpass", sharpness: 5, attack: 0.05 } as const;
  playNoise({ from: 420, to: 700, duration: 0.28, ...plastic, ...softer(position, share) });
  playNoise({ from: 640, to: 380, duration: 0.2, delay: 0.24, ...plastic, ...softer(position, share * 0.7) });
}

function playRising(position: SoundPosition) {
  playCreak(position, 0.9);
  for (let joint = 0; joint < 5; joint++) {
    const delay = 0.25 + joint * 0.17 + Math.random() * 0.08;
    playNoise({ from: 1500, to: 500, duration: 0.02, delay, filter: "bandpass", ...softer(position, 0.7) });
  }
  playNoise({
    from: 260,
    to: 480,
    duration: 0.8,
    delay: 0.3,
    attack: 0.4,
    filter: "bandpass",
    ...softer(position, 0.4),
  });
}

/* Through a mouth that hangs to the side. */
function playBreath(position: SoundPosition) {
  const throat = { filter: "bandpass", sharpness: 2.4, attack: 0.2 } as const;
  playNoise({ from: 420, to: 1100, duration: 0.5, ...throat, ...softer(position, 0.85) });
  playNoise({ from: 210, to: 330, duration: 0.5, ...throat, ...softer(position, 0.7) });
}

function playCord(position: SoundPosition) {
  playTone({ from: 180, to: 245, duration: 0.24, wave: "sawtooth", attack: 0.06, ...softer(position, 0.06) });
  playNoise({ from: 700, to: 1200, duration: 0.22, filter: "bandpass", sharpness: 4, ...softer(position, 0.4) });
}

function playSnap(position: SoundPosition) {
  playNoise({ from: 3600, to: 700, duration: 0.05, filter: "bandpass", ...softer(position, 0.9) });
  playTone({ from: 520, to: 110, duration: 0.3, wave: "sawtooth", ...softer(position, 0.12) });
}

function playClickAndFall(position: SoundPosition, wasStanding: boolean) {
  playNoise({ from: 1700, to: 700, duration: 0.03, filter: "bandpass", ...softer(position, 0.8) });
  playTone({ from: 425, duration: 0.9, delay: 0.1, wave: "triangle", ...softer(position, 0.06) });
  const delay = wasStanding ? 0.55 : 0.4;
  playNoise({ from: 190, to: 50, duration: 0.22, delay, ...softer(position, wasStanding ? 0.95 : 0.5) });
}
