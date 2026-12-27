/* How the test player gets over the counter of the helpdesk: straight at the window, and then it jumps. */

import { angleDifference, angleTo, distanceBetween, stepsAt } from "./geometry";
import { DESK } from "./helpdeskPlan";
import { isHelpdesk } from "./helpdesk";
import { surfaceAt } from "./level";
import type { Game, Input } from "./types";

const MIDDLE = 16.5;
/* From here on it's close enough to jump. */
const JUMPS_WITHIN = 0.95;

interface Step {
  walkAngle: number;
  lookAngle: number;
}

/* There's no point in being quiet any more. */
export const isInAHurry = ({ helpdesk, player, time }: Game): boolean => {
  if (!helpdesk || player.x > DESK.x) return false;
  return helpdesk.turn === "now" || time < helpdesk.angryUntil;
};

/* Null when it only has to walk. steps leads to where it wants to go. */
export function crossDesk(game: Game, input: Input, steps: Int16Array): Step | null {
  const { level, player } = game;
  if (!isHelpdesk(game) || steps.length === 0) return null;
  const isOnTop = surfaceAt(level, player.x, player.y) === "table";
  const isInAir = !player.isOnGround && Math.abs(player.x - DESK.x - 0.5) < 1.2;
  const inFront = { x: DESK.x - 0.5, y: MIDDLE };
  const behind = { x: DESK.x + 1.5, y: MIDDLE };
  const goesIn = stepsAt(level, steps, behind) < stepsAt(level, steps, inFront);
  const goal = goesIn ? { x: DESK.x + 1.6, y: MIDDLE } : { x: DESK.x - 0.7, y: MIDDLE };
  const angle = angleTo(player, goal);
  if (isOnTop || isInAir) return { walkAngle: angle, lookAngle: angle };
  const start = goesIn ? inFront : behind;
  if (distanceBetween(player, start) > 0.55 || Math.abs(player.y - MIDDLE) > 0.6) return null;
  const isRoutedAcross = Math.min(stepsAt(level, steps, inFront), stepsAt(level, steps, behind)) >= 0;
  const isOnThisSide = goesIn ? player.x < DESK.x : player.x > DESK.x + 1;
  if (!isRoutedAcross || !isOnThisSide) return null;
  const isLooking = angleDifference(angle, player.angle) < 0.25;
  const isClose = Math.abs(player.x - DESK.x - 0.5) < JUMPS_WITHIN;
  input.jump = isLooking && isClose && !game.heldButtons.jump;
  return { walkAngle: angle, lookAngle: angle };
}
