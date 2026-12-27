/* Background music. A low hum while nothing is going on, a bass line and drums during a fight, and a
   heartbeat when the player is badly hurt or the Night Shift is close. */

import { playBusTick } from "./busSounds";
import { playHerRoomTick } from "./herRoomSounds";
import { getAudio, playNoise, playTone } from "./audio";
import { distanceBetween } from "./geometry";
import { playMuzakTick } from "./muzak";
import type { Game } from "./types";

const TICK_SECONDS = 60 / 112 / 4;
const TICKS_PER_BAR = 16;
/* Notes are planned this far ahead, so that a slow frame can't delay them. */
const PLAN_AHEAD = 0.18;
const PLAN_INTERVAL = 60;

/* The lowest note of each floor, in hertz. */
const ROOT_NOTES = [41.2, 43.65, 36.7, 38.9, 34.6, 32.7];
/* One bar of bass, in semitones above the root note. Null is a rest. */
const BASS_LINE = [0, null, 0, null, 3, null, 0, 1, 0, null, 0, null, 6, 5, 3, 1];

const FIGHT_RANGE = 13;

export class Music {
  private timer: number | null = null;
  private tick = 0;
  private nextTickAt = 0;

  start(game: Game) {
    this.stop();
    this.nextTickAt = 0;
    this.timer = window.setInterval(() => this.plan(game), PLAN_INTERVAL);
  }

  stop() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  private plan(game: Game) {
    const audio = getAudio();
    if (!audio) return;
    const now = audio.context.currentTime;
    if (this.nextTickAt < now) this.nextTickAt = now + 0.05;
    while (this.nextTickAt < now + PLAN_AHEAD) {
      playTick(game, this.tick, this.nextTickAt - now);
      this.tick++;
      this.nextTickAt += TICK_SECONDS;
    }
  }
}

function playTick(game: Game, tick: number, delay: number) {
  if (game.special === "quiet") return;
  if (game.herRoom) {
    playHerRoomTick(game, tick, delay);
    return;
  }
  if (game.busRide) {
    playBusTick(game, tick, delay);
    return;
  }
  const tickInBar = tick % TICKS_PER_BAR;
  /* When the lift is stuck, there is only the lift. */
  if (game.stuckLift) {
    const { phase } = game.stuckLift;
    if (phase === "riding" || phase === "arrived") playMuzakTick(tick, delay, phase === "arrived");
    if (tickInBar % 8 === 0 && game.player.health < 30) playHeartbeat(delay);
    return;
  }
  /* With OFF there is only a heart, and the clicks. */
  if (game.special === "duel") {
    if (tickInBar % 8 === 0 && !game.liftPowered) playHeartbeat(delay);
    return;
  }
  /* Outside there is the wind, and now and then a note. */
  if (game.special === "snow" || game.special === "panelki") {
    if (tickInBar % 8 === 0 && isInDanger(game)) playHeartbeat(delay);
    if (tick % LONELY_PAUSE === 0) playLonelyNotes(tick / LONELY_PAUSE, delay);
    return;
  }
  if (game.special === "morning") {
    if (tick % MORNING_PAUSE === 0) playMorningChord(tick / MORNING_PAUSE, delay);
    return;
  }
  if (game.wayUp && tick % LONELY_PAUSE === 0) playLonelyNotes(tick / LONELY_PAUSE, delay);
  const root = ROOT_NOTES[game.floor];
  const intensity = fightIntensity(game);

  if (tick % (TICKS_PER_BAR * 2) === 0) playHum(root, delay);
  if (tickInBar % 8 === 0 && isInDanger(game)) playHeartbeat(delay);
  if (intensity === 0) return;

  const note = BASS_LINE[tickInBar];
  if (note !== null) {
    const pitch = root * 2 ** (note / 12);
    const volume = 0.1 + intensity * 0.07;
    playTone({ from: pitch, duration: TICK_SECONDS * 0.9, volume, wave: "sawtooth", delay });
  }
  if (tickInBar % 8 === 0) {
    playTone({ from: 120, to: 38, duration: 0.13, volume: 0.3, wave: "sine", delay });
  }
  if (tickInBar % 8 === 4 && intensity > 0.3) {
    playNoise({ from: 1900, to: 900, duration: 0.1, volume: 0.15, filter: "bandpass", delay });
  }
  if (tickInBar % 2 === 0 && intensity > 0.5) {
    playNoise({ from: 8000, duration: 0.025, volume: 0.05, filter: "highpass", delay });
  }
}

/* Slow and warm. In semitones above the root note. */
const MORNING_PAUSE = TICKS_PER_BAR * 3;
const MORNING_CHORDS = [
  [0, 7, 16, 19],
  [-3, 4, 12, 16],
  [5, 12, 16, 21],
  [-5, 2, 11, 19],
];

function playMorningChord(turn: number, delay: number) {
  MORNING_CHORDS[turn % MORNING_CHORDS.length].forEach((note, index) => {
    playTone({
      from: 174.6 * 2 ** (note / 12),
      duration: 7,
      volume: 0.07,
      wave: "triangle",
      delay: delay + index * 0.45,
      pan: index * 0.35 - 0.5,
    });
  });
}

/* Two notes at a time, far apart. In semitones above the lowest one. */
const LONELY_PAUSE = TICKS_PER_BAR * 5;
const LONELY_NOTES = [
  [0, 7],
  [3, 10],
  [-2, 5],
  [0, 3],
  [-5, 7],
  [2, 10],
];

function playLonelyNotes(turn: number, delay: number) {
  LONELY_NOTES[turn % LONELY_NOTES.length].forEach((note, index) => {
    const from = 220 * 2 ** (note / 12);
    const tone = { from, to: from * 0.997, wave: "triangle", pan: index * 0.6 - 0.3 } as const;
    playTone({ ...tone, duration: 5.5, volume: 0.075, delay: delay + index * 0.8 });
    /* The echo off the hills. */
    playTone({ ...tone, duration: 4, volume: 0.02, delay: delay + index * 0.8 + 0.7 });
  });
}

function playHum(root: number, delay: number) {
  const duration = TICK_SECONDS * TICKS_PER_BAR * 2;
  playTone({ from: root * 1.5, duration, volume: 0.12, wave: "sine", delay });
  playTone({ from: root * 1.51, duration, volume: 0.1, wave: "sine", delay, pan: 0.4 });
  playNoise({ from: 160, to: 110, duration, volume: 0.05, delay });
}

function playHeartbeat(delay: number) {
  for (const beat of [0, 0.2]) {
    const beatDelay = delay + beat;
    playTone({ from: 62, to: 36, duration: 0.14, volume: 0.5, wave: "sine", delay: beatDelay });
  }
}

/* 0 when nobody is hunting the player, up to 1 for a crowd. */
function fightIntensity(game: Game): number {
  const hunters = game.robots.filter((robot) => {
    const isFighting = robot.awareness === "hunting" && robot.action !== "down";
    const isClose = distanceBetween(robot, game.player) < FIGHT_RANGE;
    return isFighting && isClose && robot.kind !== "night";
  });
  if (game.heap && !game.heap.isTiny && game.heap.phase !== "gone") return 1;
  if (hunters.some((robot) => robot.kind === "nexus")) return 1;
  return Math.min(1, hunters.length * 0.25);
}

function isInDanger(game: Game): boolean {
  if (game.player.health < 30 || (game.snow?.cold ?? 0) > 85) return true;
  return game.robots.some((robot) => {
    return robot.kind === "night" && distanceBetween(robot, game.player) < FIGHT_RANGE;
  });
}
