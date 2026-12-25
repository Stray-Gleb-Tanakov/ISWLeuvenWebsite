/* ISWlibur. It fires hyper beams. They go through every robot on the line, and stop at the wall. */

import { findCameraOnLine, findRobotsOnLine, pointAhead } from "./aiming";
import { makeNoise } from "./awareness";
import { ISWLIBUR, LOUDNESS } from "./config";
import { breakDoor, damageRobot, pushPlayer } from "./damage";
import { castRay } from "./geometry";
import { eyesOf } from "./player";
import { breakCamera } from "./securityCameras";
import type { Game } from "./types";

export function fireHyperBeam(game: Game) {
  const { player, level } = game;
  const { angle, pitch } = player;
  const wall = castRay(level, eyesOf(player), angle, pitch, ISWLIBUR.range);
  const camera = findCameraOnLine(game, angle, pitch, wall.distance);
  if (camera) breakCamera(game, camera);
  for (const robot of findRobotsOnLine(game, angle, pitch, wall.distance, ISWLIBUR.width)) {
    const isNexus = robot.kind === "nexus";
    const damage = isNexus ? ISWLIBUR.nexusDamage : ISWLIBUR.damage;
    damageRobot(game, robot, damage, "beam", player, 9);
  }
  if (wall.surface === "wall") breakDoor(game, wall.tileX, wall.tileY);
  pushPlayer(game, angle + Math.PI, ISWLIBUR.kick);
  makeNoise(game, player, LOUDNESS.bigGun);
  game.events.push({ type: "hyperBeam", ...pointAhead(game, wall.distance - 0.05) });
}
