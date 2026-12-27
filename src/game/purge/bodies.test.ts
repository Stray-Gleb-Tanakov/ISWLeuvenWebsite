/* Real bodies: how their pictures are made, how they get into the level, and which position belongs to what. */

import { describe, expect, it } from "vitest";
import { ALBUMS, type AlbumName } from "./bodyAlbums";
import { BodyAlbum } from "./bodyAlbum";
import { pictureSize, SIDES, type BodyShape } from "./bodyPictures";
import { balanced, bodyModel, type Balance } from "./bodyPictureView";
import { limb } from "./bodyShapes";
import { hasBody, jobsFor } from "./bodiesReady";
import { FILMS } from "./films";
import { isForFilm, isForIce, type Job } from "./pictureJobs";
import { createCamera } from "./camera";
import { DIAL_UP } from "./config";
import { dayShiftNow } from "./dayShiftLook";
import { giveThemBodies } from "./realBodies";
import { dialUpNow } from "./dialUpLook";
import { Effects } from "./effects";
import { drawModel, type ModelLight } from "./modelView";
import { COLUMNS, Screen } from "./screen";
import { offNow } from "./offModel";
import { rackNow } from "./rackModel";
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
    expect(first.front.length).toBeGreaterThan(100);
    expect(first.front.length).toBe(Math.max(...first.numbers));
  });

  it("come from the closest side as long as the right one isn't there", () => {
    const album = createPole();
    album.make(0, 0);
    expect(album.pictureOf(0, 2)).toBe(album.pictureOf(0, 0));
    album.make(0, 2);
    expect(album.pictureOf(0, 2)).not.toBe(album.pictureOf(0, 0));
    expect(album.pictureOf(0, 2 - SIDES)).toBe(album.pictureOf(0, 2));
  });

  it("are planned for this floor and the next one, and what is needed first comes first", () => {
    const nameOf = (job: Job): string => {
      if (isForIce(job)) return `ice ${job.ice}`;
      return isForFilm(job) ? "film" : job.name;
    };
    const namesOn = (floor: number, alsoNeeded: AlbumName[] = [], isInTheIce = false) => {
      return [...new Set(jobsFor(floor, alsoNeeded, isInTheIce).map(nameOf))];
    };
    expect(namesOn(0).sort()).toEqual(["dayShift", "film", "lunch", "nightShift", "offDuty", "rack"]);
    expect(namesOn(0)[0]).toBe("dayShift");
    expect(namesOn(0)).not.toContain("hound");
    expect(namesOn(1)).toEqual(expect.arrayContaining(["lunch", "film", "ice without", "ice hands", "dialUp"]));
    expect(namesOn(1, [], true)).toContain("ice with");
    expect(namesOn(5)[0]).toBe("hound");
    /* The dog walks along on the way up, where he doesn't live. */
    expect(namesOn(1)).not.toContain("hound");
    expect(namesOn(1, ["hound"])[0]).toBe("hound");
    /* Every side of everybody, sooner or later. */
    const different = new Set(jobsFor(5).map((job) => JSON.stringify(job)));
    expect(different.size).toBe(ALBUMS.hound.poses * SIDES);
  });

  it("are all taken by somebody before they are needed", () => {
    const planned = new Set([0, 1, 2, 3, 4, 5].flatMap((floor) => jobsFor(floor)).map((job) => JSON.stringify(job)));
    const wanted = Object.values(ALBUMS).reduce((sum, { poses }) => sum + poses * SIDES, 0);
    const pictures = Object.values(FILMS).reduce((sum, { times }) => sum + times.length, 0);
    expect(planned.size).toBe(wanted + pictures + 2);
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
    return dialUpNow(robot).parts.map(({ color }) => color);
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

describe("OFF", () => {
  it("has a body, but what it pretends to be is only a pair of eyes", () => {
    const real = addRobot(createEmptyRoom(), "off", 9, 5.5, { stunTime: 0 });
    expect(offNow(real).special).toBeDefined();
    const decoy = { ...real, phase: -1 };
    expect(offNow(decoy).special).toBeUndefined();
    expect(offNow(decoy).parts).toHaveLength(2);
    /* The teeth are only there when it comes. */
    expect(offNow({ ...real, actionTime: 0.5 }).parts.length).toBeGreaterThan(10);
  });
});

describe("the Rack Walker", () => {
  it("doesn't show a single lamp as long as it hides", () => {
    const { rack } = ALBUMS;
    rack.make(0, 0);
    const picture = rack.pictureOf(0, 0);
    for (let pose = 0; pose < rack.poses; pose++) {
      for (let side = 0; side < SIDES; side++) rack.keep(pose, side, picture);
    }
    giveThemBodies({ x: 0, y: 0, angle: 0 }, []);
    const robot = addRobot(createEmptyRoom(), "walker", 9, 5.5, { stunTime: 0, walked: 3 });
    const look = { color: [120, 126, 118] as const, lamp: 1, step: 0, isWalking: true, age: 1 };
    expect(rackNow({ ...robot, awareness: "asleep" }, look).parts).toHaveLength(0);
    /* Two eyes at least. */
    expect(rackNow(robot, look).parts.length).toBeGreaterThan(1);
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
