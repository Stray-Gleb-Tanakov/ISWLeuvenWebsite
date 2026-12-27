/* What the ICE looks like: the people in it, the frost around it, and that all of it is fast enough. */

import { describe, expect, it } from "vitest";
import { createCamera } from "./camera";
import { CreepingFrost } from "./creepingFrost";
import { Effects } from "./effects";
import { ICE } from "./iceConfig";
import { columnsBehindIce } from "./iceHides";
import { IceMapMaker, iceMapsOf, NOBODY, spotIn, type IceMaps, type IceSide } from "./iceMaps";
import { drawScene } from "./scene";
import { COLUMNS, ROWS, Screen, unpackColor } from "./screen";
import { addRobot, createEmptyRoom } from "./testRoom";
import type { Game } from "./types";

function faceIce(distance: number): { game: Game; effects: Effects } {
  const game = createEmptyRoom();
  game.floor = ICE.floor;
  game.player.hasSuit = true;
  addRobot(game, "ice", game.player.x + distance, game.player.y, { facing: Math.PI, age: 3 });
  const effects = new Effects(true);
  effects.eyeHeight = 0.62;
  effects.torch = 1;
  return { game, effects };
}

function draw(game: Game, effects: Effects): Screen {
  const screen = new Screen();
  drawScene(screen, game, effects);
  return screen;
}

/* How close to this side the first thing is. across goes to the right for somebody in front of it. */
const depthAt = (maps: IceMaps, side: IceSide, across: number, z: number): number => {
  return maps[side].front[spotIn(maps[side], across, z)];
};

describe("the people in the ICE", () => {
  it("are at different depths, and the closest one is face to face with the player", () => {
    const maps = iceMapsOf(false);
    const face = depthAt(maps, "front", 0.01, 0.61);
    const upsideDown = depthAt(maps, "front", -0.62, 0.6);
    const turnedAway = depthAt(maps, "front", 0.58, 0.7);
    expect(face).toBeGreaterThan(upsideDown + 0.05);
    expect(face).toBeGreaterThan(turnedAway + 0.05);
    expect(depthAt(maps, "front", 0.9, 1.4)).toBe(NOBODY);
    const { eyes, width, spot } = maps.front;
    const heights = [...eyes.keys()].map((at) => Math.floor(at / width) * spot);
    expect(heights.length).toBeGreaterThan(20);
    for (const height of heights) expect(Math.abs(height - 0.62)).toBeLessThan(0.03);
  });

  it("can be seen from the sides too, and there is one more at the back", () => {
    const maker = new IceMapMaker(false);
    maker.work(Infinity);
    const { maps } = maker;
    /* The one who has turned away, from the right, and the one who is upside down, from the left. */
    expect(depthAt(maps, "right", -0.02, 0.7)).toBeGreaterThan(0.5);
    expect(depthAt(maps, "left", 0, 0.6)).toBeGreaterThan(0.5);
    /* With both hands against the back. */
    expect(depthAt(maps, "back", -0.18, 0.6)).toBeGreaterThan(0.7);
    /* On the floor in the middle, behind everybody. */
    expect(maps.front.front.some((depth) => depth !== NOBODY && depth < -0.3)).toBe(true);
  });

  it("are finished in small pieces, long before the ICE comes in", () => {
    const maker = new IceMapMaker(false);
    let frames = 0;
    while (!maker.isDone && frames < 10_000) {
      maker.work(3.4);
      frames++;
    }
    expect(maker.isDone).toBe(true);
    expect(frames).toBeGreaterThan(5);
    /* They are begun on the floor before, and nobody gets through that one in less than this. */
    expect(frames / 60).toBeLessThan(30);
  });

  it("include the player of the last run, in a pale jacket", () => {
    const brightness = (hasPlayerInside: boolean) => {
      const { front } = iceMapsOf(hasPlayerInside);
      const spot = spotIn(front, 0.02, 0.42) * 3;
      const { colors } = front;
      return colors[spot] + colors[spot + 1] + colors[spot + 2];
    };
    expect(brightness(true)).toBeGreaterThan(brightness(false) * 1.5);
  });
});

describe("the picture of it", () => {
  it("hides the room behind it, but only where there is really ice", () => {
    const close = faceIce(0.7);
    const isHidden = columnsBehindIce(close.game, createCamera(close.game, close.effects))!;
    expect(isHidden(1, 0)).toBe(true);
    expect(isHidden(-1, 0)).toBe(false);
    const far = faceIce(4);
    expect(columnsBehindIce(far.game, createCamera(far.game, far.effects))).toBeNull();
    /* No holes. */
    const { depths } = draw(close.game, close.effects);
    expect([...depths].every(Number.isFinite)).toBe(true);
  });

  it("shows two hands instead of a weapon to whoever is stuck, and they turn white", () => {
    const { game, effects } = faceIce(0.65);
    const middleOfHand = 86 * COLUMNS + 72;
    game.stuckToIce = { time: 0.2, tornFor: 0 };
    const [red, , blue] = unpackColor(draw(game, effects).ink[middleOfHand]);
    expect(red).toBeGreaterThan(blue);
    game.stuckToIce.time = ICE.freezeTime * 0.98;
    const [coldRed, , coldBlue] = unpackColor(draw(game, effects).ink[middleOfHand]);
    expect(coldBlue).toBeGreaterThan(coldRed);
  });

  it("leaves frost where it has been, for a while", () => {
    const { game, effects } = faceIce(2.4);
    game.level.light.fill(0.8);
    const frost = new CreepingFrost();
    frost.update(game, 1 / 60);
    game.robots = [];
    const brightnessOf = () => {
      const screen = draw(game, effects);
      const before = screen.ink.slice();
      frost.draw(screen, createCamera(game, effects), game);
      return screen.ink.filter((color, cell) => color !== before[cell]).length;
    };
    expect(brightnessOf()).toBeGreaterThan(COLUMNS * ROWS * 0.01);
    for (let second = 0; second < 60; second++) frost.update(game, 1);
    expect(brightnessOf()).toBe(0);
  });
});

describe("without a hole", () => {
  it("is every picture close to it, from any side", () => {
    const { game, effects } = faceIce(1);
    const [ice] = game.robots;
    const { player, random } = game;
    for (let count = 0; count < 120; count++) {
      const angle = random() * Math.PI * 2;
      const distance = 0.6 + random() * 1.4;
      const health = ice.maxHealth * (0.3 + random() * 0.7);
      Object.assign(ice, { x: 9, y: 5.5, facing: random() * Math.PI * 2, health });
      Object.assign(player, { x: 9 + Math.cos(angle) * distance, y: 5.5 + Math.sin(angle) * distance });
      Object.assign(player, { angle: angle + Math.PI + (random() - 0.5), pitch: (random() - 0.5) * 1.4 });
      const { depths } = draw(game, effects);
      expect(depths.every(Number.isFinite)).toBe(true);
    }
  });
});
