/* Real bodies: how their pictures are made, how they get into the level, and which position belongs to what. */

import { describe, expect, it } from "vitest";
import { ALBUMS } from "./bodyAlbums";
import { BodyAlbum } from "./bodyAlbum";
import { EMPTY, pictureSize, SIDES, type BodyShape } from "./bodyPictures";
import { balanced, bodyModel, type Balance } from "./bodyPictureView";
import { limb } from "./bodyShapes";
import { hasBody, jobsFor } from "./bodiesReady";
import { createCamera } from "./camera";
import { DIAL_UP } from "./config";
import { dayShiftNow, giveThemBodies } from "./dayShiftLook";
import { dialUpNow } from "./dialUpLook";
import { Effects } from "./effects";
import { drawModel, type ModelLight } from "./modelView";
import { COLUMNS, Screen } from "./screen";
import { addRobot, createEmptyRoom } from "./testRoom";
import type { Robot } from "./types";

const daylight: ModelLight = {
  areLampsOut: false,
  at: () => 1,
  finish: (color, brightness) => [color[0] * brightness, color[1] * brightness, color[2] * brightness],
};

/* A pole as tall as a person, a bit to the right of where it stands. */
const pole: BodyShape = {
  distance: limb([0.1, 0, 0.08], [0.1, 0, 0.92], 0.06),
  color: [200, 200, 200],
  dye: null,
  shine: 0,
  thick: 0.1,
  around: { middle: [0.1, 0, 0.5], radius: 0.6 },
};
const createPole = () => new BodyAlbum(1, () => [pole], pictureSize(0.6, 1.1, true));

/* Where on the screen somebody can be seen who stands two tiles away. */
function seen(album: BodyAlbum, balance?: Balance, isMirrored = false) {
  const game = createEmptyRoom();
  Object.assign(game.player, { x: 5.5, y: 5.5, angle: 0, pitch: 0 });
  const screen = new Screen();
  screen.depths.fill(50);
  const camera = createCamera(game, new Effects(true));
  const model = bodyModel({ album, pose: 0, dyes: {}, size: 1, balance, isMirrored });
  drawModel(screen, camera, { ...model, shadow: 0 }, { x: 7.5, y: 5.5, z: 0, angle: Math.PI, scale: 1 }, daylight);
  const cells = [...screen.depths.keys()].filter((cell) => screen.depths[cell] < 50);
  const columns = cells.map((cell) => cell % COLUMNS);
  const rows = cells.map((cell) => Math.floor(cell / COLUMNS));
  return { count: cells.length, left: Math.min(...columns), right: Math.max(...columns), top: Math.min(...rows) };
}

describe("the pictures of a body", () => {
  it("are made bit by bit, and only the part with somebody in it is kept", () => {
    const album = createPole();
    expect(album.make(0, 3, performance.now() - 1)).toBe(false);
    expect(album.has(0, 3)).toBe(false);
    expect(album.make(0, 3)).toBe(true);
    const [first] = album.pictureOf(0, 3).layers;
    expect(first.wide).toBeLessThan(album.size.columns / 2);
    expect(first.front.some((depth) => depth !== EMPTY)).toBe(true);
  });

  it("come from the closest side as long as the right one isn't there", () => {
    const album = createPole();
    album.make(0, 0);
    expect(album.pictureOf(0, 2)).toBe(album.pictureOf(0, 0));
    album.make(0, 2);
    expect(album.pictureOf(0, 2)).not.toBe(album.pictureOf(0, 0));
    expect(album.pictureOf(0, 2 - SIDES)).toBe(album.pictureOf(0, 2));
  });

  it("are all planned, and what is needed first comes first", () => {
    const wanted = Object.values(ALBUMS).reduce((sum, { poses }) => sum + poses * SIDES, 0);
    for (const floor of [0, 1, 2, 3, 4, 5]) {
      const different = new Set(jobsFor(floor).map(({ name, pose, side }) => `${name} ${pose} ${side}`));
      expect(different.size).toBe(wanted);
    }
    expect(jobsFor(0)[0].name).toBe("dayShift");
    expect(jobsFor(5)[0].name).toBe("hound");
  });
});

describe("a body in the level", () => {
  it("stands where it should, also in the mirror", () => {
    const standing = seen(createPole());
    const mirrored = seen(createPole(), undefined, true);
    expect(standing.count).toBeGreaterThan(100);
    expect(standing.left).toBeGreaterThan(COLUMNS / 2);
    expect(mirrored.right).toBeLessThan(COLUMNS / 2);
  });

  it("falls over like a plank, and can lean to one side", () => {
    const standing = seen(createPole());
    const lying = seen(createPole(), { down: 1, tilt: 0 });
    const leaning = seen(createPole(), { down: 0, tilt: 0.3 });
    expect(lying.count).toBeGreaterThan(40);
    expect(lying.top).toBeGreaterThan(standing.top + 20);
    expect(leaning.right).toBeGreaterThan(standing.right + 5);
  });

  it("takes whatever is attached to it along", () => {
    const [, back, high] = balanced([0, 0, 1], { down: 1, tilt: 0 });
    expect(back).toBeLessThan(-0.4);
    expect(high).toBeLessThan(0.15);
    expect(balanced([0.2, 0.1, 0.5], { down: 0, tilt: 0 })).toEqual([0.2, 0.1, 0.5]);
  });
});

describe("Dial-Up", () => {
  const lampsOf = (state: Partial<Robot>) => {
    const robot = addRobot(createEmptyRoom(), "dialup", 9, 5.5, { stunTime: 0, age: 0.3, ...state });
    return dialUpNow(robot, 1).parts.map(({ color }) => color);
  };

  it("shows on its face what it's doing", () => {
    const isRed = ([red, green]: readonly number[]) => red > 200 && green < 100;
    expect(lampsOf({ awareness: "patrol" }).some(isRed)).toBe(false);
    const screaming = lampsOf({ awareness: "hunting", windup: 1, patrolGoal: { x: 2, y: 2 } });
    expect(screaming).toHaveLength(5);
    expect(screaming.every(isRed)).toBe(true);
    /* No connection: one lamp is still looking for a line. */
    expect(lampsOf({ stunTime: DIAL_UP.offlineFor - 1 }).length).toBeLessThan(2);
  });
});

describe("the Day Shift", () => {
  it("gets its real body as soon as it's there, but not while somebody is looking", () => {
    const game = createEmptyRoom();
    Object.assign(game.player, { x: 3.5, y: 5.5, angle: 0 });
    const robot = addRobot(game, "dayshift", 7, 5.5, { stunTime: 0 });
    const isReal = () => dayShiftNow(game, robot).special !== undefined;
    giveThemBodies(game.player, game.robots);
    expect(isReal()).toBe(false);

    /* One picture for everything is enough here. */
    const { dayShift } = ALBUMS;
    dayShift.make(0, 0);
    const picture = dayShift.pictureOf(0, 0);
    for (let pose = 0; pose < dayShift.poses; pose++) {
      for (let side = 0; side < SIDES; side++) dayShift.keep(pose, side, picture);
    }
    expect(hasBody("dayShift")).toBe(true);
    giveThemBodies(game.player, game.robots);
    expect(isReal()).toBe(false);
    game.player.angle = Math.PI;
    giveThemBodies(game.player, game.robots);
    expect(isReal()).toBe(true);
  });
});
