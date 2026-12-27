/* The animation before the first run. */

import { describe, expect, it } from "vitest";
import { castRay } from "./geometry";
import { floorAt, isSolid } from "./level";
import { Opening } from "./opening";
import { createOffice, updateOffice } from "./openingOffice";
import { createPlaces } from "./openingPlaces";
import {
  clockAt,
  createTimeline,
  doorBottom,
  DOOR_COUNT,
  EYES_OPEN_AT,
  FALLS_AT,
  LAMPS_GO_OUT_AT,
  lastWordsAt,
  PLUG_AT,
  shaftAt,
} from "./openingTimes";
import { COLUMNS, ROWS, Screen, unpackColor } from "./screen";

const FRAMES_PER_SECOND = 30;
const CALM_OR_NOT = [false, true];

/* How bright the whole picture is, from 0 to 1. */
function brightnessOf(screen: Screen): number {
  let total = 0;
  for (const color of screen.paper) {
    const [red, green, blue] = unpackColor(color);
    total += (red * 0.2126 + green * 0.7152 + blue * 0.0722) / 255;
  }
  return total / (COLUMNS * ROWS);
}

interface Frame {
  time: number;
  brightness: number;
  /* Not a single cell has a colour. */
  isBlack: boolean;
}

/* All of it, without the sound. */
function record(isCalm: boolean): Frame[] {
  const opening = new Opening(isCalm);
  const screen = new Screen();
  const frames: Frame[] = [];
  while (!opening.isAtTheTop) {
    opening.advance(1 / FRAMES_PER_SECOND);
    opening.draw(screen);
    const isBlack = screen.ink.every((color) => (color & 0xffffff) === 0);
    const time = (frames.length + 1) / FRAMES_PER_SECOND;
    frames.push({ time, brightness: brightnessOf(screen), isBlack });
  }
  return frames;
}

describe("the order of things", () => {
  it("starts on an ordinary afternoon and gets late", () => {
    expect(clockAt(0)).toBe("13:37");
    expect(clockAt(LAMPS_GO_OUT_AT[1]) > "15:00").toBe(true);
    expect(clockAt(PLUG_AT - 0.1)).toBe("23:59");
  });

  it("doesn't let her finish what she's typing", () => {
    expect(lastWordsAt(5)).toBeNull();
    expect(lastWordsAt(PLUG_AT - 0.05)).toMatch(/is anybody still th$/);
    expect(lastWordsAt(PLUG_AT)).toBeNull();
  });

  it("is over in half a minute, whoever watches it", () => {
    for (const isCalm of CALM_OR_NOT) {
      const { landsAt, eyesOpenAt, jumpsAt, risesAt, doorsAt, endsAt } = createTimeline(isCalm);
      const moments = [PLUG_AT, ...EYES_OPEN_AT, FALLS_AT, landsAt, eyesOpenAt, jumpsAt, risesAt, doorsAt, endsAt];
      expect(moments).toEqual([...moments].sort((first, second) => first - second));
      expect(endsAt).toBeLessThan(30);
    }
  });

  it("falls past every door, slowly enough to look in, and comes back up", () => {
    const timeline = createTimeline(false);
    const timeAtDoor = Array.from({ length: DOOR_COUNT }, () => 0);
    let lowest = 0;
    for (let time = FALLS_AT; time < timeline.risesAt; time += 0.01) {
      const { height } = shaftAt(time, timeline);
      expect(height).toBeLessThanOrEqual(lowest + 1e-6);
      lowest = height;
      const door = timeAtDoor.findIndex((_, index) => Math.abs(height - doorBottom(index) - 1) < 1);
      if (door >= 0) timeAtDoor[door] += 0.01;
    }
    for (const seconds of timeAtDoor) expect(seconds).toBeGreaterThan(0.5);
    expect(shaftAt(timeline.doorsAt, timeline).height).toBeCloseTo(0, 1);
  });

  it("doesn't fall at all with less movement", () => {
    const timeline = createTimeline(true);
    for (let time = FALLS_AT; time < timeline.doorsAt; time += 0.05) {
      const { height, speed, darkness } = shaftAt(time, timeline);
      const isStill = Array.from({ length: DOOR_COUNT }, (_, door) => height - doorBottom(door)).some((above) => {
        return Math.abs(above - 1.05) < 1e-6;
      });
      expect(speed).toBe(0);
      expect(isStill || darkness === 1).toBe(true);
    }
  });
});

describe("the office", () => {
  it("has robots that do their work, until the lamps above them go out", () => {
    const office = createOffice();
    updateOffice(office, 1, false);
    expect(office.game.robots.length).toBeGreaterThan(3);
    expect(office.game.robots.every(({ awareness }) => awareness === "patrol")).toBe(true);
    updateOffice(office, PLUG_AT - 0.1, false);
    expect(office.game.robots.every(({ awareness }) => awareness === "asleep")).toBe(true);
  });

  it("is completely dark without the plug, except for more and more eyes", () => {
    const office = createOffice();
    updateOffice(office, PLUG_AT + 0.1, false);
    expect(office.game.robots).toHaveLength(0);
    expect(office.game.props).toHaveLength(0);
    expect(Math.max(...office.game.level.light)).toBe(0);
    EYES_OPEN_AT.forEach((time, index) => {
      updateOffice(office, time + 0.01, false);
      expect(office.game.robots).toHaveLength(index + 1);
    });
  });
});

describe("the doors in the shaft", () => {
  it("open into places with something to look at", () => {
    const places = createPlaces(false);
    expect(places).toHaveLength(DOOR_COUNT);
    for (const { game, door } of places) {
      const { level, robots, props } = game;
      expect(isSolid(level, door.x, door.y)).toBe(false);
      const eyes = { ...door, z: floorAt(level, door.x, door.y) + 0.8 };
      expect(castRay(level, eyes, door.angle, 0).distance).toBeGreaterThan(2);
      const isInView = (thing: { x: number; y: number }) => {
        const ahead = (thing.x - door.x) * Math.cos(door.angle) + (thing.y - door.y) * Math.sin(door.angle);
        return ahead > 0.1 && ahead < 5;
      };
      const snowman = game.snow?.snowman;
      const things = [...robots, ...props, ...(snowman ? [snowman] : [])];
      expect(things.some(isInView)).toBe(true);
    }
  });

  /* His floor has three storeys now, and once he was drawn on the wrong one. */
  it("show the man with the mug on the fourth floor", () => {
    const opening = new Opening(false);
    const screen = new Screen();
    /* The orange between the stripes. */
    const isVest = (color: number) => {
      const [red, green, blue] = unpackColor(color);
      return red > 55 && red > green * 1.5 && red > blue * 1.9;
    };
    for (let time = 0; time < 19.5; time += 1 / FRAMES_PER_SECOND) opening.advance(1 / FRAMES_PER_SECOND);
    opening.draw(screen);
    expect(screen.ink.filter(isVest).length).toBeGreaterThan(40);
  });
});

describe("the picture", () => {
  for (const isCalm of CALM_OR_NOT) {
    const name = isCalm ? "with less movement" : "with all the movement";

    it(`is only black without the plug, and never flashes too often, ${name}`, () => {
      const frames = record(isCalm);
      const isPlugOut = ({ time }: Frame) => time > PLUG_AT + 0.1 && time < EYES_OPEN_AT[0] - 0.1;
      expect(frames.filter(isPlugOut).every(({ isBlack }) => isBlack)).toBe(true);
      expect(frames.filter(({ isBlack }) => isBlack).length / frames.length).toBeLessThan(0.15);
      expect(mostFlashesInASecond(frames)).toBeLessThanOrEqual(3);
    }, 60_000);
  }
});

/* A flash is the picture getting a tenth brighter and darker again, or the other way around. */
const FLASH = 0.1;

function mostFlashesInASecond(frames: Frame[]): number {
  const turns: number[] = [];
  let extreme = frames[0].brightness;
  let direction = 0;
  for (const { time, brightness } of frames) {
    const change = brightness - extreme;
    const goesOn = Math.sign(change) === direction;
    if (!goesOn && Math.abs(change) < FLASH) continue;
    if (!goesOn) turns.push(time);
    direction = Math.sign(change);
    extreme = brightness;
  }
  const turnsAfter = (start: number) => turns.filter((time) => time >= start && time < start + 1).length;
  return Math.max(0, ...turns.map(turnsAfter)) / 2;
}
