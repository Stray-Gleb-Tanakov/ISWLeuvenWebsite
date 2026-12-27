/* The player's flashlight: a small circle of light, and a battery that runs out. */

import { INTERN, PLAYER, TORCH } from "./config";
import { distanceBetween, hasLineOfSight, normalizeAngle, angleTo, slopeTo } from "./geometry";
import { tileIndex } from "./level";
import { isPeaceful } from "./peace";
import { eyesOf } from "./player";
import type { Game, Point, Point3 } from "./types";
import { drainInTheCold } from "./iceCold";

/* The light when it was switched on or off on a terminal. */
const SWITCHED_ON = 0.4;
const SWITCHED_OFF = 0.01;
/* From here on robots can see the player without a flashlight. */
const LIT = 0.1;

/* Nothing glows when the plug is out, and in OFF's room. */
export function areLampsOff({ story, special, liftPowered }: Game): boolean {
  return story.isDark || (special === "duel" && !liftPowered);
}

/* How bright a tile is, without the player's flashlight. */
export function lightOfTile(game: Game, index: number): number {
  if (game.story.isDark) return 0;
  return ownLight(game, index) + internLight(game, index);
}

/* The little lamp on the Intern's head. Robots don't mind it. */
function internLight({ level, intern }: Game, index: number): number {
  if (!intern) return 0;
  const x = (index % level.width) + 0.5;
  const y = Math.floor(index / level.width) + 0.5;
  const distance = Math.hypot(x - intern.x, y - intern.y);
  return INTERN.light * Math.max(0, 1 - distance / INTERN.lightRange);
}

/* Most rooms are close to 0. */
function ownLight(game: Game, index: number): number {
  const { level, time, lightsUntil, lightsAreOn } = game;
  if (time < lightsUntil) return lightsAreOn ? SWITCHED_ON : SWITCHED_OFF;
  return level.light[index] ?? 0;
}

export function roomLightAt(game: Game, { x, y }: Point): number {
  return lightOfTile(game, tileIndex(game.level, x, y));
}

export function isRoomLit(game: Game, point: Point): boolean {
  return ownLight(game, tileIndex(game.level, point.x, point.y)) > LIT;
}

export function isTorchWorking({ player, torchDeadUntil, story }: Game): boolean {
  return player.torchOn && player.battery > 0 && torchDeadUntil === 0 && !story.isDark;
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
  if (isPeaceful(game)) return;
  if (!player.torchOn) {
    player.battery = Math.min(PLAYER.maxBattery, player.battery + TORCH.chargePerSecond * seconds);
    return;
  }
  const lastsLonger = player.upgrades.includes("bikeLight");
  const drain = (lastsLonger ? TORCH.drainPerSecond / 2 : TORCH.drainPerSecond) * drainInTheCold(game);
  player.battery = Math.max(0, player.battery - drain * seconds);
  if (player.battery > 0) return;
  player.torchOn = false;
  game.events.push({ type: "torchEmpty" });
}
