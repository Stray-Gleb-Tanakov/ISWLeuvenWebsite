/* The robots that only live where it's cold. */

import { describe, expect, it } from "vitest";
import { FLOORS } from "./config";
import { damageRobot } from "./damage";
import { createGame } from "./game";
import { isWarmHere } from "./indoors";
import { floorAt, setTile } from "./level";
import { goInside } from "./panelki";
import { robotSprite } from "./sceneSprites";
import { createSnow } from "./snowLevel";
import { isUnderSnow } from "./snowRobots";
import { createRobot } from "./spawn";
import { enterSpecialFloor } from "./specialFloors";
import { falseRadiatorSpot } from "./stairwell";
import { PROP_SPRITES } from "./sprites";
import { addRobot, createEmptyRoom, hold } from "./testRoom";
import { furnitureOnTheWalls } from "./wallFurniture";
import type { Game, GameEvent, Robot, RobotKind } from "./types";

const WINTER_ROBOTS: RobotKind[] = ["auger", "plow", "caller", "kettle", "radiator"];

/* An empty room where it can be cold. The weather itself stands still in here. */
function createColdRoom(cold = 50): Game {
  const game = createEmptyRoom();
  game.snow = createSnow(game, [], []);
  game.snow.cold = cold;
  game.player.health = 1000;
  return game;
}

const happened = (game: Game, type: GameEvent["type"]) =>
  game.events.some((event) => event.type === type);
const awake = { stunTime: 0, cooldown: 0 };

function hit(game: Game, robot: Robot, from: { x: number; y: number }, damage = 20): number {
  const before = robot.health;
  damageRobot(game, robot, damage, "blade", from);
  return before - robot.health;
}

describe("robots in the cold", () => {
  it("aren't the ones from the office", () => {
    const outside: SpecialKinds = { snow: kindsIn("snow"), panelki: kindsIn("panelki") };
    /* Two of the server racks in the snow were always robots. */
    expect(outside.snow.filter((kind) => kind !== "walker").every(isWinterRobot)).toBe(true);
    expect(outside.panelki.length).toBeGreaterThan(0);
    expect(outside.panelki.every(isWinterRobot)).toBe(true);
  });

  it("don't come into the office either", () => {
    const kinds = FLOORS.flatMap((floor) => Object.keys(floor.robots) as RobotKind[]);
    expect(kinds.some(isWinterRobot)).toBe(false);
  });
});

type SpecialKinds = Record<"snow" | "panelki", RobotKind[]>;
const isWinterRobot = (kind: RobotKind) => WINTER_ROBOTS.includes(kind);

/* Everybody who can be met there, also on the stairs. */
function kindsIn(special: "snow" | "panelki"): RobotKind[] {
  const kinds: RobotKind[] = [];
  for (let seed = 1; seed <= 4; seed++) {
    const game = createGame(seed, 1);
    enterSpecialFloor(game, special);
    kinds.push(...game.robots.map((robot) => robot.kind));
    if (special === "snow") continue;
    goInside(game, seed);
    kinds.push(...game.robots.map((robot) => robot.kind));
  }
  return kinds;
}

describe("a Cold Caller", () => {
  it("makes the player colder, and doesn't hurt them", () => {
    const game = createColdRoom(20);
    addRobot(game, "caller", 9.5, 5.5, awake);
    hold(game, {}, 2.6);
    expect(happened(game, "callerSpeaks")).toBe(true);
    expect(game.snow!.cold).toBeGreaterThan(45);
    expect(game.player.health).toBe(1000);
  });

  it("can't reach anybody behind a wall", () => {
    const game = createColdRoom(20);
    const caller = addRobot(game, "caller", 9.5, 5.5, awake);
    hold(game, {}, 0.3);
    expect(caller.shotsLeft).toBeGreaterThan(0);
    for (let y = 1; y < 10; y++) setTile(game.level, 7, y, "#");
    hold(game, {}, 2);
    expect(game.snow!.cold).toBe(20);
  });
});

describe("a Kettle", () => {
  it("whistles, and boils over: that hurts, and it's warm", () => {
    const game = createColdRoom(80);
    const kettle = addRobot(game, "kettle", 7.5, 5.5, awake);
    hold(game, {}, 0.6);
    expect(happened(game, "kettleWhistles")).toBe(true);
    expect(kettle.health).toBeGreaterThan(0);
    hold(game, {}, 1);
    expect(kettle.health).toBeLessThanOrEqual(0);
    expect(game.player.health).toBeLessThan(1000);
    expect(game.snow!.cold).toBeLessThan(40);
  });

  it("is only warm when the player breaks it", () => {
    const game = createColdRoom(80);
    const kettle = addRobot(game, "kettle", 6.8, 5.5);
    hit(game, kettle, game.player, 500);
    expect(game.player.health).toBe(1000);
    expect(game.snow!.cold).toBeLessThan(40);
  });
});

describe("a Radiator", () => {
  it("looks exactly like a real one, and is just as warm", () => {
    const game = createColdRoom();
    const radiator = addRobot(game, "radiator", 7, 5.5, { awareness: "asleep" });
    expect(isWarmHere(game)).toBe(true);
    const robot = robotSprite(game, radiator);
    const real = PROP_SPRITES.radiator;
    expect(robot.rows.slice(-real.frames[0].length)).toEqual(real.frames[0]);
    expect(robot.color).toEqual(real.color);
    /* In a stairwell it hangs on the wall, like the others. */
    const house = createGame(3, 1);
    enterSpecialFloor(house, "panelki");
    goInside(house, 1);
    house.robots = [];
    const before = furnitureOnTheWalls(house).length;
    const spot = falseRadiatorSpot(2)!;
    house.robots = [createRobot(house, "radiator", spot, "asleep")];
    expect(furnitureOnTheWalls(house)).toHaveLength(before + 1);
    house.robots[0].awareness = "hunting";
    expect(furnitureOnTheWalls(house)).toHaveLength(before);
  });

  it("stands up after a while, and wants a hug", () => {
    const game = createColdRoom(90);
    const radiator = addRobot(game, "radiator", 6.1, 5.5, { ...awake, awareness: "asleep" });
    hold(game, {}, 0.8);
    expect(radiator.awareness).toBe("asleep");
    hold(game, {}, 2.5);
    expect(radiator.awareness).toBe("hunting");
    expect(game.player.health).toBeLessThan(1000);
    expect(game.snow!.cold).toBeLessThan(90);
  });
});

describe("an Ice Auger", () => {
  it("can't be hit under the snow, only after it came up", () => {
    const game = createColdRoom();
    const auger = addRobot(game, "auger", 7.2, 5.5, awake);
    expect(isUnderSnow(auger)).toBe(true);
    expect(hit(game, auger, game.player)).toBe(0);
    hold(game, {}, 1);
    expect(happened(game, "augerComesUp")).toBe(true);
    expect(isUnderSnow(auger)).toBe(false);
    expect(hit(game, auger, game.player)).toBeGreaterThan(0);
    hold(game, {}, 3);
    expect(isUnderSnow(auger)).toBe(true);
  });

  it("comes up where the player was, so walking away helps", () => {
    const standing = createColdRoom();
    addRobot(standing, "auger", 7.2, 5.5, awake);
    hold(standing, {}, 1);
    expect(standing.player.health).toBeLessThan(1000);

    const walking = createColdRoom();
    addRobot(walking, "auger", 7.2, 5.5, awake);
    hold(walking, { sideways: 1 }, 1);
    expect(walking.player.health).toBe(1000);
  });
});

describe("a Snowplow", () => {
  it("stops everything from the front, but not from behind", () => {
    const game = createColdRoom();
    const plow = addRobot(game, "plow", 12, 5.5, { facing: Math.PI });
    expect(hit(game, plow, { x: 10, y: 5.5 })).toBe(0);
    expect(hit(game, plow, { x: 14, y: 5.5 })).toBeGreaterThan(0);
  });

  it("charges in a straight line, and crashes when the player isn't there any more", () => {
    const game = createColdRoom();
    const plow = addRobot(game, "plow", 14, 5.5, { ...awake, facing: Math.PI });
    hold(game, {}, 1);
    expect(happened(game, "plowRevs")).toBe(true);
    game.player.y = 8.5;
    hold(game, {}, 1.6);
    expect(happened(game, "plowCrashes")).toBe(true);
    expect(game.player.health).toBe(1000);
    expect(plow.action).toBe("dazed");
    expect(hit(game, plow, { x: plow.x - 1, y: plow.y })).toBeGreaterThan(20);
  });

  it("hits whoever stays where they are", () => {
    const game = createColdRoom();
    addRobot(game, "plow", 14, 5.5, { ...awake, facing: Math.PI });
    const { health } = game.player;
    hold(game, {}, 2.5);
    expect(game.player.health).toBeLessThan(health - 12);
  });

  it("can drive through the courtyard", () => {
    const game = createGame(4, 1);
    enterSpecialFloor(game, "panelki");
    game.robots = game.robots.filter((robot) => robot.kind === "plow");
    const [plow] = game.robots;
    const start = { x: plow.x, y: plow.y };
    Object.assign(plow, { awareness: "hunting", lostFor: -100 });
    game.player.health = 100_000;
    hold(game, {}, 12);
    expect(Math.hypot(plow.x - start.x, plow.y - start.y)).toBeGreaterThan(5);
    expect(plow.z).toBeCloseTo(floorAt(game.level, plow.x, plow.y), 0);
  });
});
