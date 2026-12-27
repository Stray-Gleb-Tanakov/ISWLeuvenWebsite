/* The opening: the animation before the first run. openingTimes.ts says when, openingOffice.ts, openingShaft.ts and
   openingPlaces.ts say what, and this puts it on the screen. */

import { createCamera, straightenPicture } from "./camera";
import { Effects } from "./effects";
import { createOffice, updateOffice, warmthAt } from "./openingOffice";
import { createPlaces, updatePlace, type OpeningPlace } from "./openingPlaces";
import { drawShaft } from "./openingShaft";
import { OpeningSounds } from "./openingSounds";
import {
  createTimeline,
  FALLS_AT,
  lastWordsAt,
  PLUG_AT,
  shaftAt,
  shakeAt,
  type Timeline,
} from "./openingTimes";
import { drawPlace } from "./scene";
import { IN_THE_OPENING, prepareBodies } from "./bodiesReady";
import { giveThemBodies } from "./realBodies";
import { COLUMNS, dimScreen, packColor, ROWS, unpackColor, type Color, type Screen } from "./screen";

/* Of somebody who walks through the office. */
const EYES_IN_OFFICE = 0.86;
/* The faster it goes, the more the camera looks where it's going. As a slope. */
const MOST_PITCH = 0.32;
const FULL_SPEED = 30;
/* Doors further away than this can't be in the picture. */
const IN_SIGHT = 6;

/* The light of old lamps: how much it adds, and how much stronger everything gets. */
const LAMPLIGHT: Color = [24, 20, 10];
const STRONGER: Color = [1.42, 1.28, 1.04];

/* The floors of the game are cold and dark. This one was somebody's workplace. */
function warmUp(screen: Screen, warmthAtDepth: (depth: number) => number) {
  for (const colors of [screen.ink, screen.paper]) {
    for (let cell = 0; cell < COLUMNS * ROWS; cell++) {
      const warmth = warmthAtDepth(screen.depths[cell]);
      if (warmth <= 0) continue;
      const [red, green, blue] = unpackColor(colors[cell]);
      const warmer = (value: number, index: number) => {
        return value * (1 + (STRONGER[index] - 1) * warmth) + LAMPLIGHT[index] * warmth;
      };
      colors[cell] = packColor(warmer(red, 0), warmer(green, 1), warmer(blue, 2));
    }
  }
}

export class Opening {
  readonly timeline: Timeline;
  private time = 0;
  private readonly effects: Effects;
  private readonly office = createOffice();
  private readonly places: OpeningPlace[];
  private readonly sounds: OpeningSounds;

  constructor(isCalm: boolean) {
    this.timeline = createTimeline(isCalm);
    this.places = createPlaces(isCalm);
    this.sounds = new OpeningSounds(this.timeline);
    this.effects = new Effects(isCalm);
    this.effects.torch = 0;
    /* Nobody is looking yet. */
    giveThemBodies(this.office.game.player, []);
  }

  advance(seconds: number) {
    this.time += seconds;
    const isInShaft = this.time >= FALLS_AT && !this.isAtTheTop;
    this.sounds.update(this.time, isInShaft ? shaftAt(this.time, this.timeline) : null);
    if (this.isAtTheTop) this.sounds.stop();
  }

  /* The doors of the lift are shut in front of the camera, and behind them is floor 1. */
  get isAtTheTop(): boolean {
    return this.time >= this.timeline.doorsAt;
  }

  get isOver(): boolean {
    return this.time >= this.timeline.endsAt;
  }

  /* What she is typing right now, or null. */
  get line(): string | null {
    return lastWordsAt(this.time);
  }

  stop() {
    this.sounds.stop();
  }

  draw(screen: Screen) {
    /* The last one in the shaft has to be ready by then. */
    prepareBodies(0, IN_THE_OPENING);
    this.effects.shake = shakeAt(this.time, this.timeline);
    const darkness = this.time < FALLS_AT ? this.drawOffice(screen) : this.drawShaft(screen);
    if (darkness > 0) dimScreen(screen, 1 - darkness);
  }

  private drawOffice(screen: Screen): number {
    const { office, effects, time, timeline } = this;
    const darkness = updateOffice(office, time, timeline.isCalm);
    effects.eyeHeight = EYES_IN_OFFICE;
    const camera = createCamera(office.game, effects);
    drawPlace(screen, office.game, camera, effects);
    if (time < PLUG_AT) warmUp(screen, (depth) => warmthAt(office, depth, time));
    return darkness;
  }

  private drawShaft(screen: Screen): number {
    const { office, effects, time, timeline } = this;
    const { height, speed, darkness } = shaftAt(time, timeline);
    effects.eyeHeight = height;
    const pitch = Math.max(-1, Math.min(1, speed / FULL_SPEED)) * MOST_PITCH;
    /* Any game will do: only the way its player looks counts. */
    const { player } = office.game;
    Object.assign(player, { x: 0, y: 0, angle: 0, pitch: timeline.isCalm ? 0 : pitch });
    const camera = createCamera(office.game, effects);
    const places = this.places.filter(({ bottom }) => Math.abs(bottom + 1 - height) < IN_SIGHT);
    for (const place of places) updatePlace(place, time, timeline);
    const areDoorsShut = time >= timeline.risesAt;
    drawShaft(screen, camera, { places, speed: Math.abs(speed), areDoorsShut, effects });
    straightenPicture(screen, camera);
    return darkness;
  }
}
