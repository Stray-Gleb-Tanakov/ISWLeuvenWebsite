/* What the opening sounds like: an office, somebody who goes home, a plug, and a long way down. */

import { getAudio, playNoise, playTone } from "./audio";
import {
  BREAKS_AT,
  doorBottom,
  DOOR_COUNT,
  EYES_OPEN_AT,
  LAMPS_GO_OUT_AT,
  LETTERS_AT,
  PLUG_AT,
  type ShaftMoment,
  type Timeline,
} from "./openingTimes";
import { randomBetween } from "./random";
import { adjustWind, createWindNodes, type WindNodes } from "./windSound";

interface Cue {
  at: number;
  play: () => void;
}

/* Whoever comes back to the page doesn't get everything they missed at once. */
const TOO_LATE = 0.4;

/* ---------- the office ---------- */

/* Every hum fades out, so the next one starts long before that. It's there until somebody pulls the plug, and then
   everybody notices that it was there. */
const HUM = { every: 0.5, duration: 1.6 };

function playHum() {
  playTone({ from: 100, duration: HUM.duration, volume: 0.07, wave: "sine" });
  playTone({ from: 150.6, duration: HUM.duration, volume: 0.035, wave: "triangle" });
}

/* She doesn't have a keyboard. It only ticks. */
function playLetter() {
  playTone({ from: 1750, duration: 0.014, volume: 0.07, wave: "square" });
}

/* Somebody talks in another room. Only the melody of it gets through the wall. */
function playMurmur(volume: number) {
  const voice = Math.random() < 0.5 ? 150 : 230;
  const syllables = 3 + Math.floor(Math.random() * 5);
  const pan = randomBetween(-0.8, 0.8);
  for (let index = 0; index < syllables; index++) {
    const from = voice * randomBetween(0.85, 1.25);
    const sound = { duration: randomBetween(0.1, 0.17), delay: index * 0.15, pan };
    playTone({ from, to: from * randomBetween(0.85, 1.1), volume: volume * 0.05, wave: "triangle", ...sound });
    playNoise({ from: randomBetween(400, 900), volume: volume * 0.05, filter: "bandpass", sharpness: 4, ...sound });
  }
}

function playTyping(volume: number) {
  const pan = randomBetween(-0.6, 0.6);
  for (let key = 0; key < 5 + Math.random() * 6; key++) {
    const delay = key * randomBetween(0.07, 0.12);
    playNoise({ from: 2600, to: 1500, duration: 0.025, volume: volume * 0.09, filter: "bandpass", pan, delay });
  }
}

function playPhone() {
  for (const delay of [0, 0.5]) {
    for (const from of [760, 950]) playTone({ from, duration: 0.32, volume: 0.03, wave: "triangle", pan: 0.5, delay });
  }
}

/* One row of lamps after the other, each a bit closer to the end of the hall. */
function playLampsOut(row: number) {
  playNoise({ from: 700, to: 90, duration: 0.22, volume: 0.42 });
  playTone({ from: 130 - row * 9, to: 48, duration: 0.3, volume: 0.32, wave: "sine" });
}

function playPlug() {
  playNoise({ from: 3400, to: 500, duration: 0.07, volume: 0.6, filter: "bandpass" });
  playTone({ from: 210, to: 24, duration: 1, volume: 0.42, wave: "sawtooth" });
  playTone({ from: 1300, to: 60, duration: 0.7, volume: 0.1, wave: "triangle" });
}

function playEye(index: number) {
  const pan = [0.5, 0.6, -0.3, 0.3, 0][index];
  playTone({ from: 520 + index * 34, to: 560 + index * 34, duration: 0.12, volume: 0.13, wave: "square", pan });
  playNoise({ from: 1800, to: 2600, duration: 0.18, volume: 0.05, filter: "bandpass", sharpness: 6, pan });
}

/* ---------- the shaft ---------- */

function playFloorBreaks() {
  playNoise({ from: 1400, to: 60, duration: 0.7, volume: 0.85 });
  playTone({ from: 96, to: 28, duration: 0.9, volume: 0.7, wave: "sine" });
}

/* A sound for every door, for as long as it's in front of the camera. */
const DOOR_SOUNDS: (() => void)[] = [
  () => {
    playTone({ from: 740, to: 700, duration: 0.5, volume: 0.09, wave: "square" });
    playNoise({ from: 1900, to: 900, duration: 0.9, volume: 0.16, filter: "bandpass", sharpness: 3 });
  },
  /* The wind, and somewhere a television. */
  () => {
    playNoise({ from: 420, to: 700, duration: 1.4, volume: 0.42, filter: "bandpass", sharpness: 9 });
    playMurmur(1.4);
  },
  /* It is connecting. */
  () => {
    playTone({ from: 1200, to: 2200, duration: 0.24, volume: 0.09, wave: "square" });
    playTone({ from: 2100, to: 980, duration: 0.5, volume: 0.08, wave: "sawtooth", delay: 0.26 });
    playNoise({ from: 1700, duration: 0.6, volume: 0.13, filter: "bandpass", sharpness: 5, delay: 0.4 });
  },
  /* A spoon in a mug. */
  () => {
    for (const delay of [0.15, 0.42, 0.66]) playTone({ from: 2350, duration: 0.3, volume: 0.1, wave: "sine", delay });
  },
  () => {
    playTone({ from: 70, to: 44, duration: 1.2, volume: 0.35, wave: "sawtooth" });
    playNoise({ from: 500, to: 180, duration: 1.1, volume: 0.4, filter: "bandpass", sharpness: 7 });
  },
  () => playTone({ from: 40, to: 36, duration: 2, volume: 0.4, wave: "sine" }),
];

function playEyesOpen() {
  playTone({ from: 58, to: 41, duration: 1.7, volume: 0.6, wave: "sawtooth" });
  playNoise({ from: 260, to: 120, duration: 1.6, volume: 0.5, filter: "bandpass", sharpness: 4 });
}

function playJump() {
  playTone({ from: 190, to: 60, duration: 0.34, volume: 0.75, wave: "sawtooth" });
  playNoise({ from: 1700, to: 300, duration: 0.34, volume: 0.7, filter: "bandpass" });
}

/* The doors shut right in his face, and something pulls the lift up. */
function playWayUp() {
  playNoise({ from: 900, to: 50, duration: 0.4, volume: 0.9 });
  playTone({ from: 110, to: 34, duration: 0.5, volume: 0.7, wave: "sine" });
  playTone({ from: 62, to: 540, duration: 2, volume: 0.2, wave: "sawtooth" });
  playNoise({ from: 200, to: 2600, duration: 2, volume: 0.32, filter: "bandpass", sharpness: 2 });
}

function playDing() {
  playTone({ from: 90, to: 40, duration: 0.3, volume: 0.6, wave: "sine" });
  playTone({ from: 1175, duration: 1.1, volume: 0.2, wave: "sine", delay: 0.18 });
  playTone({ from: 1568, duration: 0.9, volume: 0.1, wave: "sine", delay: 0.18 });
}

/* ---------- in the right order ---------- */

function officeCues(): Cue[] {
  const cues: Cue[] = [
    { at: 1.1, play: playPhone },
    { at: PLUG_AT, play: playPlug },
  ];
  /* The last one is over when the plug goes. */
  for (let at = 0.05; at < PLUG_AT - HUM.duration / 2; at += HUM.every) cues.push({ at, play: playHum });
  for (const at of LETTERS_AT) {
    if (at < PLUG_AT) cues.push({ at, play: playLetter });
  }
  LAMPS_GO_OUT_AT.forEach((at, row) => cues.push({ at, play: () => playLampsOut(row) }));
  EYES_OPEN_AT.forEach((at, index) => cues.push({ at, play: () => playEye(index) }));
  /* With every row of lamps there are fewer people left. */
  for (let at = 0.2; at < LAMPS_GO_OUT_AT[3]; at += 0.55) {
    const left = 1 - at / LAMPS_GO_OUT_AT[3];
    cues.push({ at, play: () => playMurmur(left) }, { at: at + 0.3, play: () => playTyping(left) });
  }
  return cues;
}

function shaftCues({ eyesOpenAt, jumpsAt, risesAt, doorsAt, isCalm }: Timeline): Cue[] {
  const cues: Cue[] = [
    { at: BREAKS_AT, play: playFloorBreaks },
    { at: eyesOpenAt, play: playEyesOpen },
    { at: risesAt, play: playWayUp },
    { at: doorsAt, play: playDing },
  ];
  if (!isCalm) cues.push({ at: jumpsAt, play: playJump });
  return cues;
}

/* A bit before the camera is level with the floor. */
const HEARD_FROM = 2.6;

export class OpeningSounds {
  private readonly cues: Cue[];
  private nextDoor = 0;
  private wind: WindNodes | null = null;

  constructor(timeline: Timeline) {
    this.cues = [...officeCues(), ...shaftCues(timeline)].sort((first, second) => first.at - second.at);
  }

  /* shaft is null while the camera is in the office. */
  update(time: number, shaft: ShaftMoment | null) {
    while (this.cues.length > 0 && this.cues[0].at <= time) {
      const { at, play } = this.cues.shift()!;
      if (time - at < TOO_LATE) play();
    }
    if (!shaft) return;
    const isAtDoor = this.nextDoor < DOOR_COUNT && shaft.height < doorBottom(this.nextDoor) + HEARD_FROM;
    if (isAtDoor) DOOR_SOUNDS[this.nextDoor++]();
    this.blow(Math.abs(shaft.speed));
  }

  /* The air goes past as fast as the walls. There is always a bit of it. */
  private blow(speed: number) {
    const audio = getAudio();
    if (!audio) return;
    if (!this.wind) {
      this.wind = createWindNodes(audio.context, audio.output);
      this.wind.source.start();
    }
    const strength = Math.min(0.95, 0.32 + speed / 42);
    adjustWind(this.wind, { strength, pan: 0, shelter: 0 }, audio.context.currentTime);
  }

  stop() {
    if (!this.wind) return;
    const { context } = this.wind.source;
    adjustWind(this.wind, null, context.currentTime);
    this.wind.source.stop(context.currentTime + 2);
    this.wind = null;
  }
}
