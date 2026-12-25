/* Looking up and down. */

import { describe, expect, it } from "vitest";
import {
  createCamera,
  heightAtRow,
  placeInPicture,
  project,
  rowAtHeight,
  straightenPicture,
} from "./camera";
import { Effects } from "./effects";
import { createGame } from "./game";
import { goInside } from "./panelki";
import { COLUMNS, ROWS, Screen } from "./screen";
import { enterSpecialFloor } from "./specialFloors";
import { layerTop, STOREY_HEIGHT } from "./stairwell";
import { createEmptyRoom, FRAME, press } from "./testRoom";

function cameraWithPitch(pitch: number) {
  const game = createEmptyRoom();
  game.player.pitch = pitch;
  const effects = new Effects(true);
  effects.update(game, 1 / 60);
  return createCamera(game, effects);
}

describe("the camera", () => {
  it("has what the player aims at in the middle of the picture", () => {
    for (const pitch of [-1.1, -0.4, 0, 0.3, 1.1]) {
      const camera = cameraWithPitch(pitch);
      const target = { x: camera.x + 3, y: camera.y, z: camera.z + 3 * pitch };
      const place = placeInPicture(camera, target);
      expect(place.column).toBeCloseTo(COLUMNS / 2, 3);
      expect(place.row).toBeCloseTo(ROWS / 2, 3);
      expect(rowAtHeight(camera, target.z, 3)).toBeCloseTo(ROWS / 2, 0);
    }
  });

  it("finds the same place from a row and from a height", () => {
    const camera = cameraWithPitch(-0.8);
    for (let row = 2; row < ROWS; row += 9) {
      const height = heightAtRow(camera, row, 2.5);
      expect(rowAtHeight(camera, height, 2.5)).toBeCloseTo(row + 0.5, 1);
    }
  });

  /* A real camera: something round stays round, wherever it is. Sliding the picture up and down doesn't. */
  it("doesn't stretch things for somebody who looks up or down", () => {
    const camera = cameraWithPitch(-1);
    const size = 0.05;
    const centre = { x: camera.x + 2, y: camera.y, z: camera.z - 2 };
    const at = (x: number, y: number, z: number) => {
      return placeInPicture(camera, { x: centre.x + x, y: centre.y + y, z: centre.z + z });
    };
    const width = at(0, size, 0).column - at(0, -size, 0).column;
    /* The other way across, at a right angle to the way the camera looks. */
    const tilt = size / Math.SQRT2;
    const height = at(-tilt, 0, -tilt).row - at(tilt, 0, tilt).row;
    /* A character is five pixels wide and eight high. */
    expect((height * 8) / (width * 5)).toBeCloseTo(1, 1);
  });

  it("goes up the small steps of a stairwell as if they were a slope", () => {
    const game = createGame(3, 1);
    enterSpecialFloor(game, "panelki");
    goInside(game, 0);
    game.robots = [];
    const effects = new Effects(true);
    Object.assign(game.player, { x: 8.6, y: layerTop(1) + 7.5, z: STOREY_HEIGHT, angle: 0 });
    effects.update(game, FRAME);
    const rises: number[] = [];
    while (game.player.x < 10.7) {
      const before = effects.eyeHeight;
      press(game, { forward: 1 });
      effects.update(game, FRAME);
      if (game.player.x > 9.5) rises.push(effects.eyeHeight - before);
    }
    expect(Math.max(...rises) / Math.min(...rises)).toBeLessThan(1.3);
  });

  it("puts a wall where it belongs after the second step", () => {
    const camera = cameraWithPitch(-0.9);
    const screen = new Screen();
    const point = { x: camera.x + 2, y: camera.y + 0.7, z: camera.z - 1.4 };
    const { depth, column } = project(camera, point);
    const row = Math.floor(rowAtHeight(camera, point.z, depth));
    screen.ink.fill(1);
    for (let beside = -1; beside <= 1; beside++) screen.ink[row * COLUMNS + Math.floor(column) + beside] = 7;
    straightenPicture(screen, camera);
    const place = placeInPicture(camera, point);
    expect(Math.floor(place.row)).toBe(row);
    expect(screen.ink[row * COLUMNS + Math.floor(place.column)]).toBe(7);
  });
});
