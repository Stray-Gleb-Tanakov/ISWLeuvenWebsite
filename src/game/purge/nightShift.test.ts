/* The Night Shift: its bones, and in which position somebody finds it. */

import { beforeAll, describe, expect, it, vi } from "vitest";
import { IN_THE_OPENING, jobsFor, neededNow } from "./bodiesReady";
import { ALBUMS } from "./bodyAlbums";
import { minus } from "./bodyParts";
import type { BodyLook } from "./bodyPictureView";
import * as pictures from "./bodyPictureView";
import type { Vector } from "./model";
import { nightEyes, numberOffDuty, numberOnDuty } from "./nightShiftBody";
import { inBusNow, nightShiftNow, offDutyNow, positionOnDuty } from "./nightShiftModel";
import { nightBonesOf, nightStance, OFF_DUTY_POSES, ON_DUTY_POSES } from "./nightShiftPoses";
import { isForFilm, isForIce } from "./pictureJobs";
import * as realBodies from "./realBodies";
import { addRobot, createEmptyRoom, hold, press } from "./testRoom";
import type { Game, Robot } from "./types";

const apart = (a: Vector, b: Vector): number => Math.hypot(...minus(a, b));
const ALL_POSES = [...ON_DUTY_POSES, ...OFF_DUTY_POSES];

let shown: BodyLook[] = [];

beforeAll(() => {
  /* Without waiting for the pictures. */
  vi.spyOn(realBodies, "hasRealBody").mockReturnValue(true);
  vi.spyOn(pictures, "bodyModel").mockImplementation((look) => {
    shown.push(look);
    return { parts: [] };
  });
});

function lookAt(model: () => unknown): BodyLook {
  shown = [];
  model();
  return shown[0];
}

describe("its bones", () => {
  it("hands and feet are where the position says, or as close as its arms can get", () => {
    for (const id of ALL_POSES) {
      const stance = nightStance(id);
      const { arms, legs } = nightBonesOf(stance);
      arms.forEach(({ end }, index) => expect(apart(end, stance.wrists[index]), `${id} wrist`).toBeLessThan(0.05));
      legs.forEach(({ end }, index) => expect(apart(end, stance.ankles[index]), `${id} ankle`).toBeLessThan(0.02));
    }
  });

  it("fits under the lowest ceiling, and never sinks into the floor", () => {
    for (const id of ALL_POSES) {
      const { head, arms, legs, toes } = nightBonesOf(nightStance(id));
      expect(head[2], id).toBeLessThan(0.97);
      const joints = [...arms, ...legs].flatMap(({ joint, end }) => [joint, end]);
      for (const [, , height] of [...joints, ...toes]) expect(height, id).toBeGreaterThan(0.02);
    }
  });

  it("knees go forward, and elbows don't", () => {
    for (const id of ALL_POSES) {
      const { arms, legs, chest } = nightBonesOf(nightStance(id));
      for (const { start, joint, end } of legs) {
        expect(joint[1], `${id} knee`).toBeGreaterThan((start[1] + end[1]) / 2 - 0.001);
      }
      for (const { joint } of arms) expect(joint[1], `${id} elbow`).toBeLessThan(chest.at[1] + 0.3);
    }
  });

  it("has two eyes in front of its head in every position", () => {
    for (const id of ALL_POSES) {
      const { head } = nightBonesOf(nightStance(id));
      const eyes = nightEyes(id);
      expect(eyes).toHaveLength(2);
      for (const eye of eyes) expect(apart(eye, head)).toBeLessThan(0.08);
    }
  });
});

describe("on duty", () => {
  it("the closer it is, the higher its hands are", () => {
    const at = (closeTo: number, walked = 0) => positionOnDuty({ closeTo, walked });
    expect([0.9, 1.6, 3, 9].map((closeTo) => at(closeTo))).toEqual(["bends", "reaches", "raises", "walksLeft"]);
    const handsIn = (id: ReturnType<typeof at>) => nightStance(id).wrists[0][2];
    expect(handsIn("reaches")).toBeGreaterThan(handsIn("raises"));
    expect(handsIn("raises")).toBeGreaterThan(handsIn("stands"));
    /* From far away it walks. */
    expect(new Set([0, 0.2, 0.4, 0.6].map((walked) => at(9, walked)))).toEqual(
      new Set(["walksLeft", "stands", "walksRight"]),
    );
  });

  function meet(): { game: Game; robot: Robot } {
    const game = createEmptyRoom();
    const robot = addRobot(game, "night", 11.5, 5.5, { stunTime: 0, cooldown: 0 });
    return { game, robot };
  }

  it("is in another position whenever the player looks back, and stays in it while they look", () => {
    const { game, robot } = meet();
    const found: string[] = [];
    for (let look = 0; look < 6 && game.robots.length > 0; look++) {
      game.player.angle = Math.PI;
      hold(game, {}, 0.5);
      if (game.robots.length === 0) break;
      game.player.angle = 0;
      press(game, {});
      const before = positionOnDuty(robot);
      /* One step back changes how far away it is, but not how it stands. */
      game.player.x -= 0.8;
      hold(game, {}, 0.3);
      expect(positionOnDuty(robot)).toBe(before);
      game.player.x += 0.8;
      found.push(before);
    }
    expect(new Set(found).size).toBeGreaterThan(2);
    expect(["reaches", "bends"]).toContain(found[found.length - 1]);
  });

  it("its stripes only shine back when the flashlight is on it", () => {
    const { game, robot } = meet();
    const shine = () => lookAt(() => nightShiftNow(game, robot)).glows!.lining!;
    Object.assign(game.player, { torchOn: true, battery: 100, angle: 0 });
    expect(shine()).toBeGreaterThan(1.5);
    game.player.angle = 1;
    expect(shine()).toBe(0);
    Object.assign(game.player, { torchOn: false, angle: 0 });
    expect(shine()).toBe(0);
  });

  it("only sways when somebody hits it, and leans a bit differently after every step", () => {
    const { game, robot } = meet();
    const tilt = () => lookAt(() => nightShiftNow(game, robot)).balance!.tilt;
    expect(tilt()).toBe(0);
    robot.stunTime = 0.7;
    expect(Math.abs(tilt())).toBeLessThan(0.08);
    expect(tilt()).not.toBe(0);
    robot.stunTime = 0;
    const leans = [0.2, 0.4, 0.6, 0.8].map((walked) => {
      robot.walked = walked;
      return tilt();
    });
    expect(new Set(leans).size).toBe(4);
  });
});

describe("off duty", () => {
  it("looks up from its mug when somebody comes", () => {
    const game = createEmptyRoom();
    const { x, y } = game.player;
    const poseAt = (away: number) => lookAt(() => offDutyNow(game, { x: x + away, y })).pose;
    expect(poseAt(5)).toBe(numberOffDuty("holds"));
    expect(poseAt(2)).toBe(numberOffDuty("looksUp"));
  });

  it("on the bus it looks at whoever says hello, nods, and that's it", () => {
    const game = createEmptyRoom();
    const seat = { x: 2.7, y: 6.5 };
    const poseAfter = (seconds: number) => {
      Object.assign(game, { time: 100 + seconds, busRide: { greetedAt: 100 } });
      return lookAt(() => inBusNow(game, seat)).pose;
    };
    expect(poseAfter(0.5)).toBe(numberOffDuty("sitsGreeting"));
    expect(poseAfter(1.8)).toBe(numberOffDuty("sits"));
    expect(poseAfter(2.6)).toBe(numberOffDuty("sitsGreeting"));
    expect(poseAfter(5)).not.toBe(numberOffDuty("sitsGreeting"));
  });

  it("has a mug in both hands then, and only then", () => {
    for (const id of OFF_DUTY_POSES) expect(nightStance(id).hasMug).toBe(true);
    for (const id of ON_DUTY_POSES) expect(nightStance(id).hasMug).toBe(false);
  });
});

describe("its pictures", () => {
  it("are there before anybody can meet it", () => {
    const names = (floor: number, also: Parameters<typeof jobsFor>[1] = []) => {
      return new Set(jobsFor(floor, also).flatMap((job) => (isForIce(job) || isForFilm(job) ? [] : [job.name])));
    };
    expect(names(0)).toContain("nightShift");
    /* The bus comes before the third floor. */
    expect(names(1)).toContain("offDuty");
    expect(names(2)).toContain("offDuty");
    expect(IN_THE_OPENING).toContain("offDuty");
  });

  it("come first wherever it might be the first thing that somebody sees", () => {
    /* Also for whoever goes on with a saved run right there. */
    for (const special of ["bus", "panelki", "morning"] as const) {
      const [first] = jobsFor(1, neededNow({ special, wayUp: null }));
      expect(first, special).toMatchObject({ name: "offDuty" });
    }
    expect(neededNow({ special: null, wayUp: null })).toEqual([]);
  });

  it("there is one for every position", () => {
    expect(ALBUMS.nightShift.poses).toBe(ON_DUTY_POSES.length);
    expect(ALBUMS.offDuty.poses).toBe(OFF_DUTY_POSES.length);
    expect(numberOnDuty("grabs")).toBe(ON_DUTY_POSES.length - 1);
  });
});
