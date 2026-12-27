/* A piano in another room. One note at a time, slow, and now and then a wrong pause. */

import { playNoise, playTone } from "@/game/purge/audio";
import type { SceneId } from "@/game/purge/novella";

const ROOT = 220;
/* In semitones above the root note. Null is a rest. */
const MELODY = [0, 7, 3, null, 2, 7, -2, null, 0, 5, 3, null, -4, 3, 2, null, -5, 2, null, null];
/* At home everything is still all right. */
const HOME_MELODY = [0, 7, 4, null, 9, 7, 4, null, 5, 9, 12, null, 7, 4, 2, null];
const HOME_SCENES: SceneId[] = ["01-blocks", "02-kitchen", "15-breakfast"];
const NOTE_PAUSE = 1050;
/* Here there is only the hum of something electric. */
const HUMMING_SCENES: SceneId[] = ["11-plug", "13-white-room", "16-new-year"];
/* Something ticks here. */
const TICKING_SCENE: SceneId = "17-clock";
/* And here there is nothing at all. The glass is thick. */
/* The film has enough noise of its own. */
const SILENT_SCENES: SceneId[] = ["14-glass", "floors"];

export class NovellaMusic {
  scene: SceneId = "01-blocks";
  private timer: number | null = null;
  private note = 0;

  start() {
    this.stop();
    this.timer = window.setInterval(() => this.playNext(), NOTE_PAUSE);
  }

  stop() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  private playNext() {
    this.note++;
    if (SILENT_SCENES.includes(this.scene)) return;
    if (this.scene === TICKING_SCENE) {
      playNoise({ from: this.note % 2 ? 2100 : 1700, duration: 0.012, volume: 0.09, filter: "bandpass" });
      return;
    }
    if (HUMMING_SCENES.includes(this.scene)) {
      playTone({ from: 50, duration: 1.3, volume: 0.05, wave: "sawtooth" });
      return;
    }
    const melody = HOME_SCENES.includes(this.scene) ? HOME_MELODY : MELODY;
    const semitones = melody[this.note % melody.length];
    if (semitones === null) return;
    const from = ROOT * 2 ** (semitones / 12);
    playTone({ from, to: from * 0.998, duration: 3.2, volume: 0.11, wave: "triangle", pan: -0.2 });
    playTone({ from: from * 2, duration: 1.4, volume: 0.025, wave: "sine", pan: -0.2 });
    const isFirstOfBar = this.note % 4 === 0;
    if (isFirstOfBar) playTone({ from: from / 2, duration: 4.4, volume: 0.09, wave: "triangle" });
  }
}

/* Like a typewriter with a cloth over it. */
export function playLetter() {
  playNoise({ from: 1500, to: 900, duration: 0.012, volume: 0.035, filter: "bandpass" });
}

/* A cheerful little tune with an accordion, on a very small speaker. In semitones above the root. */
const RADIO_TUNE = [0, 4, 7, 4, 9, 7, 4, 0, 2, 5, 9, 5, 7, 4, 2, 0];
const RADIO_ROOT = 392;

export function playClockRadio() {
  playNoise({ from: 2400, duration: 0.03, volume: 0.35, filter: "bandpass" });
  playNoise({ from: 1800, to: 2600, duration: 0.5, volume: 0.05, filter: "bandpass", delay: 0.1 });
  RADIO_TUNE.forEach((semitones, index) => {
    const from = RADIO_ROOT * 2 ** (semitones / 12);
    const delay = 0.45 + index * 0.24;
    /* Two reeds that are not quite in tune. */
    playTone({ from, duration: 0.25, volume: 0.05, wave: "sawtooth", delay });
    playTone({ from: from * 1.012, duration: 0.25, volume: 0.04, wave: "sawtooth", delay });
    const isBeat = index % 4 === 0;
    if (isBeat) playTone({ from: from / 4, duration: 0.2, volume: 0.09, wave: "square", delay });
  });
}

/* The bell at the front door, heard from the third floor. */
export function playDoorbell() {
  playTone({ from: 659, duration: 1.1, volume: 0.07, wave: "triangle", pan: 0.4 });
  playTone({ from: 523, duration: 1.6, volume: 0.07, wave: "triangle", pan: 0.4, delay: 0.42 });
}

/* Only the wind is left. */
export function playWind() {
  playNoise({ from: 320, to: 190, duration: 6, volume: 0.1, filter: "bandpass" });
  playNoise({ from: 210, to: 380, duration: 7, volume: 0.09, filter: "bandpass", delay: 4 });
}

/* A small one, a few streets away. */
export function playSpark() {
  playNoise({ from: 300, to: 80, duration: 0.7, volume: 0.13, delay: 0.5 });
  for (let spark = 0; spark < 6; spark++) {
    playNoise({ from: 3400, duration: 0.02, volume: 0.02, filter: "highpass", delay: 0.8 + spark * 0.09 });
  }
}

/* One big one, far away, and then everything is quiet. */
export function playFirework() {
  playNoise({ from: 420, to: 60, duration: 1.5, volume: 0.42 });
  playTone({ from: 70, to: 34, duration: 1.1, volume: 0.4, wave: "sine" });
  for (let spark = 0; spark < 14; spark++) {
    const delay = 0.35 + spark * 0.07 + (spark % 3) * 0.03;
    playNoise({ from: 3800, duration: 0.03, volume: 0.05, filter: "highpass", delay });
  }
}

/* A gasp, and a heart that has to calm down again. */
const HEARTBEATS = [0.1, 0.46, 0.86, 1.32, 1.86, 2.5];

export function playJolt() {
  playNoise({ from: 600, to: 3400, duration: 0.34, volume: 0.5, filter: "bandpass" });
  playTone({ from: 74, to: 30, duration: 0.7, volume: 0.8, wave: "sine" });
  HEARTBEATS.forEach((delay, index) => {
    const volume = 0.55 - index * 0.07;
    playTone({ from: 62, to: 38, duration: 0.13, volume, wave: "sine", delay });
    playTone({ from: 56, to: 34, duration: 0.14, volume: volume * 0.7, wave: "sine", delay: delay + 0.16 });
  });
}
