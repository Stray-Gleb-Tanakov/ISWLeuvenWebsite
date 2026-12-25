/* The music in the lift. Nobody has ever listened to it on purpose. */

import { playNoise, playTone } from "./audio";

/* In semitones above the root note. One chord per bar. */
const CHORDS = [
  [0, 4, 7, 11],
  [-3, 0, 4, 7],
  [2, 5, 9, 12],
  [-5, -1, 2, 5],
];
/* One note per tick, for four bars. Null is a rest. */
const MELODY = [
  [16, null, null, 14, null, null, 12, null, 11, null, null, 12, null, null, null, null],
  [12, null, null, 11, null, null, 9, null, 7, null, null, 9, null, null, 12, null],
  [14, null, null, 12, null, null, 9, null, 17, null, null, 16, null, null, null, null],
  [14, null, 12, null, 11, null, null, 7, null, null, 11, null, null, null, null, null],
];
const BASS_TICKS = [0, 6, 8, 14];
const CHORD_TICKS = [3, 6, 11, 14];
const ROOT = 196;
/* After the fall the tape runs a bit too slow. */
const OUT_OF_TUNE = 0.955;

const pitchOf = (note: number) => ROOT * 2 ** (note / 12);

export function playMuzakTick(tick: number, delay: number, isBroken: boolean) {
  const tickInBar = tick % 16;
  const bar = Math.floor(tick / 16) % CHORDS.length;
  const tuning = isBroken ? OUT_OF_TUNE : 1;
  const chord = CHORDS[bar];
  const play = (note: number, duration: number, volume: number, pan = 0) => {
    const from = pitchOf(note) * tuning;
    playTone({ from, to: from * (isBroken ? 0.98 : 1), duration, volume, wave: "triangle", delay, pan });
  };

  const melodyNote = MELODY[bar][tickInBar];
  if (melodyNote !== null) play(melodyNote, 0.5, 0.075, 0.25);
  if (CHORD_TICKS.includes(tickInBar)) {
    for (const note of chord) play(note, 0.22, 0.026, -0.3);
  }
  if (BASS_TICKS.includes(tickInBar)) play(chord[tickInBar % 8 === 0 ? 0 : 2] - 24, 0.34, 0.13);
  const isShaker = tickInBar % 2 === 0;
  if (isShaker) playNoise({ from: 6500, duration: 0.03, volume: 0.02, filter: "highpass", delay });
}
