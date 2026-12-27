/* The courtyard with the apartment blocks: who lives where, knocking, and finding the key. */

import { describe, expect, it } from "vitest";
import { cageMiddle, footOfStairs, stairDoor } from "./basement";
import { placeOfThing, thingIn } from "./basementThings";
import { FRONT_ANGLES, isLengthways, SECTION_WIDTH } from "./blocks";
import { createCourtyard } from "./courtyard";
import { createFlats, findFlat, flatAt, flatsOfStairwell, hasRoom, HOME, stairwellOf } from "./flats";
import { letSomebodyOpen } from "./hosts";
import { createGame, updateGame } from "./game";
import { castRay, countStepsTo, createRandom, hasLineOfSight, stepsAt } from "./geometry";
import { faceOf, paintHouseFront } from "./houseFront";
import { flatInReach } from "./knocking";
import { floorAt, isSolid } from "./level";
import {
  basementBelow,
  canGoDownstairs,
  canGoOutside,
  goDownstairs,
  goInside,
  goOutside,
  goUpstairs,
  panelkiObjective,
  stairwellInReach,
} from "./panelki";
import { chestOf } from "./player";
import { robotCentre } from "./robotBody";
import { heardFrom } from "./seam";
import { snowmanPointsAt } from "./snowman";
import { createRobot } from "./spawn";
import { enterSpecialFloor } from "./specialFloors";
import {
  BASEMENT_DOOR,
  doorFront,
  FRONT_DOOR_INSIDE,
  HALL,
  intoFlat,
  landingMiddle,
  LAYER_DISTANCE,
  layerTop,
  placeInKitchen,
  STOREY_HEIGHT,
  storeyOfRow,
} from "./stairwell";
import { TestPlayer } from "./testPlayer";
import { aimAndFire, FRAME, hold, press, swing, THROUGH_THE_DOOR } from "./testRoom";
import type { Flat, FlatKind, Game, GameEvent, Point } from "./types";
import { Voice } from "./voice";
import { FLATS, HOUSE_SCALE, PANELKI } from "./specialConfig";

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
  const into = intoFlat(flat);
  placePlayer(game, placeInKitchen(flat, -1.75, 0), Math.atan2(into.y, into.x));
}

function knockAt(game: Game, flat: Flat, seconds: number) {
  goToDoor(game, flat);
  game.events = [];
  press(game, { use: true });
  hold(game, {}, seconds);
}

/* Somebody who opens, after two others didn't. */
function findHost(game: Game): Flat {
  const [first, second, third] = flatsWith(game, "talks").filter(({ neighbour }) => neighbour !== "soup");
  first.nextStep = 1;
  second.nextStep = 1;
  letSomebodyOpen(game.panelki!, stairwellOf(third));
  return flatsWith(game, "kitchen")[0];
}

const STAIRWELLS = PANELKI.houses * PANELKI.entrances;
const flatsWith = (game: Game, kind: FlatKind) =>
  game.panelki!.flats.filter((flat) => flat.kind === kind);

describe("the courtyard", () => {
  it("has a way to every front door", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { level, houses, start, playground } = createCourtyard(seed);
      const steps = countStepsTo(level, start);
      const places = [playground, ...houses.flatMap(({ entrances }) => entrances)];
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
        /* The four kitchens, from left to right. */
        [-3, -2, 2, 3].forEach((fromDoor, side) => {
          const tile = {
            x: Math.floor(place.x + direction.x + right.x * fromDoor),
            y: Math.floor(place.y + direction.y + right.y * fromDoor),
          };
          const face = faceOf(panelki!, tile, direction, isNorthOrSouth);
          const column = entrance * SECTION_WIDTH + 4 + fromDoor;
          expect(face).toEqual({ house: index, isFront: true, isBack: false, column });
          for (let storey = 0; storey < PANELKI.storeys; storey++) {
            const flat = flatAt(panelki!, stairwellOf({ house: index, entrance }), storey, side);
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
    expect(voice.react(game, { type: "outOfAmmo", canReload: false })).toBeNull();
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
      const soup = flats.find((flat) => flat.neighbour === "soup")!;
      expect([stairwellOf(soup), soup.storey]).toEqual([stairwellOf(home), 1]);
      const wrongDoor = flats.find((flat) => flat.neighbour === "wrongDoor")!;
      expect(wrongDoor.house).not.toBe(home.house);
      expect(wrongDoor.script.join()).toContain(`house ${home.house + 1}`);

      /* Who opens is decided later, see hosts.test.ts. */
      expect(flats.some((flat) => flat.kind === "kitchen")).toBe(false);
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
    for (const line of flats.flatMap((flat) => flat.script)) {
      expect(line.length).toBeLessThan(90);
    }
  });

  it("answer, tell a clue, and go to bed", () => {
    const game = enterCourtyard();
    const flat = flatsWith(game, "talks").find(({ neighbour }) => neighbour !== "soup")!;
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
    const flat = findHost(game);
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
      const top = landingMiddle(PANELKI.storeys - 1);
      expect(stepsAt(level, countStepsTo(level, top), HALL)).toBeGreaterThan(0);
      goOutside(game);
    }
  });

  it("have their floors above each other, and the stairs always turn the same way", () => {
    const game = enterCourtyard();
    goInside(game, 0);
    game.robots = [];
    const { player } = game;
    const start = landingMiddle(0);
    placePlayer(game, start);
    /* Where the player is in the house, seen from above. */
    const place = () => ({ x: player.x, y: player.y - layerTop(storeyOfRow(Math.floor(player.y))) });
    const walkTo = (x: number, y: number) => {
      for (let step = 0; step < 400; step++) {
        const { x: atX, y: atY } = place();
        if (Math.hypot(x - atX, y - atY) < 0.12) return;
        player.angle = Math.atan2(y - atY, x - atX);
        press(game, { forward: 1 });
      }
      throw new Error(`stuck at ${player.x}, ${player.y}, on the way to ${x}, ${y}`);
    };
    for (let storey = 1; storey <= 3; storey++) {
      /* South flight, corner, north flight, and back on the landing: left, left, left, left. */
      walkTo(8, 7.5);
      walkTo(11.5, 7.5);
      walkTo(11.5, 5.5);
      expect(player.z).toBeCloseTo((storey - 0.5) * STOREY_HEIGHT, 1);
      walkTo(8, 5.5);
      walkTo(start.x, start.y);
      expect(player.z).toBeCloseTo(storey * STOREY_HEIGHT, 5);
      expect(player.y).toBeCloseTo(start.y + storey * LAYER_DISTANCE, 0);
    }
    /* And down again, all the way. */
    for (let storey = 2; storey >= 0; storey--) {
      walkTo(8, 5.5);
      walkTo(11.5, 5.5);
      walkTo(11.5, 7.5);
      walkTo(8, 7.5);
      walkTo(start.x, start.y);
      expect(player.z).toBeCloseTo(storey * STOREY_HEIGHT, 5);
    }
  });

  it("let robots come up the stairs", () => {
    const game = enterCourtyard();
    goInside(game, 0);
    placePlayer(game, landingMiddle(3));
    game.player.health = 1_000_000;
    game.robots = [createRobot(game, "radiator", HALL, "hunting")];
    const [robot] = game.robots;
    for (let time = 0; time < 40 && storeyOfRow(Math.floor(robot.y)) < 3; time += FRAME) {
      robot.lostFor = 0;
      press(game, {});
    }
    expect(storeyOfRow(Math.floor(robot.y))).toBe(3);
    /* The second half of the last flight, and one hug. */
    hold(game, {}, 8);
    expect(game.player.health).toBeLessThan(1_000_000);
  });

  it("don't let anybody see or shoot through the floor", () => {
    const game = enterCourtyard();
    goInside(game, 0);
    const { level } = game;
    const corner = { x: 11.5, y: layerTop(1) + 6.5 };
    const from = { ...corner, z: floorAt(level, corner.x, corner.y) + 1 };
    /* Next to it on the map, but one storey lower. */
    const below = { x: 11.5, y: layerTop(1) + 5.5 };
    expect(hasLineOfSight(level, from, { ...below, z: floorAt(level, below.x, below.y) + 1 })).toBe(false);
    /* The way up is open: the ray comes out one layer further. */
    const up = castRay(level, from, -Math.PI / 2, 0);
    expect(storeyOfRow(up.tileY)).toBe(2);
  });

  it("let two of them fight on the half landing, although the seam is between them", () => {
    const game = enterCourtyard();
    goInside(game, 0);
    const { player, level } = game;
    const seamRow = layerTop(1) + 6;
    placePlayer(game, { x: 11.5, y: seamRow + 0.35 }, -Math.PI / 2);
    const beyond = { x: 11.5, y: seamRow + LAYER_DISTANCE - 0.35 };
    const robot = createRobot(game, "radiator", beyond, "hunting");
    game.robots = [robot];
    expect(robot.z).toBeCloseTo(player.z, 1);
    expect(hasLineOfSight(level, robotCentre(robot), chestOf(player))).toBe(true);

    const { health } = robot;
    robot.stunTime = 1;
    swing(game);
    expect(robot.health).toBeLessThan(health);

    const before = robot.health;
    player.weapon = "stapler";
    player.hands.loaded.staples = 6;
    Object.assign(robot, { ...beyond, z: player.z, pushX: 0, pushY: 0, stunTime: 9 });
    aimAndFire(game);
    expect(robot.health).toBeLessThan(before);

    /* And it can hug back. */
    Object.assign(robot, { ...beyond, z: player.z, health: 500, stunTime: 0, cooldown: 0, windup: 0 });
    player.health = 100;
    hold(game, {}, 1.2);
    expect(player.health).toBeLessThan(100);
  });

  it("carry the steps of a robot two floors up, but not five", () => {
    const game = enterCourtyard();
    goInside(game, 0);
    const { level } = game;
    const listener = landingMiddle(1);
    const distanceTo = (storey: number) => heardFrom(level, listener, landingMiddle(storey)).distance;
    expect(distanceTo(1)).toBe(0);
    expect(distanceTo(3)).toBeLessThan(9);
    expect(distanceTo(6)).toBeGreaterThan(9);
  });

  it("have furniture that nobody can walk through", () => {
    const game = enterCourtyard();
    const flat = findHost(game);
    knockAt(game, flat, 9);
    const table = game.props.find(({ kind, y }) => {
      return kind === "kitchenTable" && storeyOfRow(Math.floor(y)) === flat.storey;
    })!;
    const into = intoFlat(flat);
    placePlayer(game, placeInKitchen(flat, 0.6, -0.2), Math.atan2(into.y, into.x));
    hold(game, { forward: 1 }, 2);
    expect(Math.hypot(game.player.x - table.x, game.player.y - table.y)).toBeGreaterThan(0.45);
  });

  it("are entered and left with the use key, and stay as they were", () => {
    const game = enterCourtyard();
    placePlayer(game, game.panelki!.houses[2].entrances[1]);
    expect(stairwellInReach(game)).toBe(7);
    press(game, { use: true });
    expect(game.panelki!.stairwell).toBeNull();
    hold(game, {}, THROUGH_THE_DOOR);
    expect(game.panelki!.stairwell).toBe(7);
    expect(isSolid(game.level, game.player.x, game.player.y)).toBe(false);
    const { level } = game;
    game.items = [];
    press(game, {});
    placePlayer(game, FRONT_DOOR_INSIDE);
    expect(canGoOutside(game)).toBe(true);
    press(game, { use: true });
    hold(game, {}, THROUGH_THE_DOOR);
    expect(game.panelki!.stairwell).toBeNull();
    expect(game.items.length).toBeGreaterThan(0);
    goInside(game, 7);
    expect(game.level).toBe(level);
  });

  it("send somebody to look when there is too much noise", () => {
    const game = enterCourtyard();
    /* High enough up that they are still on the stairs when they are counted. */
    const empty = flatsWith(game, "nobody").filter((flat) => stairwellOf(flat) === 0 && flat.storey > 2);
    for (let knock = 0; knock < PANELKI.knocksPerVisit; knock++) knockAt(game, empty[knock], 3);
    game.player.health = 1000;
    hold(game, {}, PANELKI.visitorsAfter);
    expect(happened(game, "visitorsCome")).toBe(true);
    expect(game.robots).toHaveLength(PANELKI.visitors);
  });
});

describe("the basements", () => {
  function goDown(game: Game, house: number, entrance: number) {
    const { basement } = game.panelki!;
    if (basement !== null) goUpstairs(game, stairwellOf({ house: basement, entrance: 0 }));
    if (game.panelki!.stairwell !== null) goOutside(game);
    goInside(game, stairwellOf({ house, entrance }));
    goDownstairs(game, house, entrance);
    game.passage = null;
    game.robots = [];
    game.events = [];
  }

  it("connect the three entrances of a house, and stay as they were", () => {
    const game = enterCourtyard();
    goDown(game, 1, 0);
    const { level } = game;
    for (let entrance = 0; entrance < PANELKI.entrances; entrance++) {
      const steps = countStepsTo(level, footOfStairs(entrance));
      expect(stepsAt(level, steps, game.player)).toBeGreaterThanOrEqual(0);
      for (let cage = 0; cage < 4; cage++) {
        expect(stepsAt(level, steps, cageMiddle(entrance, cage))).toBeGreaterThan(0);
      }
    }
    game.items = [];
    placePlayer(game, stairDoor(2), -Math.PI / 2);
    press(game, { use: true });
    hold(game, {}, THROUGH_THE_DOOR);
    expect(game.panelki!.stairwell).toBe(stairwellOf({ house: 1, entrance: 2 }));
    expect(isSolid(game.level, game.player.x, game.player.y)).toBe(false);
    expect(game.player.size).toBe(HOUSE_SCALE);
    goDownstairs(game, 1, 2);
    expect(game.level).toBe(level);
    expect(game.items).toHaveLength(0);
    /* And out of the same front door that belongs to those stairs. */
    goUpstairs(game, stairwellOf({ house: 1, entrance: 2 }));
    goOutside(game);
    const door = game.panelki!.houses[1].entrances[2];
    expect(Math.hypot(game.player.x - door.x, game.player.y - door.y)).toBeLessThan(1);
  });

  it("are warm", () => {
    const game = enterCourtyard();
    goDown(game, 0, 1);
    game.snow!.cold = 60;
    hold(game, {}, 3);
    expect(game.snow!.cold).toBeLessThan(40);
  });

  it("each have one thing of their own, and the player's house has the suitcase", () => {
    const game = enterCourtyard();
    const things = game.panelki!.houses.map((_, house) => thingIn(house, game.levelSeed));
    expect(new Set(things).size).toBe(PANELKI.houses);
    expect(things[HOME.house]).toBe("suitcase");
    game.panelki!.houses.forEach((_, house) => {
      goDown(game, house, 0);
      expect(game.props.some(({ kind }) => kind === things[house])).toBe(true);
      placePlayer(game, { x: placeOfThing().x, y: placeOfThing().y - 0.9 }, Math.PI / 2);
      hold(game, {}, 0.1);
      expect(happened(game, "basementThingSeen")).toBe(true);
      press(game, { use: true });
      expect(happened(game, "basementThingUsed")).toBe(true);
    });
    /* She has nothing to say about any of it, but the player has. */
    const voice = new Voice(() => 0);
    const lines = things.map((id) => voice.react(game, { type: "basementThingSeen", id, isNewHere: false }));
    expect(new Set(lines).size).toBe(PANELKI.houses);
    for (const line of lines) expect(line).toMatch(/^\[you\]/);
    const stranger = voice.react(game, { type: "basementThingSeen", id: "suitcase", isNewHere: true });
    expect(stranger).not.toContain("my name");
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
    expect(game.props.some((prop) => prop.kind === "key")).toBe(false);
    knockAt(game, caretaker, 16);
    /* He only pushes it out under the door. */
    expect(caretaker.door).toBe("shut");
    expect(caretaker.isLit).toBe(false);
    expect(happened(game, "keyUnderDoor")).toBe(true);
    expect(game.props.filter((prop) => prop.kind === "key")).toHaveLength(1);
    press(game, { use: true });
    expect(happened(game, "keyFound")).toBe(true);
    /* Somebody comes up to see what that was. */
    game.player.health = 100_000;
    hold(game, {}, PANELKI.visitorsAfterKey + 0.2);
    expect(happened(game, "visitorsCome")).toBe(true);
    game.robots = [];

    placePlayer(game, BASEMENT_DOOR, -Math.PI / 2);
    press(game, { use: true });
    hold(game, {}, THROUGH_THE_DOOR);
    expect(game.panelki!.basement).toBe(caretaker.house);
    expect(game.robots.length).toBeGreaterThan(3);
    game.robots = [];
    const route = countStepsTo(game.level, { x: game.exit.x + 0.5, y: game.exit.y + 0.5 });
    expect(stepsAt(game.level, route, game.player)).toBeGreaterThan(10);
    placePlayer(game, { x: game.exit.x + 0.5, y: game.exit.y + 0.5 });
    hold(game, {}, THROUGH_THE_DOOR);
    expect(game.special).toBeNull();
    expect(game.floor).toBe(2);
  });

  it("isn't in the way of the neighbour next to the basement, and neither is the front door", () => {
    const game = enterCourtyard();
    goInside(game, 0);
    game.robots = [];
    const neighbour = flatAt(game.panelki!, 0, 0, 3);
    for (const x of [8.8, 9.2, 9.5]) {
      const place = { x, y: 5.7 };
      const lookAt = (target: Point) => Math.atan2(target.y - place.y, target.x - place.x);
      placePlayer(game, place, lookAt(doorFront(neighbour)));
      expect(canGoDownstairs(game) || canGoOutside(game), `at ${x}`).toBe(false);
      expect(flatInReach(game)).toBe(neighbour);
      placePlayer(game, place, lookAt(BASEMENT_DOOR));
      expect(canGoDownstairs(game), `at ${x}`).toBe(true);
    }
  });

  it("is needed for one basement only", () => {
    const game = enterCourtyard();
    const caretaker = findFlat(game.panelki!, "caretaker");
    for (let house = 0; house < PANELKI.houses; house++) {
      if (game.panelki!.stairwell !== null) goOutside(game);
      goInside(game, stairwellOf({ house, entrance: 1 }));
      expect(basementBelow(game) === null).toBe(house === caretaker.house);
    }
    goOutside(game);
    goInside(game, stairwellOf(caretaker));
    game.events = [];
    placePlayer(game, BASEMENT_DOOR, -Math.PI / 2);
    press(game, { use: true });
    hold(game, {}, THROUGH_THE_DOOR);
    expect(happened(game, "basementLocked")).toBe(true);
    expect(game.panelki!.basement).toBeNull();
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
