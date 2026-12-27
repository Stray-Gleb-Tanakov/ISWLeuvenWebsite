/* sudo systemctl stop. Once per floor, everything that can see the player stands still for a while. It doesn't break
   anything, and it doesn't work on whoever is root. */

import { makeNoise } from "./awareness";
import { LOUDNESS, SUDO } from "./config";
import { distanceBetween, hasLineOfSight } from "./geometry";
import { eyesOf } from "./player";
import { robotCentre } from "./robotBody";
import { placeSeenFrom } from "./seam";
import type { Game, RobotKind } from "./types";

/* A block of ice doesn't listen, and ROOT doesn't have to. */
const DOESNT_LISTEN: RobotKind[] = ["ice", "root"];

export function useSudo(game: Game) {
  const { player, level } = game;
  player.sudoReady = false;
  game.events.push({ type: "sudo" });
  game.shots = game.shots.filter((shot) => shot.fromPlayer);
  for (const robot of game.robots) {
    const isInRange = distanceBetween(player, placeSeenFrom(level, player, robot)) < SUDO.range;
    if (robot.health <= 0 || !isInRange || DOESNT_LISTEN.includes(robot.kind)) continue;
    if (!hasLineOfSight(level, eyesOf(player), robotCentre(robot))) continue;
    robot.stunTime = Math.max(robot.stunTime, SUDO.time);
    robot.windup = 0;
  }
  makeNoise(game, player, LOUDNESS.sudo);
  const isRootThere = game.robots.some((robot) => {
    return robot.kind === "root" && robot.health > 0 && distanceBetween(player, robot) < SUDO.range;
  });
  if (isRootThere) game.events.push({ type: "sudoDenied" });
}
