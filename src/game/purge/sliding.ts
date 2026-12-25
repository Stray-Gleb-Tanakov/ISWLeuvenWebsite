/* Going down a snowy hill on your knees. Faster than walking through deep snow. */

import { PLAYER } from "./config";
import { triangleAt } from "./terrain";
import type { Game, Input } from "./types";
import { SLIDE } from "./specialConfig";

export function isSliding({ player, level }: Game, input: Input): boolean {
  if (!level.terrain || !input.crouch || !player.isOnGround) return false;
  const { slopeX, slopeY } = triangleAt(level.terrain, player);
  const isSteep = Math.hypot(slopeX, slopeY) > SLIDE.startSlope;
  return isSteep || Math.hypot(player.speedX, player.speedY) > SLIDE.keepSpeed;
}

/* Seconds between two puffs of snow. */
const SPRAY_PAUSE = 0.09;

export function slideDownhill(game: Game, input: Input, seconds: number) {
  const { player, level } = game;
  const { slopeX, slopeY } = triangleAt(level.terrain!, player);
  player.speedX -= slopeX * PLAYER.gravity * SLIDE.pull * seconds;
  player.speedY -= slopeY * PLAYER.gravity * SLIDE.pull * seconds;
  const angle = Math.atan2(player.speedY, player.speedX) + input.sideways * SLIDE.steering * seconds;
  const speed = Math.hypot(player.speedX, player.speedY) * Math.exp(-SLIDE.friction * seconds);
  const newSpeed = Math.min(SLIDE.maxSpeed, speed);
  player.speedX = Math.cos(angle) * newSpeed;
  player.speedY = Math.sin(angle) * newSpeed;

  const spraysAt = (time: number) => Math.floor(time / SPRAY_PAUSE);
  if (spraysAt(game.time) === spraysAt(game.time - seconds)) return;
  game.events.push({ type: "slides", x: player.x, y: player.y, z: player.z });
}
