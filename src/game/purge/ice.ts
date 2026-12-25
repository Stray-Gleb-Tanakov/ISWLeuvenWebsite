/* The frozen lake. Running makes it crack, and so does standing still for too long. Sneaking doesn't. */

import { damagePlayer } from "./damage";
import { surfaceAt } from "./level";
import type { Game } from "./types";
import { ICE } from "./specialConfig";

export function isOnIce({ level, player }: Game): boolean {
  return player.isOnGround && surfaceAt(level, player.x, player.y) === "ice";
}

export function updateIce(game: Game, seconds: number) {
  const snow = game.snow!;
  const { player } = game;
  const crackBefore = snow.iceCrack;
  if (!isOnIce(game)) {
    snow.iceCrack = Math.max(0, snow.iceCrack - ICE.healing * seconds);
    const isOnSolidGround = player.isOnGround;
    if (isOnSolidGround) snow.shore = { x: player.x, y: player.y };
    return;
  }

  snow.iceCrack += crackingSpeed(game) * seconds;
  const isWarning = ICE.warnings.some((amount) => crackBefore < amount && snow.iceCrack >= amount);
  if (isWarning) game.events.push({ type: "iceCracks", amount: snow.iceCrack });
  if (snow.iceCrack >= 1) breakIce(game);
}

function crackingSpeed({ player }: Game): number {
  if (player.crouching) return 0;
  const isRunning = Math.hypot(player.speedX, player.speedY) > 1;
  return isRunning ? ICE.crackRunning : ICE.crackStanding;
}

/* A short swim. The player climbs out where they came from, very cold. */
function breakIce(game: Game) {
  const snow = game.snow!;
  const { player } = game;
  snow.iceCrack = 0;
  snow.cold = Math.min(100, snow.cold + ICE.cold);
  Object.assign(player, snow.shore, { speedX: 0, speedY: 0, speedZ: 0, dashTime: 0, hook: null });
  game.events.push({ type: "iceBreaks" });
  damagePlayer(game, ICE.damage, player, "a lake. in a basement");
}
