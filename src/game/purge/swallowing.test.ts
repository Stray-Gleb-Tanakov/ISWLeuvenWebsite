/* What happens to somebody who is too weak to tear themselves loose from the Lunch Break. */

import { describe, expect, it } from "vitest";
import { LUNCH } from "./canteenConfig";
import { CloseCamera, NOTHING_THERE } from "./closeCamera";
import { isOver } from "./dying";
import { Effects } from "./effects";
import { createCamera } from "./camera";
import { ceilingAt } from "./level";
import { grabPlayer } from "./lunch";
import { COLUMNS, ROWS, Screen } from "./screen";
import { createRobot } from "./spawn";
import { FILM_STARTS, FILM_TIMES, swallowFilm } from "./swallowFilm";
import { eyesInFilm, jawAt, SWALLOW, swallowedView } from "./swallowing";
import { closeUpOfLunch } from "./swallowShapes";
import { drawSwallowing } from "./swallowView";
import { createEmptyRoom, hold } from "./testRoom";
import type { Game, Robot } from "./types";

function getEaten(health = LUNCH.eatsBelow): { game: Game; robot: Robot } {
  const game = createEmptyRoom();
  Object.assign(game.player, { x: 5, y: 5, angle: 0, health });
  const robot = createRobot(game, "lunch", { x: 5.7, y: 5 }, "hunting");
  game.robots = [robot];
  grabPlayer(game, robot);
  for (let step = 0; step < 600 && !game.bodyFall; step++) hold(game, {}, 1 / 60);
  return { game, robot };
}

const until = (game: Game, time: number) => {
  while (game.bodyFall!.time < time) hold(game, {}, 1 / 60);
};

describe("being eaten", () => {
  it("happens to everybody who dies in its hands, not only to the last meal", () => {
    for (const health of [LUNCH.eatsBelow, LUNCH.eatsBelow + 12]) {
      const { game, robot } = getEaten(health);
      expect(game.status).toBe("dead");
      expect(game.killer).toContain("delicious");
      expect(game.bodyFall!.eatenBy).toBe(robot.id);
      expect(game.events.filter(({ type }) => type === "playerEaten")).toHaveLength(1);
    }
  });

  it("lifts them up, and then puts them between its teeth", () => {
    const { game, robot } = getEaten();
    const floor = game.player.z;
    until(game, SWALLOW.liftedAt);
    const above = swallowedView(game)!;
    expect(above.z - floor).toBeGreaterThan(0.85);
    expect(above.z).toBeLessThan(ceilingAt(game.level, above.x, above.y));
    /* Looking down, into it. */
    expect(above.pitch).toBeLessThan(-0.2);
    until(game, SWALLOW.isInAt);
    const inside = swallowedView(game)!;
    expect(Math.hypot(inside.x - robot.x, inside.y - robot.y)).toBeLessThan(0.4);
    expect(jawAt(SWALLOW.isInAt)).toBeLessThan(0.4);
    /* It stands still while it eats. */
    expect(robot.x).toBeCloseTo(5.7, 0);
  });

  it("moves without a jump, from where the player stood to the last tooth", () => {
    const { game } = getEaten();
    let before = swallowedView(game)!;
    for (let time = 0.02; time < SWALLOW.isInAt; time += 1 / 60) {
      until(game, time);
      const now = swallowedView(game)!;
      expect(Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z)).toBeLessThan(0.06);
      expect(Math.abs(now.pitch - before.pitch)).toBeLessThan(0.08);
      before = now;
    }
  });

  it("doesn't move anything for somebody who can't have that", () => {
    const { game } = getEaten();
    until(game, SWALLOW.liftedAt);
    const calm = new Effects(true);
    calm.update(game, 1 / 60);
    const camera = createCamera(game, calm);
    expect(camera.x).toBeCloseTo(game.player.x, 5);
    expect(camera.y).toBeCloseTo(game.player.y, 5);
  });

  it("is over once the picture has gone through the shredder", () => {
    const { game } = getEaten();
    until(game, SWALLOW.darkAt);
    expect(isOver(game.bodyFall!)).toBe(false);
    until(game, SWALLOW.overAt);
    expect(isOver(game.bodyFall!)).toBe(true);
  });
});

describe("the film of it", () => {
  it("shows the last picture that is there", () => {
    expect(swallowFilm.at(SWALLOW.isInAt)).toBeNull();
    const cells = new Uint32Array(COLUMNS * ROWS).fill(0x01203040);
    swallowFilm.keep(2, cells);
    expect(swallowFilm.at(FILM_STARTS)).toBeNull();
    expect(swallowFilm.at(FILM_TIMES[2])).toBe(cells);
    expect(swallowFilm.at(SWALLOW.overAt)).toBe(cells);
  });

  it("has a mouth in it that fills more and more of the picture", () => {
    const shareAt = (time: number) => {
      const camera = new CloseCamera(closeUpOfLunch(jawAt(time), 0), eyesInFilm(time));
      for (let row = 0; row < ROWS; row++) camera.takeNextRow();
      expect(camera.isDone).toBe(true);
      return camera.cells.filter((cell) => cell !== NOTHING_THERE).length / camera.cells.length;
    };
    const first = shareAt(FILM_STARTS);
    const last = shareAt(SWALLOW.isInAt);
    expect(first).toBeGreaterThan(0.25);
    expect(last).toBeGreaterThan(0.97);
  }, 60_000);

  it("is torn into strips, and in the end there's nothing left", () => {
    const { game } = getEaten();
    const litCells = (time: number) => {
      game.bodyFall!.time = time;
      const screen = new Screen();
      screen.ink.fill(0xff808080);
      drawSwallowing(screen, game, 1);
      return screen.ink.filter((color) => (color & 255) > 10).length;
    };
    const half = litCells((SWALLOW.shredsAt + SWALLOW.darkAt) / 2);
    expect(half).toBeLessThan(litCells(SWALLOW.shredsAt));
    expect(half).toBeGreaterThan(0);
    expect(litCells(SWALLOW.darkAt + 0.01)).toBe(0);
  });
});
