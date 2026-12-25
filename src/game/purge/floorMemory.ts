/* What a floor looked like when the player left it. On the way back up it has to look the same. */

import { FLOOR_COUNT } from "./config";
import type { FloorMemory, Game } from "./types";

/* These don't stay on their floor. */
const LEAVE_WITH_THE_PLAYER = ["night", "echo"];

export function rememberFloor(game: Game) {
  if (game.special !== null || game.floor >= FLOOR_COUNT || game.wayUp) return;
  game.memories[game.floor] = createMemory(game);
}

export function createMemory(game: Game): FloorMemory {
  const { level, entrance, exit, items, wrecks, lockers, cameras, vents, cables, fans } = game;
  const { terminals, phones, props, seenTiles } = game;
  const robots = game.robots.filter((robot) => {
    return robot.health > 0 && !LEAVE_WITH_THE_PLAYER.includes(robot.kind);
  });
  return {
    level,
    entrance,
    lift: exit,
    robots,
    items,
    wrecks,
    lockers,
    cameras,
    vents,
    cables,
    fans,
    terminals,
    phones,
    props,
    seenTiles,
    kills: game.kills - game.killsBeforeFloor,
  };
}
