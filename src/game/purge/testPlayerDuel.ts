/* How the test player fights OFF: it waits for the click, turns around with the light on, and then hits it in
   the dark. */

import { angleDifference, angleTo, distanceBetween } from "./geometry";
import { isDecoy } from "./off";
import { OFF } from "./specialConfig";
import { useWeaponOn } from "./testPlayerHands";
import type { Game, Input, Robot } from "./types";

/* Seconds between the click and the first move. */
const REACTION_TIME = 0.4;

interface Step {
  walkAngle: number | null;
  lookAngle: number;
  target?: Robot;
}

export function fightOff(game: Game, input: Input): Step | null {
  if (game.special !== "duel") return null;
  const off = game.robots.find((robot) => robot.kind === "off" && robot.health > 0 && !isDecoy(robot));
  if (!off) return null;
  const { player, heldButtons } = game;
  const angle = angleTo(player, off);
  const hasHeardIt = off.windup > 0 && off.windup < OFF.clickTimes[off.phase] - REACTION_TIME;
  const isStriking = hasHeardIt || off.actionTime > 0;
  const isAiming = angleDifference(angle, player.angle) < 0.35;
  /* The light only helps once it points the right way. */
  const wantsLight = isStriking && isAiming;
  if (player.torchOn !== wantsLight) input.torch = !heldButtons.torch;
  if (isStriking) return { walkAngle: null, lookAngle: angle };
  if (off.stunTime <= 0) return null;
  const distance = distanceBetween(player, off);
  useWeaponOn(game, input, "cutter", distance, isAiming);
  return { walkAngle: distance > 1.3 ? angle : null, lookAngle: angle, target: off };
}
