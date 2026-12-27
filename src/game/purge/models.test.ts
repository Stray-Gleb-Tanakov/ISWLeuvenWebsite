/* The 3D models: everything that stands around in a level, and everything that walks around in the office. */

import { describe, expect, it } from "vitest";
import { createCamera } from "./camera";
import { Effects } from "./effects";
import { createGame } from "./game";
import { ball, box, tube, type Model } from "./model";
import { modelsIn } from "./modelOf";
import { ROBOT_COLORS } from "./robotLooks";
import { drawModel, type ModelLight } from "./modelView";
import { drawScene } from "./scene";
import { COLUMNS, ROWS, Screen } from "./screen";
import { enterShowroom } from "./showroom";
import { glareOf } from "./dayShiftLook";
import { robotModel } from "./robotModels";
import { addRobot, createEmptyRoom, giveLife } from "./testRoom";
import type { Color } from "./screen";
import type { Heap, Prop, Robot, RobotKind } from "./types";

/* TypeScript makes sure that nothing is missing here. */
const EVERY_KIND: Record<Prop["kind"], true> = {
  laptop: true, chair: true, flowers: true, cake: true, mug: true, ballotBox: true, plug: true, heater: true,
  pole: true, mast: true, generator: true, busStop: true, whiteboard: true, badge: true, can: true,
  nightShift: true, keypad: true, swordStone: true, homeDoor: true, doorbell: true, radiator: true, stove: true,
  kitchenTable: true, key: true, swing: true, birch: true, sled: true, shelf: true, boxes: true, bicycle: true,
  clock: true, deadLaptop: true, oldCake: true, tea: true, fallenDesk: true, fallenChair: true,
  hangingCables: true, hangingLamp: true, rubble: true, icicles: true, bucket: true, filingCabinet: true,
  laundry: true, train: true, cinema: true, piano: true, cats: true, suitcase: true, suitLocker: true,
  punchClock: true, lever: true, fuseBox: true, riser: true, colleague: true,
  copier: true, serverStack: true, floorCable: true, valve: true, rider: true, growBench: true,
  vines: true, roots: true, microscope: true, glassware: true, stool: true,
  poster: true, arrowSign: true, serverLabel: true, printer3d: true,
  helpDesk: true, helpdeskShelf: true, ticketMachine: true, nextButton: true, bench: true, wallPhone: true,
  breaker: true,
};
const KINDS = Object.keys(EVERY_KIND) as Prop["kind"][];

const RED: Color = [200, 40, 40];
const daylight: ModelLight = {
  areLampsOut: false,
  at: () => 1,
  finish: (color, brightness) => [color[0] * brightness, color[1] * brightness, color[2] * brightness],
};

const createHeap = (): Heap => ({
  phase: "crawling",
  time: 0,
  size: 1,
  isTiny: false,
  total: 30,
  attacks: [],
  current: null,
  volleysLeft: 0,
  eaten: 0,
});

/* A screen with nothing on it, and somebody at the origin who looks east. */
function createView() {
  const screen = new Screen();
  screen.depths.fill(50);
  const game = createEmptyRoom();
  Object.assign(game.player, { x: 0, y: 0, z: 0, angle: 0, pitch: 0 });
  return { screen, camera: createCamera(game, new Effects(true)) };
}

const spots = (screen: Screen, from = 50) => [...screen.depths].filter((depth) => depth < from);

describe("a shape", () => {
  const place = { x: 3, y: 0, z: 0, angle: Math.PI, scale: 1 };

  it("knows how far away its front is", () => {
    const shapes: [string, Model, number][] = [
      ["a box", { parts: [box([0, 0, 0.6], [1, 1, 1], RED)] }, 2.5],
      ["a ball", { parts: [ball([0, 0, 0.6], [0.5, 0.5, 0.5], RED)] }, 2.5],
      ["a tube", { parts: [tube([0, 0, 0], [0, 0, 1.2], 0.5, RED)] }, 2.5],
    ];
    for (const [name, model, distance] of shapes) {
      const { screen, camera } = createView();
      drawModel(screen, camera, { ...model, shadow: 0 }, place, daylight);
      const depths = spots(screen);
      expect(depths.length, name).toBeGreaterThan(300);
      expect(Math.min(...depths), name).toBeCloseTo(distance, 1);
    }
  });

  it("stays behind a wall, but its edge can be seen in a doorway", () => {
    const model: Model = { parts: [box([0, 0, 0.6], [1, 1, 1], RED)], shadow: 0 };
    const { screen, camera } = createView();
    screen.depths.fill(2);
    drawModel(screen, camera, model, place, daylight);
    expect(spots(screen, 2)).toHaveLength(0);
    /* Far to the right, and the doorway only shows the corner at the back. */
    const beside = { ...place, x: 5, y: 4 };
    const free = createView();
    drawModel(free.screen, free.camera, model, beside, daylight);
    const seen = [...free.screen.depths.keys()].filter((cell) => free.screen.depths[cell] < 50);
    const edge = Math.min(...seen.map((cell) => cell % COLUMNS)) + 6;
    const door = createView();
    for (let cell = 0; cell < COLUMNS * ROWS; cell++) door.screen.depths[cell] = cell % COLUMNS < edge ? 50 : 1;
    drawModel(door.screen, door.camera, model, beside, daylight);
    expect([...door.screen.depths].some((depth) => depth > 1 && depth < 50)).toBe(true);
  });
});

describe("every thing in the game", () => {
  it("has a model made of real numbers, that can be seen from all sides", () => {
    const game = createEmptyRoom();
    /* There is only a pot on the stove when somebody is at home. */
    game.level.light.fill(1);
    const { screen, camera } = createView();
    for (const kind of KINDS) {
      game.props = [{ kind, x: 9, y: 5.5, text: "13:37", angle: 0 }];
      const placed = modelsIn(game).filter(({ x, y }) => x === 9 && y === 5.5);
      expect(placed, kind).toHaveLength(1);
      const model = placed[0].model();
      expect(model.parts.length, kind).toBeGreaterThan(0);
      for (const { at, size, axes } of model.parts) {
        expect([...at, ...size, ...axes.flat()].every(Number.isFinite), kind).toBe(true);
        expect(size.every((length) => length >= 0), kind).toBe(true);
      }
      for (const angle of [0, 1.6, 3.1, 4.7]) {
        screen.depths.fill(50);
        drawModel(screen, camera, { ...model, shadow: 0 }, { x: 3, y: 0, z: 0, angle, scale: 1 }, daylight);
        expect(spots(screen).length, `${kind} from ${angle}`).toBeGreaterThan(0);
      }
    }
  });

  it("can be looked at in the showroom", () => {
    const game = createGame(1);
    enterShowroom(game);
    const kinds = game.props.map(({ kind }) => kind);
    /* Too big for a room, or part of a wall somewhere else. */
    const missing = KINDS.filter((kind) => !kinds.includes(kind));
    const onWalls = ["punchClock", "lever", "fuseBox", "riser"];
    const elsewhere = ["mast", "nightShift", "homeDoor", "stove", "key", "clock", ...onWalls, "colleague"];
    expect(missing).toEqual([...elsewhere, "helpDesk", "breaker"]);
    const screen = new Screen();
    drawScene(screen, game, new Effects(true));
    expect(screen.ink.every((color) => color !== 0)).toBe(true);
  });
});

describe("every robot", () => {
  const KINDS_OF_ROBOTS = Object.keys(ROBOT_COLORS) as RobotKind[];

  it("has a body in everything it does, and can be seen from all sides", () => {
    const states: Partial<Robot>[] = [
      { awareness: "asleep" },
      { awareness: "patrol", restTime: Infinity },
      { awareness: "patrol", restTime: 0, patrolGoal: { x: 1, y: 1 }, walked: 3.3 },
      { awareness: "patrol", suspicion: 0.6 },
      { screamTime: 0.4 },
      { walked: 1.7, cooldown: 0 },
      { windup: 0.2 },
      { cooldown: 0.8 },
      { stunTime: 0.3 },
      { risesUntil: 101 },
      { action: "crouch" },
      { action: "charge" },
      { action: "dazed" },
      { action: "sit" },
      { actionTime: 1 },
    ];
    const game = createEmptyRoom();
    game.time = 100;
    const { screen, camera } = createView();
    /* Their bodies are pictures that have to be made first, and that takes a while. */
    const isSlow = (kind: RobotKind) => ["root", "onhold", "nexus", "dialup", "lunch", "off"].includes(kind);
    for (const kind of KINDS_OF_ROBOTS) {
      for (const state of isSlow(kind) ? states.slice(0, 1) : states) {
        game.robots = [];
        const robot = addRobot(game, kind, 9, 5.5, { stunTime: 0, look: 7, ...state });
        if (kind === "heap") game.heap = createHeap();
        giveLife(robot);
        const model = robotModel(game, robot);
        const name = `${kind} ${JSON.stringify(state)}`;
        for (const { at, size, axes } of model.parts) {
          expect([...at, ...size, ...axes.flat()].every(Number.isFinite), name).toBe(true);
        }
        screen.depths.fill(50);
        drawModel(screen, camera, { ...model, shadow: 0 }, { x: 2, y: 0, z: 0, angle: 2.5, scale: 1 }, daylight);
        expect(spots(screen).length, name).toBeGreaterThan(15);
      }
    }
  });

  it("shines a lamp at whoever it hunts, and only then", () => {
    const game = createEmptyRoom();
    const robot = addRobot(game, "dayshift", 8, 5.5, { stunTime: 0, facing: Math.PI, cooldown: 0 });
    expect(glareOf(game, robot)!.strength).toBeGreaterThan(1);
    robot.awareness = "patrol";
    expect(glareOf(game, robot)).toBeNull();
  });
});
