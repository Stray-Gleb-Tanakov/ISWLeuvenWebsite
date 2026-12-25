/* The player's flashlight: a small circle of light, and a battery that runs out. */

import { PLAYER, TORCH } from "./config";
import { distanceBetween, hasLineOfSight, normalizeAngle, angleTo, slopeTo } from "./geometry";
import { tileIndex } from "./level";
import { eyesOf } from "./player";
import type { Game, Point, Point3 } from "./types";

/* How bright a room is by itself. Most rooms are close to 0. */
export function roomLightAt({ level }: Game, { x, y }: Point): number {
  return level.light[tileIndex(level, x, y)] ?? 0;
}

export function isRoomLit(game: Game, point: Point): boolean {
  return roomLightAt(game, point) > 0.2;
}

export function isTorchWorking({ player, torchDeadUntil }: Game): boolean {
  return player.torchOn && player.battery > 0 && torchDeadUntil === 0;
}

/* True if the circle of light falls on this point. */
export function isLitByTorch(game: Game, point: Point3): boolean {
  const { player, level } = game;
  if (!isTorchWorking(game) || distanceBetween(player, point) > TORCH.range) return false;
  const eyes = eyesOf(player);
  const besideCentre = normalizeAngle(angleTo(player, point) - player.angle);
  const aboveCentre = slopeTo(eyes, point) - player.pitch;
  if (Math.hypot(besideCentre, aboveCentre) > TORCH.beamAngle) return false;
  return hasLineOfSight(level, eyes, point);
}

export function toggleTorch(game: Game) {
  const { player } = game;
  if (!player.torchOn && player.battery < TORCH.minimumToSwitchOn) {
    game.events.push({ type: "torchEmpty" });
    return;
  }
  player.torchOn = !player.torchOn;
  game.events.push({ type: "torch", on: player.torchOn });
}

/* Empties the battery while the flashlight is on, and slowly fills it while it's off. */
export function updateBattery(game: Game, seconds: number) {
  const { player } = game;
  if (!player.torchOn) {
    player.battery = Math.min(PLAYER.maxBattery, player.battery + TORCH.chargePerSecond * seconds);
    return;
  }
  const lastsLonger = player.upgrades.includes("bikeLight");
  const drain = lastsLonger ? TORCH.drainPerSecond / 2 : TORCH.drainPerSecond;
  player.battery = Math.max(0, player.battery - drain * seconds);
  if (player.battery > 0) return;
  player.torchOn = false;
  game.events.push({ type: "torchEmpty" });
}
