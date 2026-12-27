/* The sounds in the apartment blocks: knocking, voices behind a door, cups, locks, and a television that is
   on too loud. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import type { BasementThing, GameEvent, Point } from "./types";

export function playHouseSound(event: GameEvent, placeOf: (point: Point) => SoundPosition) {
  switch (event.type) {
    case "knocks":
      return playKnocking(placeOf(event));
    case "doorAnswers":
      return playVoice(event.line, placeOf(event));
    case "keyUnderDoor":
      return playSlidingKey(placeOf(event));
    case "cupsPutDown":
      return playCups(placeOf(event));
    case "flatOpens":
      return playDoor(event.isDark, placeOf(event));
    case "flatLightGoesOff":
      return playSwitch(placeOf(event));
    case "visitorsCome":
      return playFrontDoor(0.75);
    case "frontDoorOpens":
      return playFrontDoor(0.3);
    /* It falls shut behind them. */
    case "houseEntered":
    case "houseLeft":
      return playFrontDoor(0.5);
    case "televisionTalks":
      return playTelevision(placeOf(event));
    case "keyFound":
      return playKeys();
    case "intercomOpens":
      return playTone({ from: 1200, duration: 0.04, volume: 0.12, wave: "square" });
    case "intercomRings":
      return playBuzzer(placeOf(event));
    case "intercomAnswers":
      playNoise({ from: 2400, duration: 0.9, filter: "bandpass", ...softer(placeOf(event), 0.08) });
      return playVoice(event.line, placeOf(event));
    case "basementLocked":
      playTone({ from: 140, to: 120, duration: 0.07, volume: 0.35, wave: "square" });
      return playNoise({ from: 500, to: 200, duration: 0.12, volume: 0.4, delay: 0.05 });
    case "basementSound":
      return playThing(event.id, placeOf(event));
    case "basementThingUsed":
      return event.id === "piano" ? playPiano(placeOf(event)) : playThing(event.id, placeOf(event));
  }
}

/* Three times, on padding with wood under it. */
function playKnocking(position: SoundPosition) {
  for (const delay of [0, 0.19, 0.4]) {
    playTone({ from: 150, to: 82, duration: 0.09, wave: "triangle", delay, ...softer(position, 0.5) });
    playNoise({ from: 620, to: 190, duration: 0.05, delay, ...softer(position, 0.4) });
  }
}

const LONGEST_VOICE = 26;

/* Only the melody of the voice comes through the door. The same line always sounds the same. */
function playVoice(line: string, position: SoundPosition) {
  const words = line.slice(line.indexOf("]") + 1).trim();
  const isShouting = words === words.toUpperCase();
  const pitch = 110 + (words.length * 37) % 110;
  const syllables = Math.min(LONGEST_VOICE, Math.ceil(words.length / 3.2));
  for (let syllable = 0; syllable < syllables; syllable++) {
    const letter = words.charCodeAt((syllable * 3) % words.length);
    /* A pause between two sentences. */
    const isPause = ".,?!".includes(words[Math.min(words.length - 1, syllable * 3)]);
    if (isPause) continue;
    const from = pitch * (1 + ((letter % 7) - 3) * 0.045);
    playTone({
      from,
      to: from * 0.94,
      duration: 0.1,
      wave: "triangle",
      delay: 0.05 + syllable * 0.115,
      ...softer(position, isShouting ? 0.34 : 0.2),
    });
  }
}

/* One, and then the other. */
/* Over linoleum, and then over concrete. */
function playSlidingKey(position: SoundPosition) {
  playNoise({ from: 1800, to: 3200, duration: 0.42, filter: "bandpass", sharpness: 3, ...softer(position, 0.5) });
  for (const delay of [0.4, 0.5, 0.57]) {
    playTone({ from: 2900, to: 2500, duration: 0.05, delay, wave: "triangle", ...softer(position, 0.16) });
  }
}

function playCups(position: SoundPosition) {
  for (const [index, delay] of [0.2, 1.1].entries()) {
    const from = index === 0 ? 2350 : 2620;
    playTone({ from, to: from * 0.99, duration: 0.22, wave: "sine", delay, ...softer(position, 0.2) });
    playNoise({
      from: 3600,
      to: 1500,
      duration: 0.03,
      filter: "bandpass",
      sharpness: 2,
      delay,
      ...softer(position, 0.3),
    });
  }
}

/* A chain, two locks, and hinges. In a dark flat only the hinges. */
function playDoor(isDark: boolean, position: SoundPosition) {
  if (!isDark) {
    for (const delay of [0, 0.13]) {
      playNoise({
        from: 2600,
        to: 900,
        duration: 0.05,
        filter: "bandpass",
        delay,
        ...softer(position, 0.45),
      });
    }
  }
  const slower = isDark ? 1.7 : 1;
  playTone({
    from: 210,
    to: 340,
    duration: 0.55 * slower,
    wave: "sawtooth",
    delay: 0.2,
    ...softer(position, 0.07),
  });
  playNoise({ from: 300, to: 110, duration: 0.6 * slower, delay: 0.2, ...softer(position, 0.25) });
}

function playSwitch(position: SoundPosition) {
  playNoise({ from: 3400, to: 1800, duration: 0.025, filter: "bandpass", ...softer(position, 0.4) });
}

/* Heavy, with a spring. It echoes up the stairs. */
function playFrontDoor(volume: number) {
  playTone({ from: 170, to: 250, duration: 0.5, wave: "sawtooth", volume: volume * 0.1 });
  for (let echo = 0; echo < 3; echo++) {
    const share = volume / (1 + echo * 1.6);
    const delay = 0.45 + echo * 0.21;
    playNoise({ from: 260, to: 48, duration: 0.32, volume: share, delay });
    playTone({ from: 74, to: 40, duration: 0.25, wave: "sine", volume: share * 0.7, delay });
  }
}

/* Somebody is talking in there, and now and then there is music. */
function playTelevision(position: SoundPosition) {
  const isMusic = Math.random() < 0.2;
  if (isMusic) {
    playTone({ from: 392, to: 440, duration: 0.45, wave: "triangle", ...softer(position, 0.12) });
    return;
  }
  for (let syllable = 0; syllable < 3; syllable++) {
    playNoise({
      from: 280 + Math.random() * 380,
      to: 240,
      duration: 0.12,
      filter: "bandpass",
      sharpness: 4,
      delay: syllable * 0.16,
      ...softer(position, 0.5),
    });
  }
}

function playKeys() {
  for (let ring = 0; ring < 5; ring++) {
    const from = 3100 + (ring % 3) * 420;
    playTone({ from, to: from * 0.98, duration: 0.16, volume: 0.1, wave: "sine", delay: ring * 0.07 });
  }
}

/* Three times, somewhere far up in the house. */
function playBuzzer(position: SoundPosition) {
  for (const delay of [0, 0.5, 1]) {
    playTone({ from: 196, duration: 0.28, wave: "square", delay, ...softer(position, 0.12) });
    playTone({ from: 233, duration: 0.28, wave: "square", delay, ...softer(position, 0.08) });
  }
}

/* ---------- in the basement ---------- */

/* The noise it always makes. */
function playThing(id: BasementThing, position: SoundPosition) {
  switch (id) {
    case "laundry":
      playNoise({ from: 210, to: 120, duration: 1.5, ...softer(position, 0.22) });
      return playTone({ from: 62, to: 66, duration: 1.5, wave: "triangle", ...softer(position, 0.2) });
    case "train":
      playNoise({ from: 2600, duration: 0.02, filter: "highpass", ...softer(position, 0.2) });
      playNoise({ from: 2100, duration: 0.02, filter: "highpass", delay: 0.09, ...softer(position, 0.14) });
      return;
    case "cinema":
      return playNoise({ from: 1500, duration: 0.03, filter: "bandpass", ...softer(position, 0.16) });
    case "cats":
      /* Eleven cats, all a bit out of tune. */
      for (const pitch of [26, 29, 33]) {
        playTone({ from: pitch, to: pitch + 2, duration: 1.9, wave: "sawtooth", ...softer(position, 0.12) });
      }
  }
}

/* The beginning of something slow. The player doesn't know how it goes on. */
const MELODY = [440, 523, 494, 392, 440, 330];

function playPiano(position: SoundPosition) {
  MELODY.forEach((from, index) => {
    const delay = index * 0.46;
    playTone({ from, duration: 1.3, wave: "triangle", delay, ...softer(position, 0.3) });
    playTone({ from: from * 2.004, duration: 0.7, wave: "sine", delay, ...softer(position, 0.1) });
  });
}
