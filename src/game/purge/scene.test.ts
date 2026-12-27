import { describe, expect, it, vi } from "vitest";
import { FLOOR_COUNT, PLAYER, WEAPON_ORDER } from "./config";
import { Effects } from "./effects";
import { flatsOfStairwell } from "./flats";
import { createGame, updateGame } from "./game";
import { createHeap } from "./heap";
import { ICE } from "./iceConfig";
import { floorAt, isSolid } from "./level";
import { drawMap } from "./mapView";
import { goDownstairs, goInside } from "./panelki";
import { ROBOT_COLORS } from "./robotLooks";
import { drawScene } from "./scene";
import { GLYPHS, Screen } from "./screen";
import { paintChanScreen } from "./chanScreen";
import { createDog } from "./dog";
import { createRobot } from "./spawn";
import { giveLife } from "./testRoom";
import { enterSpecialFloor } from "./specialFloors";
import { openDoorTile } from "./stairwell";
import { TestPlayer } from "./testPlayer";
import type { RobotKind, SpecialFloor } from "./types";

const FRAME = 1 / 60;
const MAX_MILLISECONDS_PER_FRAME = 14;
/* In here everything takes about twice as long as in the browser. */
const MAX_MILLISECONDS_WITH_ICE = 24;
const PLAYER_EYES = 0.62;

/* Tests have only one thread, so the game would take pictures of its monsters in every frame. Nobody needs them here. */
vi.mock(import("./bodiesReady"), async (original) => ({ ...(await original()), prepareBodies: () => {} }));

/* Lets the test runner say something in between. Otherwise it thinks that this file has stopped. */
const takeABreak = () => new Promise((resolve) => setTimeout(resolve));

/* All tests run at the same time, so many frames have to wait for the processor. The fastest quarter
   shows how long drawing really takes. */
function typicalTime(frameTimes: number[]): number {
  const sorted = [...frameTimes].sort((first, second) => first - second);
  return sorted[Math.floor(sorted.length / 4)];
}

function expectFullPicture(screen: Screen) {
  expect(screen.ink.every((color) => color !== 0), "a cell that was never drawn").toBe(true);
  expect(screen.glyphs.every((glyph) => glyph < GLYPHS.length)).toBe(true);
}

describe("the picture", () => {
  it("is complete on every floor, with every weapon, and drawn fast enough", async () => {
    const screen = new Screen();
    const frameTimes: number[] = [];

    for (let floor = 0; floor <= FLOOR_COUNT; floor++) {
      await takeABreak();
      const game = createGame(77, floor);
      const testPlayer = new TestPlayer();
      const effects = new Effects();
      game.player.weapons = [...WEAPON_ORDER];
      game.player.health = 1_000_000;
      for (let step = 0; step < 420 && game.status === "playing"; step++) {
        const input = testPlayer.play(game, FRAME);
        if (step % 90 === 0) input.weapon = WEAPON_ORDER[(step / 90) % WEAPON_ORDER.length];
        /* Every weapon also has to be seen while it is up. */
        if (step % 90 > 40) input.raise = true;
        updateGame(game, input, FRAME);
        effects.react(game.events);
        effects.update(game, FRAME);
        game.events = [];
        game.player.health = 1_000_000;
        if (step % 3 !== 0) continue;

        const start = performance.now();
        drawScene(screen, game, effects);
        frameTimes.push(performance.now() - start);
        expectFullPicture(screen);
      }
      drawMap(screen, game);
      expectFullPicture(screen);
    }
    console.log(`${typicalTime(frameTimes).toFixed(2)} ms per frame`);
    expect(typicalTime(frameTimes)).toBeLessThan(MAX_MILLISECONDS_PER_FRAME);
  }, 60_000);

  it("is fast enough with the ICE right in front of the player", () => {
    const game = createGame(4, ICE.floor);
    const ice = createRobot(game, "ice", { x: game.player.x + 1, y: game.player.y }, "hunting");
    Object.assign(ice, { facing: Math.PI });
    Object.assign(game, { robots: [ice] });
    Object.assign(game.player, { angle: 0, pitch: 0 });
    const effects = new Effects(true);
    effects.eyeHeight = game.player.z + PLAYER_EYES;
    const screen = new Screen();
    drawScene(screen, game, effects);
    const frameTimes: number[] = [];
    for (let frame = 0; frame < 160; frame++) {
      ice.x = game.player.x + 0.7 + (frame % 40) / 40;
      const start = performance.now();
      drawScene(screen, game, effects);
      frameTimes.push(performance.now() - start);
    }
    console.log(`ICE: ${typicalTime(frameTimes).toFixed(2)} ms per frame`);
    expect(typicalTime(frameTimes)).toBeLessThan(MAX_MILLISECONDS_WITH_ICE);
  }, 60_000);

  it("is complete on the stairs and in the kitchens, wherever the player looks", () => {
    const game = createGame(77, 1);
    enterSpecialFloor(game, "panelki");
    goInside(game, 4);
    const { level, player, random } = game;
    for (const flat of flatsOfStairwell(game.panelki!, 4)) {
      const isLeftShut = flat.side === 0 && flat.storey % 2 === 0;
      if (isLeftShut) continue;
      flat.door = "open";
      openDoorTile(level, flat);
    }
    const effects = new Effects();
    const screen = new Screen();
    const frameTimes: number[] = [];
    while (frameTimes.length < 500) {
      const x = random() * level.width;
      const y = random() * level.height;
      if (isSolid(level, x, y)) continue;
      const angle = random() * Math.PI * 2;
      const pitch = (random() * 2 - 1) * PLAYER.maxPitch;
      Object.assign(player, { x, y, z: floorAt(level, x, y), angle, pitch });
      effects.update(game, FRAME);
      const start = performance.now();
      drawScene(screen, game, effects);
      frameTimes.push(performance.now() - start);
      expectFullPicture(screen);
    }
    console.log(`stairs: ${typicalTime(frameTimes).toFixed(2)} ms per frame`);
    expect(typicalTime(frameTimes)).toBeLessThan(MAX_MILLISECONDS_PER_FRAME);
  }, 60_000);

  it("is complete in the basements, and while a door opens or shuts", () => {
    const game = createGame(77, 1);
    enterSpecialFloor(game, "panelki");
    goInside(game, 4);
    goDownstairs(game, 1, 1);
    const { level, player, random } = game;
    const effects = new Effects();
    const screen = new Screen();
    const look = () => {
      effects.update(game, FRAME);
      drawScene(screen, game, effects);
      expectFullPicture(screen);
    };
    for (let count = 0; count < 200; ) {
      const x = random() * level.width;
      const y = random() * level.height;
      if (isSolid(level, x, y)) continue;
      const pitch = (random() * 2 - 1) * PLAYER.maxPitch;
      Object.assign(player, { x, y, z: floorAt(level, x, y), angle: random() * Math.PI * 2, pitch });
      look();
      count++;
    }
    for (const kind of ["lift", "dark", "frontDoor"] as const) {
      for (const isArriving of [true, false]) {
        for (let time = 0; time < 0.9; time += 0.1) {
          game.passage = { kind, goal: { type: "yard" }, door: null, isArriving, time };
          look();
        }
      }
    }
  }, 60_000);

  it("is complete in every place between the floors", async () => {
    const places: SpecialFloor[] = [
      "lift",
      "shaft",
      "snow",
      "panelki",
      "quiet",
      "duel",
      "archive",
      "meeting",
      "morning",
    ];
    const screen = new Screen();
    const times: string[] = [];
    for (const place of places) {
      await takeABreak();
      const game = createGame(77, 1);
      game.broken = { drone: 90, sweeper: 80, walker: 40, printer: 20 };
      if (place === "meeting" || place === "morning") {
        const dog = createDog(game.player);
        game.wayUp = { startedAt: 0, dog, hasBadge: true, risen: 0 };
      }
      enterSpecialFloor(game, place);
      const testPlayer = new TestPlayer();
      const effects = new Effects();
      const frameTimes: number[] = [];
      for (let step = 0; step < 900 && game.special === place; step++) {
        updateGame(game, testPlayer.play(game, FRAME), FRAME);
        effects.react(game.events);
        effects.update(game, FRAME);
        game.events = [];
        game.player.health = 1_000_000;
        if (step % 9 !== 0) continue;
        const start = performance.now();
        drawScene(screen, game, effects);
        frameTimes.push(performance.now() - start);
        expectFullPicture(screen);
      }
      times.push(`${place} ${typicalTime(frameTimes).toFixed(1)}`);
      expect(typicalTime(frameTimes), place).toBeLessThan(MAX_MILLISECONDS_PER_FRAME);
    }
    console.log(`ms per frame: ${times.join(", ")}`);
  }, 60_000);

  it("shows every kind of robot", () => {
    const kinds = Object.keys(ROBOT_COLORS) as RobotKind[];
    for (const kind of kinds) {
      const game = createGame(3);
      game.robots = [];
      const before = new Screen();
      drawScene(before, game, new Effects(true));

      const { player } = game;
      /* OFF is only there in the dark. */
      player.torchOn = kind !== "off";
      const position = {
        x: player.x + Math.cos(player.angle),
        y: player.y + Math.sin(player.angle),
      };
      /* The heap is made of what the player has broken, so it can't just be put somewhere. */
      if (kind === "heap") {
        createHeap(game, position);
        Object.assign(game.heap!, { phase: "crawling" });
      } else {
        const robot = createRobot(game, kind, position, "hunting");
        giveLife(robot);
        game.robots = [robot];
      }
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
