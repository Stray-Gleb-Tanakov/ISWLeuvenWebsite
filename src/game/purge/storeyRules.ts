/* What happens on the fourth floor when somebody goes from one storey to another, and what she says about the last
   fuse: somebody took it along over the top. */

import { findRider } from "./paternoster";
import { STOREYS } from "./storeyConfig";
import { storeyOf } from "./storeys";
import type { Game } from "./types";

/* Called when the player has moved. before is the storey they were on. */
export function noticeStorey(game: Game, before: number) {
  const { level, player } = game;
  if (!level.storeys || game.ride) return;
  const storey = storeyOf(level, player);
  const isInAir = !player.isOnGround;
  if (isInAir && storey < before) game.events.push({ type: "fallsThrough", storey });
  if (isInAir && storey > before && storey < STOREYS.count) game.events.push({ type: "blownThrough", storey });
  sendToRider(game);
}

/* False as long as there are others to find first. */
export function isLastFuseUpThere(game: Game): boolean {
  const rider = findRider(game);
  return rider !== null && !rider.isEmpty && game.fusesFound === game.fusesNeeded - 1;
}

function sendToRider(game: Game) {
  if (game.wayUp || !isLastFuseUpThere(game)) return;
  game.riderHintAt ??= game.time + STOREYS.hintAfter;
  if (game.time < game.riderHintAt) return;
  const isFirst = game.riderHints === 0;
  game.events.push({ type: "chanThinks", line: isFirst ? "riderHasIt" : "riderStillHasIt" });
  game.riderHints++;
  game.riderHintAt = game.time + STOREYS.hintAgainAfter;
}

/* For the map. */
export const nameOfStorey = (game: Game): string => {
  const storey = Math.min(storeyOf(game.level, game.player), STOREYS.count - 1);
  return `storey ${storey + 1} of ${STOREYS.count}`;
};
