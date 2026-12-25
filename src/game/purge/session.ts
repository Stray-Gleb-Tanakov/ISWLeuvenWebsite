/* One run of the game: moves it on in fixed steps, and collects what the screen has to show. */

import { TERMINAL } from "./config";
import { Effects } from "./effects";
import { updateGame } from "./game";
import { playEventSounds } from "./sounds";
import type { Game, GameEvent, HitMethod, Input, LastEnding } from "./types";
import { Voice } from "./voice";

const STEP_SECONDS = 1 / 60;
const MAX_STEPS_PER_FRAME = 6;
/* A hard hit stops the picture for a moment, which makes it feel heavier. */
const IMPACT_PAUSE = 0.045;
const HEAVY_HITS: HitMethod[] = ["blade", "backstab", "lunge", "shred"];

export interface SessionUpdate {
  events: GameEvent[];
  /* The last thing ISW-Chan said during this update. */
  line: string | null;
}

export class Session {
  readonly effects: Effects;
  readonly voice = new Voice();
  /* Development only: plays instead of the user. */
  autoPlay: ((game: Game, seconds: number) => Input) | null = null;
  /* Somebody has just said something, and wants to finish. The next line has to wait for this many seconds. */
  waitsBeforeTalking = 0;
  private waitingLine: string | null = null;
  private unusedTime = 0;
  private pauseLeft = 0;

  constructor(
    readonly game: Game,
    reducedMotion: boolean,
    readonly lastEnding: LastEnding | null = null,
  ) {
    this.effects = new Effects(reducedMotion);
  }

  update(seconds: number, readInput: (stepSeconds: number) => Input): SessionUpdate {
    const update: SessionUpdate = { events: [], line: null };
    this.effects.update(this.game, seconds);
    if (this.pauseLeft > 0) {
      this.pauseLeft -= seconds;
      return update;
    }

    const speed = this.game.openTerminal ? TERMINAL.timeScale : 1;
    this.unusedTime = Math.min(this.unusedTime + seconds * speed, STEP_SECONDS * MAX_STEPS_PER_FRAME);
    while (this.unusedTime >= STEP_SECONDS && this.pauseLeft <= 0) {
      this.unusedTime -= STEP_SECONDS;
      const input = this.autoPlay?.(this.game, STEP_SECONDS) ?? readInput(STEP_SECONDS);
      updateGame(this.game, input, STEP_SECONDS);
      this.handleEvents(update);
    }
    this.holdBackLine(update, seconds);
    return update;
  }

  private holdBackLine(update: SessionUpdate, seconds: number) {
    this.waitsBeforeTalking -= seconds;
    if (this.waitsBeforeTalking > 0) {
      this.waitingLine = update.line ?? this.waitingLine;
      update.line = null;
      return;
    }
    update.line ??= this.waitingLine;
    this.waitingLine = null;
  }

  private handleEvents(update: SessionUpdate) {
    const { game } = this;
    this.effects.react(game.events);
    playEventSounds(game);
    for (const event of game.events) {
      update.line = this.voice.react(game, event) ?? update.line;
      const isHeavyKill = event.type === "robotKilled" && HEAVY_HITS.includes(event.method);
      if (isHeavyKill || event.type === "reflect") this.pauseLeft = IMPACT_PAUSE;
    }
    update.events.push(...game.events);
    game.events = [];
  }
}
