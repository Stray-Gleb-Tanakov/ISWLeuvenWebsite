/* A concrete box with a door in it, open on one side. The player comes out of it on the last morning. */

import { setTile, tileIndex, type Level } from "./level";
import type { Point } from "./types";

const HEIGHT = 2.7;

export function buildBunker(level: Level, exit: Point, openSide: "west" | "east") {
  const exitX = Math.floor(exit.x);
  const exitY = Math.floor(exit.y);
  const backX = openSide === "west" ? exitX + 1 : exitX - 1;
  /* On a wall tile, floors holds the height of its top. */
  const addWall = (x: number, y: number) => {
    const index = tileIndex(level, x, y);
    setTile(level, x, y, "#");
    level.floors[index] += HEIGHT;
    level.surfaces[index] = "concrete";
  };
  for (const offset of [-2, -1, 0, 1, 2]) addWall(backX, exitY + offset);
  for (const side of [-2, -1, 1, 2]) addWall(exitX, exitY + side);
}
