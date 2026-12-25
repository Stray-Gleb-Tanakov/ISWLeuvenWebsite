/* The courtyard with the apartment blocks: who lives where, knocking, and finding the key. */

import { describe, expect, it } from "vitest";
import { FRONT_ANGLES, isLengthways } from "./blocks";
import { createCourtyard } from "./courtyard";
import { createFlats, findFlat, flatAt, flatsOfStairwell, hasRoom, stairwellOf } from "./flats";
import { createGame, updateGame } from "./game";
import { countStepsTo, createRandom, stepsAt } from "./geometry";
import { faceOf, paintHouseFront } from "./houseFront";
import { floorAt, isSolid } from "./level";
import { canGoOutside, goInside, goOutside, stairwellInReach, panelkiObjective } from "./panelki";
import { snowmanPointsAt } from "./snowman";
import { enterSpecialFloor } from "./specialFloors";
import { doorFront, FRONT_DOOR_INSIDE, HALL, landingRow } from "./stairwell";
import { TestPlayer } from "./testPlayer";
import { FRAME, hold, press } from "./testRoom";
import type { Flat, FlatKind, Game, GameEvent, Point } from "./types";
import { Voice } from "./voice";
import { FLATS, PANELKI } from "./specialConfig";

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
const linesOf = (game: Game) =>
  game.events.flatMap((event) => (event.type === "doorAnswers" ? [event.line] : []));

/* Puts the player in front of the door, looking at it. */
function goToDoor(game: Game, flat: Flat) {
  const stairwell = stairwellOf(flat);
  if (game.panelki!.stairwell !== stairwell) {
    if (game.panelki!.stairwell !== null) goOutside(game);
    goInside(game, stairwell);
  }
  game.robots = [];
  const { x, y } = doorFront(flat);
  placePlayer(game, { x: x + 0.7, y }, Math.PI);
}

function knockAt(game: Game, flat: Flat, seconds: number) {
  goToDoor(game, flat);
  game.events = [];
  press(game, { use: true });
  hold(game, {}, seconds);
}

const STAIRWELLS = PANELKI.houses * PANELKI.entrances;
const flatsWith = (game: Game, kind: FlatKind) =>
  game.panelki!.flats.filter((flat): flat is Flat => flat?.kind === kind);

describe("the courtyard", () => {
  it("has a way to every front door and to the basement", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { level, houses, start, basement, playground } = createCourtyard(seed);
      const steps = countStepsTo(level, start);
      const places = [basement, playground, ...houses.flatMap(({ entrances }) => entrances)];
      for (const place of places) expect(stepsAt(level, steps, place)).toBeGreaterThan(0);
    }
  });

  it("shows a light in exactly the windows where somebody answers", () => {
    const { panelki } = enterCourtyard();
    panelki!.houses.forEach((house, index) => {
      const out = FRONT_ANGLES[house.front];
      const isNorthOrSouth = isLengthways(house.front);
      /* The way somebody looks who stands in front of it, and where their right hand is. */
      const direction = { x: -Math.round(Math.cos(out)), y: -Math.round(Math.sin(out)) };
      const right = { x: -direction.y, y: direction.x };
      house.entrances.forEach((place, entrance) => {
        /* The kitchens of the left, the middle and the right apartment. */
        [-2, 0, 2].forEach((fromDoor, side) => {
          const tile = {
            x: Math.floor(place.x + direction.x + right.x * fromDoor),
            y: Math.floor(place.y + direction.y + right.y * fromDoor),
          };
          const face = faceOf(panelki!, tile, direction, isNorthOrSouth);
          const column = entrance * 7 + 3 + fromDoor;
          expect(face).toEqual({ house: index, isFront: true, isBack: false, column });
          for (let storey = 0; storey < PANELKI.storeys; storey++) {
            const flat = flatAt(panelki!, stairwellOf({ house: index, entrance }), storey, side);
            if (!flat) continue;
            const belowTop = (FLATS.floors - 1 - storey + 0.4) * FLATS.floorHeight;
            const paint = paintHouseFront(panelki!, face, 0.52, belowTop, 20);
            expect(paint.glows).toBe(flat.isLit);
          }
        });
      });
    });
  });

  it("is out of ISW-Chan's reach", () => {
    const game = enterCourtyard();
    const voice = new Voice(() => 0);
    expect(voice.react(game, { type: "outOfAmmo" })).toBeNull();
    const knocked: GameEvent = { type: "doorAnswers", line: "[behind the door] hi", x: 0, y: 0 };
    expect(voice.react(game, knocked)).toBe("[behind the door] hi");
  });
});

describe("the neighbours", () => {
  it("live in different places every time, but everybody important is there", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const flats = createFlats(createRandom(seed), { isNewHere: false });
      const caretaker = findFlat({ flats }, "caretaker");
      const home = findFlat({ flats }, "home");
      expect(home.storey).toBe(2);
      expect(caretaker.house).not.toBe(home.house);
      const soup = flats.find((flat) => flat?.neighbour === "soup")!;
      expect([stairwellOf(soup), soup.storey]).toEqual([stairwellOf(home), 1]);
      const wrongDoor = flats.find((flat) => flat?.neighbour === "wrongDoor")!;
      expect(wrongDoor.house).not.toBe(home.house);
      expect(wrongDoor.script.join()).toContain(`house ${home.house + 1}`);

      for (let house = 0; house < PANELKI.houses; house++) {
        const kitchens = flats.filter((flat) => flat?.house === house && flat.kind === "kitchen");
        expect(kitchens).toHaveLength(1);
      }
      for (let stairwell = 0; stairwell < STAIRWELLS; stairwell++) {
        const onStairs = flatsOfStairwell({ flats }, stairwell);
        expect(onStairs.some((flat) => flat.isLit)).toBe(true);
        for (let storey = 0; storey < PANELKI.storeys; storey++) {
          const rooms = onStairs.filter((flat) => flat.storey === storey && hasRoom(flat));
          expect(rooms.length).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it("never say anything too long for the screen", () => {
    const flats = createFlats(createRandom(3), { isNewHere: false });
    for (const line of flats.flatMap((flat) => flat?.script ?? [])) {
      expect(line.length).toBeLessThan(90);
    }
  });

  it("answer, tell a clue, and go to bed", () => {
    const game = enterCourtyard();
    const flat = flatsWith(game, "talks")[0];
    knockAt(game, flat, 22);
    expect(happened(game, "knocks")).toBe(true);
    const lines = linesOf(game);
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(lines.every((line) => line.startsWith("[behind the door]"))).toBe(true);
    expect(lines.at(-1)).toMatch(/basement|caretaker/);
    expect(flat.isLit).toBe(false);
    const { house } = findFlat(game.panelki!, "caretaker");
    expect(panelkiObjective(game)).toBe(`key: house ${house + 1}`);
  });

  it("stop talking when the player walks away, and go on later", () => {
    const game = enterCourtyard();
    const flat = flatsWith(game, "talks")[0];
    knockAt(game, flat, PANELKI.answersAfter + 0.2);
    expect(linesOf(game)).toHaveLength(1);
    placePlayer(game, HALL);
    hold(game, {}, 6);
    expect(linesOf(game)).toHaveLength(1);
    expect(flat.isLit).toBe(true);
    knockAt(game, flat, PANELKI.answersAfter + 0.2);
    expect(linesOf(game)[0]).not.toContain(flat.script[0]);
  });

  it("let the player in, where it's warm", () => {
    const game = enterCourtyard();
    const flat = flatsWith(game, "kitchen")[0];
    knockAt(game, flat, 9);
    expect(flat.door).toBe("open");
    game.snow!.cold = 90;
    game.events = [];
    hold(game, { forward: 1 }, 0.9);
    hold(game, {}, 4);
    expect(game.snow!.cold).toBeLessThan(10);
    expect(linesOf(game)[0]).toMatch(/^\[next room\]/);
  });

  it("aren't always people", () => {
    const game = enterCourtyard();
    const flat = flatsWith(game, "robots")[0];
    expect(flat.isLit).toBe(false);
    knockAt(game, flat, PANELKI.silence * 2 + PANELKI.doorOpensIn + 0.15);
    expect(game.events).toContainEqual(expect.objectContaining({ type: "flatOpens", isDark: true }));
    expect(game.robots.length).toBeGreaterThan(0);
    expect(game.robots.every((robot) => robot.awareness === "hunting")).toBe(true);
  });

  it("don't open the player's own door", () => {
    const game = enterCourtyard();
    const home = findFlat(game.panelki!, "home");
    knockAt(game, home, 9);
    expect(happened(game, "ownDoorSeen")).toBe(true);
    expect(happened(game, "cupsPutDown")).toBe(true);
    expect(linesOf(game)).toEqual(["[behind the door] you're early."]);
    knockAt(game, home, 9);
    knockAt(game, home, 9);
    expect(home.door).toBe("shut");
    expect(home.isLit).toBe(true);
  });

  it("aren't home there after New Year's Eve", () => {
    const game = createGame(7, 1, "curious", null, { ending: "alone", hadIntern: false });
    enterSpecialFloor(game, "panelki");
    const home = findFlat(game.panelki!, "home");
    expect(home.isLit).toBe(false);
    game.robots = [];
    knockAt(game, home, 5);
    expect(linesOf(game)).toEqual([]);
    expect(happened(game, "nobodyAnswers")).toBe(true);
  });
});

describe("the houses", () => {
  it("can be climbed to the top and down again", () => {
    const game = enterCourtyard();
    for (let stairwell = 0; stairwell < STAIRWELLS; stairwell++) {
      goInside(game, stairwell);
      const { level } = game;
      const steps = countStepsTo(level, FRONT_DOOR_INSIDE);
      for (const flat of flatsOfStairwell(game.panelki!, stairwell)) {
        expect(stepsAt(level, steps, doorFront(flat))).toBeGreaterThan(0);
      }
      const top = { x: 9.5, y: landingRow(PANELKI.storeys - 1) + 2.5 };
      expect(stepsAt(level, countStepsTo(level, top), HALL)).toBeGreaterThan(0);
      goOutside(game);
    }
  });

  it("are entered and left with the use key, and stay as they were", () => {
    const game = enterCourtyard();
    placePlayer(game, game.panelki!.houses[2].entrances[1]);
    expect(stairwellInReach(game)).toBe(7);
    press(game, { use: true });
    expect(game.panelki!.stairwell).toBe(7);
    expect(isSolid(game.level, game.player.x, game.player.y)).toBe(false);
    const { level } = game;
    game.items = [];
    press(game, {});
    placePlayer(game, FRONT_DOOR_INSIDE);
    expect(canGoOutside(game)).toBe(true);
    press(game, { use: true });
    expect(game.panelki!.stairwell).toBeNull();
    expect(game.items.length).toBeGreaterThan(0);
    goInside(game, 7);
    expect(game.level).toBe(level);
  });

  it("send somebody to look when there is too much noise", () => {
    const game = enterCourtyard();
    const empty = flatsWith(game, "nobody").filter((flat) => stairwellOf(flat) === 0);
    for (let knock = 0; knock < PANELKI.knocksPerVisit; knock++) knockAt(game, empty[knock], 3);
    game.player.health = 1000;
    hold(game, {}, PANELKI.visitorsAfter);
    expect(happened(game, "visitorsCome")).toBe(true);
    expect(game.robots).toHaveLength(PANELKI.visitors);
  });
});

describe("the key", () => {
  it("opens the basement", () => {
    const game = enterCourtyard();
    const caretaker = findFlat(game.panelki!, "caretaker");
    const { entrances } = game.panelki!.houses[caretaker.house];
    expect(snowmanPointsAt(game)).toEqual(entrances[caretaker.entrance]);
    knockAt(game, caretaker, 6);
    expect(caretaker.door).toBe("shut");
    knockAt(game, caretaker, 9);
    expect(caretaker.door).toBe("open");

    const key = game.props.find((prop) => prop.kind === "key")!;
    placePlayer(game, { x: key.x + 0.9, y: key.y }, Math.PI);
    press(game, { use: true });
    expect(happened(game, "keyFound")).toBe(true);
    expect(game.liftPowered).toBe(false);
    goOutside(game);
    expect(game.liftPowered).toBe(true);
    expect(game.robots.length).toBeGreaterThan(3);
    game.robots = [];
    placePlayer(game, { x: game.exit.x + 0.5, y: game.exit.y + 0.5 });
    hold(game, {}, 0.2);
    expect(game.special).toBeNull();
    expect(game.floor).toBe(2);
  });

  it("can be found by the test player", () => {
    for (const seed of [2, 3, 11]) {
      const game = createGame(seed, 1);
      enterSpecialFloor(game, "panelki");
      const testPlayer = new TestPlayer();
      let time = 0;
      for (; time < 700 && game.special === "panelki"; time += FRAME) {
        game.player.health = 100;
        updateGame(game, testPlayer.play(game, FRAME), FRAME);
        game.events = [];
      }
      expect(game.special, `seed ${seed}`).toBeNull();
      expect(game.floor).toBe(2);
      console.log(`seed ${seed}: ${Math.round(time)} s, ${game.kills} robots`);
    }
  });

  it("leads to a floor with some snow on it", () => {
    const { level } = createGame(5, 2);
    expect(level.surfaces.filter((surface) => surface === "snow").length).toBeGreaterThan(10);
  });
});
