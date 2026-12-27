/* ISW-Chan's room: one small fan, a music box, and then nothing. All of it runs on the same plug. */

import { playNoise, playTone } from "./audio";
import { MELODY, ROOT } from "./herMelody";
import { isHerAgain } from "./herRoom";
import { secondsOnBeanbag } from "./herRoomRest";
import { HER_ROOM } from "./specialConfig";
import type { Game, GameEvent } from "./types";

/* ---------- what goes on all the time ---------- */

const FAN_TICKS = 16;
const FAN_SECONDS = 4.6;
const TICKS_PER_NOTE = 4;

/* Called for every tick of the music. Without power there is no tick to hear. */
export function playHerRoomTick(game: Game, tick: number, delay: number) {
  const room = game.herRoom!;
  if (room.plug === "out") return;
  const isHer = room.plug === "in" || isHerAgain(game);
  if (tick % FAN_TICKS === 0) playFan(delay, isHer ? 1 : 0.6);
  /* Whoever pulls has stopped listening to it. */
  const plays = isHer && room.heldFor === 0 && tick % TICKS_PER_NOTE === 0;
  const note = plays ? MELODY[(tick / TICKS_PER_NOTE) % MELODY.length] : null;
  if (note !== null) playMusicBox(note, delay, secondsOnBeanbag(game) > HER_ROOM.getsLouderAt ? 1.7 : 1);
}

function playFan(delay: number, share: number) {
  playNoise({ from: 420, duration: FAN_SECONDS, attack: 1.2, volume: 0.05 * share, filter: "bandpass", delay });
  playTone({ from: 118, duration: FAN_SECONDS, attack: 1.2, volume: 0.018 * share, wave: "triangle", delay });
}

/* A comb of steel teeth: the note, and a thin one far above it. */
function playMusicBox(note: number, delay: number, share = 1) {
  const from = ROOT * 2 ** (note / 12);
  playTone({ from, duration: 1.7, volume: 0.05 * share, wave: "sine", delay, pan: -0.15 });
  playTone({ from: from * 4.02, duration: 0.35, volume: 0.012 * share, wave: "sine", delay, pan: -0.15 });
}

/* ---------- what happens ---------- */

export function playHerRoomSound(event: GameEvent) {
  switch (event.type) {
    case "catPurrs":
      return playPurr();
    case "plugWiggles":
      /* Metal in metal, and a spark that isn't quite there. */
      playNoise({ from: 900, to: 420, duration: 0.11, volume: 0.6, filter: "bandpass" });
      playNoise({ from: 2700, to: 1400, duration: 0.07, volume: 0.5, filter: "bandpass", delay: 0.05 });
      return playNoise({ from: 5200, duration: 0.05, volume: 0.22, filter: "highpass", delay: 0.13 });
    case "plugOut":
      return playPowerDown();
    case "plugIn":
      return playPowerUp();
    case "helperSpeaks":
      playTone({ from: 880, duration: 0.09, volume: 0.13, wave: "square" });
      return playTone({ from: 1175, duration: 0.14, volume: 0.13, wave: "square", delay: 0.1 });
    case "counterJumps":
      return playCounting();
  }
}

/* In and out, twice. A very low tone that's nearly only the single beats. */
function playPurr() {
  for (let breath = 0; breath < 4; breath++) {
    const delay = breath * 0.72;
    const pitch = breath % 2 === 0 ? 25 : 22;
    playTone({ from: pitch, duration: 0.68, attack: 0.12, volume: 0.16, wave: "sawtooth", delay });
    playNoise({ from: 170, duration: 0.68, attack: 0.15, volume: 0.1, delay });
  }
}

/* The fan runs out, and everything behind the walls after it. */
function playPowerDown() {
  playNoise({ from: 1800, to: 300, duration: 0.07, volume: 0.4 });
  playTone({ from: 118, to: 18, duration: 1.9, volume: 0.13, wave: "triangle" });
  playNoise({ from: 420, to: 60, duration: 1.7, volume: 0.13, filter: "bandpass" });
  for (const [index, delay] of [0.35, 0.8, 1.35].entries()) {
    playNoise({ from: 260 - index * 60, to: 50, duration: 0.22, volume: 0.32 - index * 0.08, delay });
  }
}

function playPowerUp() {
  playNoise({ from: 2200, to: 700, duration: 0.05, volume: 0.3 });
  playNoise({ from: 90, to: 420, duration: 2.6, attack: 0.6, volume: 0.1, filter: "bandpass", delay: 0.25 });
  playTone({ from: 30, to: 118, duration: 2.4, attack: 0.6, volume: 0.06, wave: "triangle", delay: 0.25 });
  /* It says hello to itself. */
  playTone({ from: 988, duration: 0.13, volume: 0.08, wave: "square", delay: 2.3 });
}

/* Very fast, like somebody who has a lot to catch up on, and then the first three notes of the music box. */
function playCounting() {
  for (let step = 0; step < 14; step++) {
    playNoise({ from: 1500 + step * 90, duration: 0.018, volume: 0.09, filter: "bandpass", delay: step * 0.045 });
  }
  [12, 16, 19].forEach((note, index) => playMusicBox(note, 0.85 + index * 0.42));
}
