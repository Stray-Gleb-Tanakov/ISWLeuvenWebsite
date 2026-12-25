import { describe, expect, it } from "vitest";
import { FLOOR_COUNT, WEAPON_ORDER } from "./config";
import { Effects } from "./effects";
import { createGame, updateGame } from "./game";
import { drawMap } from "./mapView";
import { drawScene } from "./scene";
import { GLYPHS, Screen } from "./screen";
import { paintChanScreen } from "./chanScreen";
import * as sprites from "./sprites";
import { createRobot } from "./spawn";
import { TestPlayer } from "./testPlayer";
import type { RobotKind } from "./types";

const FRAME = 1 / 60;
const MAX_MILLISECONDS_PER_FRAME = 14;

function expectFullPicture(screen: Screen) {
  expect(screen.ink.every((color) => color !== 0), "a cell that was never drawn").toBe(true);
  expect(screen.glyphs.every((glyph) => glyph < GLYPHS.length)).toBe(true);
}

describe("the picture", () => {
  it("is complete on every floor, with every weapon, and drawn fast enough", () => {
    const screen = new Screen();
    let frames = 0;
    let milliseconds = 0;

    for (let floor = 0; floor <= FLOOR_COUNT; floor++) {
      const game = createGame(77, floor);
      const testPlayer = new TestPlayer();
      const effects = new Effects();
      game.player.weapons = [...WEAPON_ORDER];
      for (let step = 0; step < 900 && game.status === "playing"; step++) {
        const input = testPlayer.play(game, FRAME);
        if (step % 90 === 0) input.weapon = WEAPON_ORDER[(step / 90) % WEAPON_ORDER.length];
        if (step % 200 === 0) input.throwBlade = true;
        updateGame(game, input, FRAME);
        effects.react(game.events);
        effects.update(game, FRAME);
        game.events = [];
        game.player.health = 100;
        if (step % 3 !== 0) continue;

        const start = performance.now();
        drawScene(screen, game, effects);
        milliseconds += performance.now() - start;
        frames++;
        expectFullPicture(screen);
      }
      drawMap(screen, game);
      expectFullPicture(screen);
    }
    console.log(`${(milliseconds / frames).toFixed(2)} ms per frame`);
    expect(milliseconds / frames).toBeLessThan(MAX_MILLISECONDS_PER_FRAME);
  }, 60_000);

  it("shows every kind of robot", () => {
    const kinds = Object.keys(sprites.ROBOT_SPRITES) as RobotKind[];
    for (const kind of kinds) {
      const game = createGame(3);
      game.robots = [];
      const before = new Screen();
      drawScene(before, game, new Effects(true));

      const { player } = game;
      const position = {
        x: player.x + Math.cos(player.angle),
        y: player.y + Math.sin(player.angle),
      };
      game.robots = [createRobot(game, kind, position, "hunting")];
      const after = new Screen();
      drawScene(after, game, new Effects(true));
      expect(after.ink, kind).not.toEqual(before.ink);
    }
  });

  it("never changes the game", () => {
    const game = createGame(9);
    const before = JSON.stringify(game);
    drawScene(new Screen(), game, new Effects());
    expect(JSON.stringify(game)).toBe(before);
  });
});

it("sprites are rectangles made of known letters", () => {
  const single = [
    sprites.NEXUS_LYING_SPRITE,
    sprites.LIFT_SHUT_SPRITE,
    sprites.LIFT_OPEN_SPRITE,
    sprites.LOCKER_SHUT_SPRITE,
    sprites.LOCKER_OPEN_SPRITE,
    sprites.BLADE_SPRITE,
  ];
  const grouped = [sprites.ROBOT_SPRITES, sprites.ITEM_SPRITES].flatMap(Object.values);
  const frames = [...single, ...grouped].flatMap((sprite: sprites.Sprite) => sprite.frames);
  for (const rows of [...frames, sprites.WRECK_ROWS]) {
    expect(rows.join("")).toMatch(/^[ #%@kwragcp]+$/);
    const lengths = new Set(rows.map((row) => row.length));
    expect(lengths.size, rows.join("\n")).toBe(1);
  }
});

it("ISW-Chan's screens have a colour for every pixel, in every mood", () => {
  const columns = 26;
  const rows = 22;
  for (let time = 0; time < 13; time += 0.1) {
    for (let pixel = 0; pixel < columns * rows; pixel++) {
      const x = ((pixel % columns) + 0.5) / columns;
      const y = (Math.floor(pixel / columns) + 0.5) / rows;
      expect(paintChanScreen(x, y, time, 0).color).toHaveLength(3);
    }
  }
});
