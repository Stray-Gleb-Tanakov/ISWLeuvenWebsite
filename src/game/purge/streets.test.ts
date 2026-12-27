/* The streets around the courtyard, falling over, the way home, and the shortcut. */

import { describe, expect, it } from "vitest";
import { sizeOfHouse } from "./blocks";
import { createCourtyard } from "./courtyard";
import { damagePlayer } from "./damage";
import { DYING_TIME, dyingView } from "./dying";
import { flatsOfStairwell, HOME as HOME_ADDRESS, NEXT_HOME } from "./flats";
import { createGame } from "./game";
import { countStepsTo, stepsAt } from "./geometry";
import { faceOf, paintHouseFront } from "./houseFront";
import { createIntern } from "./intern";
import { floorAt, isSolid } from "./level";
import { drawMap } from "./mapView";
import { HOME } from "./morning";
import { goInside } from "./panelki";
import { Screen } from "./screen";
import { closeEyes, rollScreen } from "./screenRoll";
import { findShortcut, takeShortcut } from "./shortcut";
import { enterSpecialFloor } from "./specialFloors";
import { distanceToRoad, laneCentre, laneDirection, STREETS, streetAt } from "./streets";
import { addRobot, createEmptyRoom, FRAME, hold, press } from "./testRoom";
import type { Game, GameEvent, Point } from "./types";
import { FLATS } from "./specialConfig";

const SOUTH_STREET = STREETS[1];

function enterCourtyard(seed = 7): Game {
  const game = createGame(seed, 1);
  enterSpecialFloor(game, "panelki");
  game.robots = [];
  game.events = [];
  return game;
}

const placePlayer = (game: Game, { x, y }: Point, angle = 0) => {
  Object.assign(game.player, { x, y, z: floorAt(game.level, x, y), angle, speedX: 0, speedY: 0 });
};
const happened = (game: Game, type: GameEvent["type"]) =>
  game.events.some((event) => event.type === type);

describe("the streets", () => {
  it("are flat, run to the edge of the map, and everybody drives on the right", () => {
    const { level } = createCourtyard(3);
    for (let x = 1; x < level.width - 1; x++) {
      expect(isSolid(level, x + 0.5, SOUTH_STREET.start + 2)).toBe(false);
      expect(floorAt(level, x + 0.5, SOUTH_STREET.start + 2)).toBeCloseTo(4, 1);
    }
    /* Whoever drives east has the south side, whoever drives north has the east side. */
    expect(laneDirection(STREETS[0], 1)).toBe(1);
    expect(laneDirection(STREETS[2], 1)).toBe(-1);
  });

  it("leave everything in the yard alone", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const { houses, corner, playground } = createCourtyard(seed);
      const places = [corner, playground, ...houses.flatMap(({ entrances }) => entrances)];
      for (const place of places) expect(distanceToRoad(place)).toBeGreaterThan(6);
    }
  });

  it("can be crossed on the pipe, with the cars under it", () => {
    for (const seed of [1, 2, 3]) {
      const game = createGame(seed, 1);
      enterSpecialFloor(game, "panelki");
      game.robots = [];
      const walkTo = (x: number, y: number) => {
        for (let time = 0; time < 8; time += FRAME) {
          if (Math.hypot(x - game.player.x, y - game.player.y) < 0.15) return;
          game.player.angle = Math.atan2(y - game.player.y, x - game.player.x);
          press(game, { forward: 1 });
        }
        throw new Error(`stuck at ${game.player.x}, ${game.player.y}`);
      };
      walkTo(8.5, 39);
      walkTo(9, 38);
      const { z } = game.player;
      walkTo(12.4, 38);
      expect(game.player.z).toBeCloseTo(z, 1);
      expect(z - floorAt(game.level, 12.4, 38)).toBeGreaterThan(2);
      /* Long enough for several cars. */
      let carsBelow = 0;
      for (let time = 0; time < 12; time += FRAME) {
        press(game, {});
        const isBelow = (car: Point) => Math.abs(car.x - 12.4) < 2 && Math.abs(car.y - 38) < 1;
        if (game.panelki!.cars.some(isBelow)) carsBelow++;
      }
      expect(carsBelow).toBeGreaterThan(0);
      expect(game.status).toBe("playing");
      walkTo(17, 38);
      walkTo(17, 32);
      expect(distanceToRoad(game.player)).toBeGreaterThan(0);
    }
  });

  it("have cars on them, also when nobody is there", () => {
    const game = enterCourtyard();
    hold(game, {}, 10);
    expect(game.panelki!.cars.length).toBeGreaterThan(1);
    expect(game.status).toBe("playing");
    for (const car of game.panelki!.cars) expect(streetAt(car)).not.toBeNull();
  });

  it("kill whoever stands on them, whatever their health is", () => {
    const game = enterCourtyard();
    placePlayer(game, { x: 56, y: laneCentre(SOUTH_STREET, 0) });
    Object.assign(game.player, { health: 1_000_000, plate: 100 });
    hold(game, {}, 2);
    expect(game.status).toBe("dead");
    expect(game.killer).toContain("car");
    expect(happened(game, "carHonks")).toBe(true);
    expect(game.bodyFall!.isThrown).toBe(true);
    const { x } = game.player;
    hold(game, {}, 1);
    /* It drives west on this side, and so does the player. */
    expect(game.player.x).toBeLessThan(x - 1);
  });

  it("can be crossed by somebody who doesn't stop", () => {
    let survived = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const game = enterCourtyard(seed);
      game.panelki!.nextCarAt = STREETS.map(() => Infinity);
      placePlayer(game, { x: 56, y: SOUTH_STREET.start - 2 }, Math.PI / 2);
      hold(game, { forward: 1, run: true }, 2.8);
      const isAcross = game.player.y > SOUTH_STREET.start + 5;
      if (game.status === "playing" && isAcross) survived++;
    }
    expect(survived).toBe(10);
  });

  it("hit robots too", () => {
    const game = enterCourtyard();
    placePlayer(game, { x: 56, y: 50 });
    const robot = addRobot(game, "plow", 40, laneCentre(SOUTH_STREET, 1));
    game.panelki!.nextCarAt = STREETS.map(() => Infinity);
    const car = { street: 1, lane: 1, direction: 1 as const, color: 0, hasPassed: false, hasHonked: false };
    game.panelki!.cars = [{ ...car, x: 20, y: laneCentre(SOUTH_STREET, 1) }];
    hold(game, {}, 1.2);
    expect(robot.health).toBeLessThanOrEqual(0);
    expect(game.events).toContainEqual(expect.objectContaining({ type: "robotKilled", method: "car" }));
  });

  it("aren't crossed by the Intern on its own", () => {
    const game = enterCourtyard();
    placePlayer(game, { x: 56, y: SOUTH_STREET.start + 6.5 });
    game.panelki!.nextCarAt = STREETS.map(() => Infinity);
    game.intern = createIntern(game, { x: 56, y: SOUTH_STREET.start - 2 });
    for (let time = 0; time < 2.5; time += FRAME) {
      press(game, {});
      if (game.intern) expect(streetAt(game.intern)).toBeNull();
    }
    expect(game.intern).not.toBeNull();
  });

  it("have a kiosk on the other side that can be walked to", () => {
    const game = enterCourtyard();
    const { kiosk } = createCourtyard(game.levelSeed);
    const steps = countStepsTo(game.level, kiosk);
    expect(stepsAt(game.level, steps, game.player)).toBeGreaterThan(0);
    const loot = game.items.filter((item) => Math.abs(item.y - kiosk.y) < 1);
    expect(loot.length).toBeGreaterThanOrEqual(5);
  });
});

describe("dying", () => {
  function die(side: 1 | -1): Game {
    const game = createEmptyRoom();
    /* The player looks east, so south is on their right. */
    damagePlayer(game, 1000, { x: game.player.x, y: game.player.y + side }, "a test");
    return game;
  }

  it("means falling over, away from whoever did it", () => {
    const fromTheRight = die(1);
    const fromTheLeft = die(-1);
    for (const game of [fromTheRight, fromTheLeft]) {
      expect(game.status).toBe("dead");
      expect(dyingView(game, false)).toMatchObject({ roll: expect.closeTo(0), eyelids: 0 });
      hold(game, {}, 1.1);
      expect(happened(game, "bodyFalls")).toBe(true);
      expect(dyingView(game, false)!.eyeHeight).toBeLessThan(0.2);
    }
    expect(dyingView(fromTheRight, false)!.roll).toBeLessThan(-1);
    expect(dyingView(fromTheLeft, false)!.roll).toBeGreaterThan(1);
  });

  it("ends with closed eyes, just before the end screen", () => {
    const game = die(1);
    hold(game, {}, DYING_TIME - 0.1);
    expect(dyingView(game, false)!.eyelids).toBeCloseTo(1, 1);
  });

  it("doesn't turn the picture for somebody who wants less movement", () => {
    const game = die(1);
    hold(game, {}, 1.1);
    const view = dyingView(game, true)!;
    expect(view.roll).toBe(0);
    expect(view.eyeHeight).toBeLessThan(0.2);
  });

  it("doesn't stop the robots, but they can't hurt anybody any more", () => {
    const game = createEmptyRoom();
    const robot = addRobot(game, "sweeper", 12, 5.5, { stunTime: 0 });
    damagePlayer(game, 1000, robot, "a test");
    const { damageTaken } = game;
    hold(game, {}, 2.5);
    expect(robot.x).toBeLessThan(11);
    expect(game.damageTaken).toBe(damageTaken);
    expect(game.events.filter((event) => event.type === "playerDied")).toHaveLength(1);
  });

  it("covers the whole screen, turned or not", () => {
    const screen = new Screen();
    screen.ink.fill(0xffffffff);
    rollScreen(screen, 1.3);
    expect(screen.ink.every((ink) => ink !== 0)).toBe(true);
    const middle = 58 * 300 + 150;
    expect(screen.ink[middle]).toBe(0xffffffff);
    closeEyes(screen, 1);
    expect(screen.ink.every((ink) => ink !== 0xffffffff)).toBe(true);
  });
});

describe("the way home", () => {
  function enterMorning(isNewHere = false): Game {
    const lastEnding = isNewHere ? { ending: "alone" as const, hadIntern: false } : null;
    const game = createGame(5, 0, "curious", null, lastEnding);
    enterSpecialFloor(game, "morning");
    return game;
  }

  it("leads to the same house as in the storm, with the light on", () => {
    const { estate } = enterMorning().morning!;
    const [house] = estate.houses;
    expect(house.number).toBe(HOME_ADDRESS.house);
    expect(house.entrances[HOME_ADDRESS.entrance].y).toBe(HOME.y);

    /* The window of the kitchen: right of the door, third floor. */
    const { y } = house.entrances[HOME_ADDRESS.entrance];
    const tile = { x: house.left, y: Math.floor(y) + 3 };
    const face = faceOf(estate, tile, { x: 1, y: 0 }, false);
    expect(face.isFront).toBe(true);
    const belowTop = (FLATS.floors - 1 - HOME_ADDRESS.storey + 0.4) * FLATS.floorHeight;
    expect(paintHouseFront(estate, face, 0.52, belowTop, 20).glows).toBe(true);
    const lit = estate.flats.filter((flat) => flat.isLit);
    expect(lit).toHaveLength(2);
  });

  it("has houses that stand on the map and next to each other, and a way to the front door", () => {
    for (const isNewHere of [false, true]) {
      const { level, morning, player } = enterMorning(isNewHere);
      const { houses } = morning!.estate;
      const taken = new Set<string>();
      for (const house of houses) {
        const { width, depth } = sizeOfHouse(house);
        expect(house.left + width).toBeLessThan(level.width);
        expect(house.top + depth).toBeLessThan(level.height);
        for (let index = 0; index < width * depth; index++) {
          const tile = `${house.left + (index % width)},${house.top + Math.floor(index / width)}`;
          expect(taken.has(tile)).toBe(false);
          taken.add(tile);
        }
      }
      expect(stepsAt(level, countStepsTo(level, HOME), player)).toBeGreaterThan(20);
    }
  });

  it("leads somewhere else for whoever comes after", () => {
    const [house] = enterMorning(true).morning!.estate.houses;
    expect(house.number).toBe(NEXT_HOME.house);
    expect(house.number).not.toBe(HOME_ADDRESS.house);
  });
});

describe("the map on the stairs", () => {
  it("shows the house, and which doors have been tried", () => {
    const game = enterCourtyard();
    goInside(game, 7);
    const drawn = () => {
      const screen = new Screen();
      drawMap(screen, game);
      return screen;
    };
    const before = drawn();
    const [flat] = flatsOfStairwell(game.panelki!, 7).filter(({ isLit }) => !isLit);
    flat.nextStep = 1;
    expect(drawn().ink).not.toEqual(before.ink);
  });
});

describe("the shortcut", () => {
  it("only works on the developer's own computer", () => {
    const search = "?distinct&start=panelki";
    expect(findShortcut({ hostname: "localhost", search })).toBe("panelki");
    expect(findShortcut({ hostname: "iswleuven.be", search })).toBeNull();
    expect(findShortcut({ hostname: "localhost", search: "?distinct" })).toBeNull();
  });

  it("goes to every place, and nowhere if there is no such place", () => {
    const placeAfter = (place: string) => {
      const game = createGame(3);
      takeShortcut(game, place);
      return [game.floor, game.special];
    };
    expect(placeAfter("panelki")).toEqual([1, "panelki"]);
    expect(placeAfter("archive")).toEqual([4, "archive"]);
    expect(placeAfter("3")).toEqual([2, null]);
    expect(placeAfter("the moon")).toEqual([0, null]);
  });
});
