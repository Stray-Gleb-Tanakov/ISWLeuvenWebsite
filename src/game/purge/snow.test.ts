/* Finding the way through the snow. */

import { describe, expect, it } from "vitest";
import { createGame, updateGame } from "./game";
import { angleDifference, angleTo, castRay, distanceBetween, hasLineOfSight } from "./geometry";
import { PLAYER } from "./config";
import { floorAt, isSolid, isVoid, surfaceAt } from "./level";
import { distanceToPipe } from "./pipes";
import { createSnowLevel } from "./snowLevel";
import { snowmanPointsAt } from "./snowman";
import { sightDistance } from "./snowSight";
import { findGenerator, snowObjective } from "./snowPlaces";
import { enterSpecialFloor } from "./specialFloors";
import { terrainHeight } from "./terrain";
import { addRobot, FRAME, hold, press } from "./testRoom";
import { TestPlayer } from "./testPlayer";
import type { Game, GameEvent, Point } from "./types";
import { Voice } from "./voice";
import { blizzardStrength, eyeOpening } from "./weather";
import { whiteoutOf } from "./whiteout";
import { windAround, windTones } from "./windSound";
import { BUS, GENERATOR, ICE, SNOW_FLOOR, SNOWMAN } from "./specialConfig";

function enterSnow(seed = 7): Game {
  const game = createGame(seed, 1);
  enterSpecialFloor(game, "snow");
  game.events = [];
  return game;
}

/* Only the weather. */
function enterEmptySnow(seed = 7): Game {
  const game = enterSnow(seed);
  game.robots = [];
  game.snow!.bus.comesAt = Infinity;
  return game;
}

const happened = (game: Game, type: GameEvent["type"]) =>
  game.events.some((event) => event.type === type);
const placePlayer = (game: Game, { x, y }: Point) => {
  Object.assign(game.player, { x, y, z: floorAt(game.level, x, y), speedX: 0, speedY: 0 });
};

function startGenerator(game: Game) {
  placePlayer(game, findGenerator(game)!);
  for (let pull = 0; pull < GENERATOR.pulls; pull++) {
    press(game, { use: true });
    hold(game, {}, GENERATOR.pullPause + 0.1);
  }
}

describe("the snowy hills", () => {
  it("have a way to every place", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { level, heaters, lamps, start, exit, generator } = createSnowLevel(seed);
      expect(heaters).toHaveLength(5);
      expect(lamps.length).toBeGreaterThan(5);
      expect(level.surfaces.some((surface) => surface === "void")).toBe(false);
      expect(distanceBetween(start, exit)).toBeGreaterThan(45);
      expect(distanceBetween(generator, exit)).toBeGreaterThan(35);
    }
  });

  it("have slopes without steps", () => {
    const { level } = createSnowLevel(3);
    const terrain = level.terrain!;
    for (let x = 8; x < 88; x += 0.05) {
      const step = terrainHeight(terrain, x + 0.001, 30.3) - terrainHeight(terrain, x, 30.3);
      expect(Math.abs(step)).toBeLessThan(0.01);
    }
  });

  it("keep the player's feet on the ground, up and down", () => {
    const game = enterEmptySnow();
    let timeInAir = 0;
    for (let time = 0; time < 6; time += FRAME) {
      press(game, { forward: 1 });
      if (!game.player.isOnGround) timeInAir += FRAME;
      const ground = floorAt(game.level, game.player.x, game.player.y);
      expect(game.player.z).toBeGreaterThanOrEqual(ground - 0.01);
    }
    expect(timeInAir).toBeLessThan(0.3);
    expect(isVoid(game.level, game.player.x, game.player.y)).toBe(false);
  });

  it("hide things behind them", () => {
    const { level, start } = createSnowLevel(5);
    const eyes = { ...start, z: floorAt(level, start.x, start.y) + 0.6 };
    const downwards = castRay(level, eyes, 0, -0.5, 20);
    expect(downwards.surface).toBe("floor");
    expect(downwards.distance).toBeLessThan(6);
    const farAway = { x: 90, y: 48, z: floorAt(level, 90, 48) - 1 };
    expect(hasLineOfSight(level, eyes, farAway)).toBe(false);
  });

  it("can be slid down", () => {
    const game = enterEmptySnow();
    const { corners, width } = game.level.terrain!;
    /* One long slope. */
    corners.forEach((_, index) => {
      corners[index] = 60 - (index % (width + 1)) * 0.6;
    });
    placePlayer(game, { x: 20.5, y: 10.5 });
    game.player.angle = 0;
    hold(game, { forward: 1 }, 0.3);
    hold(game, { crouch: true }, 1.6);
    expect(game.player.speedX).toBeGreaterThan(6);
    expect(happened(game, "slides")).toBe(true);
  });
});

describe("finding the way in", () => {
  it("starts with a cold pipe, and three pulls on a cord later it leads to the courtyard", () => {
    const game = enterEmptySnow();
    expect(snowObjective(game)).toBe("find a way out of the snow");
    expect(game.liftPowered).toBe(false);
    startGenerator(game);
    expect(game.snow!.poweredAt).not.toBeNull();
    expect(snowObjective(game)).toBe("follow the warm pipe");
    expect(game.robots.length).toBeGreaterThan(3);

    game.robots = [];
    game.player.health = 1_000_000;
    hold(game, {}, game.snow!.lamps.length * GENERATOR.lampPause + 1);
    expect(game.snow!.lampsLit).toBe(game.snow!.lamps.length);
    expect(game.liftPowered).toBe(true);
    /* On foot, on the south side of the pipe, straight into the storm. */
    placePlayer(game, { x: game.exit.x + 0.5, y: game.exit.y + 1.3 });
    game.player.angle = 0;
    const sightBefore = sightDistance({ ...game, time: 0 });
    for (let time = 0; time < 12 && game.special === "snow"; time += FRAME) {
      game.robots = [];
      press(game, { forward: 1 });
      if (game.player.x > game.exit.x + 7) expect(whiteoutOf(game)).toBe(1);
    }
    expect(sightBefore).toBeGreaterThan(20);
    expect(game.special).toBe("panelki");
    /* No cut: still in the storm, next to the same side of the pipe, looking the same way. */
    expect(whiteoutOf(game)).toBeGreaterThan(0.9);
    expect(sightDistance(game)).toBeLessThan(6);
    expect(game.player.angle).toBeCloseTo(0, 5);
    expect(game.player.y - 38).toBeCloseTo(1.3, 0);
    expect(distanceToPipe(game.level, game.player)).toBeLessThan(2);
    hold(game, {}, 6);
    expect(whiteoutOf(game)).toBe(0);
  });

  it("doesn't let anybody through the storm along a cold pipe", () => {
    const game = enterEmptySnow();
    game.player.health = 1_000_000;
    placePlayer(game, { x: game.exit.x + 0.5, y: game.exit.y + 1.3 });
    game.player.angle = 0;
    hold(game, { forward: 1 }, 12);
    expect(game.special).toBe("snow");
    expect(game.snow!.cold).toBeGreaterThan(50);
    expect(happened(game, "placeFound")).toBe(true);
    expect(snowObjective(game)).toBe("the pipe is cold. find the boiler");
  });

  it("is warm next to a warm pipe, and nobody has to duck for it", () => {
    for (const seed of [3, 9, 21]) {
      const game = createGame(seed, 1);
      enterSpecialFloor(game, "snow");
      const { level } = game;
      expect(level.pipes.length).toBeGreaterThan(20);
      for (const { from, to, radius } of level.pipes) {
        for (const share of [0, 0.5, 1]) {
          const x = Math.min(level.width - 1.5, from.x + (to.x - from.x) * share);
          const y = from.y + (to.y - from.y) * share;
          if (isSolid(level, x, y)) continue;
          const room = from.z + (to.z - from.z) * share - radius - floorAt(level, x, y);
          expect(room).toBeGreaterThan(PLAYER.eyeHeight);
        }
      }
      game.robots = [];
      const middle = level.pipes[Math.floor(level.pipes.length / 2)].from;
      placePlayer(game, { x: middle.x, y: middle.y + 1 });
      game.snow!.cold = 50;
      hold(game, {}, 1);
      const whenCold = game.snow!.cold;
      game.snow!.poweredAt = game.time;
      hold(game, {}, 1);
      expect(game.snow!.cold).toBeLessThan(whenCold);
    }
  });

  it("tells the player what they found, once", () => {
    const game = enterEmptySnow();
    const busStop = game.snow!.places.find(({ id }) => id === "busStop")!;
    game.player.health = 1_000_000;
    placePlayer(game, busStop);
    hold(game, {}, GENERATOR.firstPlaceAfter + 0.1);
    expect(happened(game, "placeFound")).toBe(true);
    game.events = [];
    hold(game, {}, 1);
    expect(happened(game, "placeFound")).toBe(false);
  });

  it("has wind that always comes from the door", () => {
    const game = enterEmptySnow();
    const door = { x: game.exit.x + 0.5, y: game.exit.y + 0.5 };
    for (const place of game.snow!.places.filter(({ id }) => id !== "pipe")) {
      placePlayer(game, place);
      hold(game, {}, 0.5);
      const comesFrom = game.snow!.wind.angle + Math.PI;
      expect(angleDifference(comesFrom, angleTo(game.player, door))).toBeLessThan(0.5);
    }
    placePlayer(game, { x: door.x - 1.5, y: door.y });
    hold(game, {}, 0.1);
    expect(game.snow!.wind.strength).toBe(0);
  });

  it("has a snowman that only moves when nobody looks, and points the right way", () => {
    const game = enterEmptySnow();
    const { snowman } = game.snow!;
    game.player.health = 1_000_000;
    game.player.angle = angleTo(game.player, snowmanPointsAt(game)) + Math.PI;
    hold(game, {}, 20);
    expect(snowman.isPlaced).toBe(true);
    expect(distanceBetween(snowman, game.player)).toBeLessThan(SNOWMAN.distances[0] + 1);
    const goal = snowmanPointsAt(game);
    const distanceFromPlayer = distanceBetween(goal, game.player);
    expect(distanceBetween(goal, snowman)).toBeLessThan(distanceFromPlayer);

    game.player.angle = angleTo(game.player, snowman);
    const { x, y } = snowman;
    hold(game, {}, 4);
    expect(happened(game, "snowmanSeen")).toBe(true);
    expect(snowman).toMatchObject({ x, y });
  });

  it("is out of ISW-Chan's reach until the generator runs", () => {
    const game = enterEmptySnow();
    const voice = new Voice(() => 0);
    const gust = voice.react(game, { type: "windRises" });
    expect(gust).toMatch(/^\[you\]/);
    expect(voice.react(game, { type: "outOfAmmo", canReload: false })).toBeNull();
    const engine: GameEvent = { type: "cordPulled", starts: true };
    game.snow!.poweredAt = game.time;
    expect(voice.react(game, engine)).toMatch(/^\.\.\.hello/);
  });

  it("lets people slide off the stands of the pipe", () => {
    const game = enterEmptySnow();
    const post = game.level.posts[Math.floor(game.level.posts.length / 2)];
    for (let angle = 0; angle < 6.2; angle += 0.7) {
      placePlayer(game, { x: post.x - Math.cos(angle) * 1.2, y: post.y - Math.sin(angle) * 1.2 });
      game.player.angle = angle;
      let closest = Infinity;
      for (let time = 0; time < 3; time += FRAME) {
        press(game, { forward: 1 });
        closest = Math.min(closest, distanceBetween(game.player, post));
      }
      expect(closest).toBeGreaterThan(PLAYER.body.radius);
      const along = (game.player.x - post.x) * Math.cos(angle) + (game.player.y - post.y) * Math.sin(angle);
      expect(along, `stuck at ${angle}`).toBeGreaterThan(0.2);
    }
  });

  it("can be done by the test player", () => {
    const game = enterSnow(3);
    const testPlayer = new TestPlayer();
    for (let time = 0; time < 300 && game.special === "snow"; time += FRAME) {
      game.player.health = 100;
      updateGame(game, testPlayer.play(game, FRAME), FRAME);
      game.events = [];
    }
    expect(game.special).toBe("panelki");
  });
});

describe("the weather", () => {
  it("is cold, except next to a heater, and less cold out of the wind", () => {
    const coldAfter = (place: Point, seconds: number) => {
      const game = enterEmptySnow();
      placePlayer(game, place);
      hold(game, {}, seconds);
      return game.snow!.cold;
    };
    const game = enterEmptySnow();
    const heater = game.props.find((prop) => prop.kind === "heater")!;
    const inTheOpen = { x: heater.x + 5, y: heater.y + 4 };
    expect(coldAfter(inTheOpen, 20)).toBeGreaterThan(7);
    expect(coldAfter({ x: heater.x + 1, y: heater.y }, 5)).toBe(0);

    game.snow!.cold = 100;
    placePlayer(game, inTheOpen);
    hold(game, {}, 3);
    expect(game.player.health).toBeLessThan(100);
  });

  it("pushes the player back in a gust", () => {
    const walk = (startsAt: number) => {
      const game = enterEmptySnow();
      game.time = startsAt;
      game.level.terrain!.corners.fill(2);
      game.level.floors.fill(2);
      placePlayer(game, { x: 30.5, y: 20.5 });
      press(game, {});
      game.player.angle = game.snow!.wind.angle + Math.PI;
      game.snow!.shelter = 0;
      const from = { x: game.player.x, y: game.player.y };
      hold(game, { forward: 1 }, 1);
      return distanceBetween(from, game.player);
    };
    const calm = walk(SNOW_FLOOR.gustPause * 1.6);
    const gust = walk(SNOW_FLOOR.gustPause * 1.23);
    expect(gust).toBeLessThan(calm * 0.88);
  });

  it("howls higher and louder in a gust, and never leaves the range of hearing", () => {
    for (let time = 0; time < 60; time += 0.5) {
      const breeze = windTones(0.3, time);
      const storm = windTones(1, time);
      expect(storm.howl).toBeGreaterThan(breeze.howl);
      expect(storm.howlPitch).toBeGreaterThan(breeze.howlPitch);
      for (const pitch of [breeze.howlPitch, storm.howlPitch, storm.highHowlPitch]) {
        expect(pitch).toBeGreaterThan(80);
        expect(pitch).toBeLessThan(2500);
      }
    }
    const indoors = createGame(1);
    expect(windAround(indoors)).toBeNull();
  });

  it("has a moon that is mostly a moon", () => {
    let open = 0;
    const steps = 1000;
    for (let step = 0; step < steps; step++) {
      if (eyeOpening((step / steps) * SNOW_FLOOR.eyePause) > 0) open++;
      expect(blizzardStrength(step)).toBeLessThanOrEqual(1);
    }
    expect(open / steps).toBeGreaterThan(0.1);
    expect(open / steps).toBeLessThan(0.35);
  });
});

describe("the frozen lake", () => {
  function goToLake(): Game {
    const game = enterEmptySnow();
    placePlayer(game, { x: game.player.x, y: game.player.y });
    press(game, {});
    placePlayer(game, game.snow!.places.find(({ id }) => id === "lake")!);
    game.items = [];
    expect(surfaceAt(game.level, game.player.x, game.player.y)).toBe("ice");
    return game;
  }

  it("holds somebody who sneaks", () => {
    const game = goToLake();
    hold(game, { crouch: true, forward: 1 }, 2);
    expect(game.snow!.iceCrack).toBe(0);
  });

  it("cracks and breaks under somebody who doesn't", () => {
    const game = goToLake();
    const { cold } = game.snow!;
    hold(game, {}, 1 / ICE.crackStanding + 0.5);
    expect(happened(game, "iceCracks")).toBe(true);
    expect(happened(game, "iceBreaks")).toBe(true);
    expect(game.snow!.cold).toBeGreaterThan(cold + ICE.cold * 0.9);
    expect(surfaceAt(game.level, game.player.x, game.player.y)).not.toBe("ice");
    expect(game.player.health).toBeLessThan(100);
  });
});

describe("the bus", () => {
  it("passes by, shakes the ground, and leaves", () => {
    const game = enterEmptySnow();
    const { bus } = game.snow!;
    game.player.health = 1_000_000;
    bus.comesAt = game.time;
    let closest = Infinity;
    for (let time = 0; time < 60; time += FRAME) {
      press(game, {});
      if (bus.isHere) closest = Math.min(closest, distanceBetween(bus, game.player));
    }
    expect(happened(game, "busSteps")).toBe(true);
    expect(closest).toBeLessThan(BUS.beside + 1);
    expect(closest).toBeGreaterThan(BUS.beside * 0.6);
    expect(bus.isHere).toBe(false);
  });

  it("steps on whoever stands in the road", () => {
    const game = enterEmptySnow();
    const { bus } = game.snow!;
    const { x, y } = game.player;
    Object.assign(bus, { isHere: true, angle: 0, x: x - BUS.stride * 2, y: y - 1.4, distanceLeft: 40 });
    game.player.health = 1000;
    hold(game, {}, 9);
    expect(game.player.health).toBeLessThan(1000 - BUS.damage + 20);
  });
});

it("crawlers in the snow can jump, but not fly", () => {
  const game = enterEmptySnow();
  game.player.torchOn = false;
  const crawler = addRobot(game, "crawler", game.player.x + 2, game.player.y, {
    stunTime: 0,
    cooldown: 0,
  });
  let highest = 0;
  for (let time = 0; time < 12; time += FRAME) {
    game.player.health = 100;
    press(game, {});
    const ground = floorAt(game.level, crawler.x, crawler.y);
    highest = Math.max(highest, crawler.z - ground);
  }
  expect(highest).toBeGreaterThan(0.1);
  expect(highest).toBeLessThan(1);
});
