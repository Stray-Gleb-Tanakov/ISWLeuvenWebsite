/* How the player moves: like somebody in heavy boots who hasn't done anything like this before. They walk. They can
   run, but not for long, not with a weapon in front of them, and everybody hears it. */

import { makeNoise } from "./awareness";
import { LOUDNESS, WALK } from "./config";
import type { Game, Input, Player } from "./types";

/* With shift, straight ahead, and with some breath left. */
function wantsToRun(input: Input): boolean {
  return input.run && input.forward > 0.1 && !input.crouch && !input.raise;
}

export const isRunning = (player: Player, input: Input) => {
  return wantsToRun(input) && !player.isOutOfBreath && player.hands.work === null;
};

/* In tiles per second. Nobody walks backwards as fast as forwards. */
export function speedOnFeet(player: Player, input: Input): number {
  if (player.crouching) return WALK.sneakSpeed;
  if (isRunning(player, input)) return WALK.runSpeed;
  if (input.forward < 0) return WALK.speed * WALK.backwards;
  return input.forward === 0 ? WALK.speed * WALK.sideways : WALK.speed;
}

/* Called every step. Whoever runs until they can't any more has to stop and pant for a while, and that can be
   heard. */
export function updateBreath(game: Game, input: Input, seconds: number) {
  const { player } = game;
  const isMoving = Math.hypot(player.speedX, player.speedY) > WALK.speed;
  const isUsingIt = isRunning(player, input) && isMoving;
  const share = player.upgrades.includes("legDay") ? WALK.breathOnLegDay : 1;
  const change = isUsingIt ? -WALK.breathPerSecond * share : WALK.breathBack;
  player.breath = Math.max(0, Math.min(1, player.breath + change * seconds));
  if (player.breath === 0) player.isOutOfBreath = true;
  if (player.isOutOfBreath && player.breath > WALK.canRunAgainFrom) player.isOutOfBreath = false;
  if (!player.isOutOfBreath) return;
  const pants = (time: number) => Math.floor(time / WALK.pantsEvery);
  if (pants(game.time) === pants(game.time - seconds)) return;
  game.events.push({ type: "pants" });
  makeNoise(game, player, LOUDNESS.panting);
}

/* A jump costs breath as well. */
export function payForJump({ player }: Game) {
  player.breath = Math.max(0, player.breath - WALK.breathPerJump);
}
