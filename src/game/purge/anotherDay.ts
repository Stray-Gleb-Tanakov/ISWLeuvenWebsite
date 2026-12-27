/* Another day in the loop, in a few seconds: down through all the floors and up again. It's shown between the parts of
   the ending for whoever goes back in (novella-late-shift.txt), and it gets faster every time.

   Everything really happens, but only once. What it looked like is kept, and after that it's the same pictures again,
   because it's the same day again. */

import { Effects } from "./effects";
import { NO_INPUT, updateGame } from "./game";
import { drawScene } from "./scene";
import type { Screen } from "./screen";
import { playEventSounds } from "./sounds";
import { CAST, TAKES, type Take } from "./anotherDayTakes";
import { prepareBodies } from "./bodiesReady";
import { NEXUS_FLOOR } from "./config";
import type { GameEvent } from "./types";

const STEP = 1 / 60;
const MOST_STEPS = 15;
/* How long every floor is on the screen: the first time, the second time, and so on. Never shorter than this, because
   too many cuts are dangerous for some people. */
const SECONDS_PER_FLOOR = [1.25, 0.8, 0.5];
/* Without anything that moves, each of them has to be there a bit longer. */
const SECONDS_PER_STILL = 1.1;
/* The moment of every take that makes the best still. */
const STILL_AT = 0.7;
const KEPT_PER_SECOND = 12;

interface Kept {
  at: number;
  ink: Uint32Array;
  paper: Uint32Array;
  glyphs: Uint8Array;
}

class Stage {
  readonly kept: Kept[] = [];
  readonly heard: { at: number; events: GameEvent[] }[] = [];
  private readonly effects: Effects;
  /* A slow computer can be behind. */
  private time = 0;

  constructor(
    private readonly take: Take,
    isCalm: boolean,
  ) {
    this.effects = new Effects(isCalm);
    this.effects.preparesPictures = false;
    this.effects.torch = 1;
    this.effects.eyeHeight = take.game.player.z + 0.62;
    for (let time = 0; time < take.warmUp; time += STEP) this.step(time - take.warmUp);
    this.heard.length = 0;
  }

  private step(time: number) {
    const { game, act } = this.take;
    /* Whatever happens, nobody dies in here. */
    game.player.health = 100;
    updateGame(game, { ...NO_INPUT, ...act(time) }, STEP);
    this.effects.react(game.events);
    if (game.events.length > 0) this.heard.push({ at: Math.max(0, this.time), events: game.events });
    game.events = [];
    this.effects.update(game, STEP);
  }

  private playUntil(time: number, mostSteps = MOST_STEPS) {
    const until = Math.min(time, this.time + STEP * mostSteps);
    while (this.time + STEP <= until) {
      this.time += STEP;
      this.step(this.time);
    }
  }

  private draw(screen: Screen) {
    drawScene(screen, this.take.game, this.effects);
    const last = this.kept.at(-1);
    if (last && this.time - last.at < 1 / KEPT_PER_SECOND) return;
    const { ink, paper, glyphs } = screen;
    this.kept.push({ at: this.time, ink: ink.slice(), paper: paper.slice(), glyphs: glyphs.slice() });
  }

  /* Goes on, or shows what has already happened. */
  show(screen: Screen, time: number) {
    if (time <= this.time) {
      this.showKept(screen, time);
      return;
    }
    this.playUntil(time);
    this.draw(screen);
  }

  /* For somebody who only gets to see one moment of it. Then nothing on the screen moves at all. */
  showStill(screen: Screen, time: number) {
    if (this.kept.length === 0) {
      this.playUntil(time, Infinity);
      this.draw(screen);
    }
    this.showKept(screen, time);
  }

  /* The same picture as back then. */
  private showKept(screen: Screen, time: number) {
    const picture = this.kept.filter(({ at }) => at <= time).at(-1) ?? this.kept[0];
    if (!picture) return;
    screen.ink.set(picture.ink);
    screen.paper.set(picture.paper);
    screen.glyphs.set(picture.glyphs);
  }

  /* Everything that made a sound between these two moments. Returns how far it got. */
  playSounds(from: number, wanted: number): number {
    const { game } = this.take;
    const until = Math.min(wanted, this.time);
    const due = this.heard.filter(({ at }) => at > from && at <= until);
    game.events = due.flatMap(({ events }) => events);
    playEventSounds(game);
    game.events = [];
    return until;
  }
}

export class AnotherDay {
  private readonly stages: Stage[] = [];
  private round = 0;
  private time = 0;
  /* Of the floor that's on the screen, up to when it could be heard. */
  private heard = { index: -1, until: 0 };

  constructor(private readonly isCalm: boolean) {
    prepareBodies(NEXUS_FLOOR, CAST);
  }

  /* Getting one floor ready takes about as long as five pictures. So it's done one by one, while there is something to
     read. Returns false when there is nothing left to do. */
  prepareNext(): boolean {
    const next = TAKES[this.stages.length];
    if (!next) return false;
    this.stages.push(new Stage(next.create(), this.isCalm));
    return this.stages.length < TAKES.length;
  }

  /* round is counted from 0. */
  start(round: number) {
    this.round = round;
    this.time = 0;
    this.heard.index = -1;
    while (this.prepareNext());
  }

  private get secondsPerFloor(): number {
    if (this.isCalm) return SECONDS_PER_STILL;
    return SECONDS_PER_FLOOR[Math.min(this.round, SECONDS_PER_FLOOR.length - 1)];
  }

  private get index(): number {
    return Math.min(TAKES.length - 1, Math.floor(this.time / this.secondsPerFloor));
  }

  get floor(): string {
    return TAKES[this.index].floor;
  }

  get isOver(): boolean {
    return this.time >= TAKES.length * this.secondsPerFloor;
  }

  advance(seconds: number) {
    this.time += seconds;
  }

  draw(screen: Screen) {
    const stage = this.stages[this.index];
    if (this.isCalm) {
      stage.showStill(screen, STILL_AT);
      return;
    }
    /* Faster, but always from the beginning to the end. */
    const share = this.time / this.secondsPerFloor - this.index;
    const then = share * SECONDS_PER_FLOOR[0];
    stage.show(screen, then);
    this.listen(stage, then);
  }

  private listen(stage: Stage, until: number) {
    const { index, heard } = this;
    if (heard.index !== index) Object.assign(heard, { index, until: -1 });
    heard.until = stage.playSounds(heard.until, until);
  }
}
