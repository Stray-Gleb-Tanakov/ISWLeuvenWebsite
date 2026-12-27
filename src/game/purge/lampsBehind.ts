/* On the way back up the lamps come on behind the player, one after the other. Nobody says who does that. It also shows
   where somebody has already been. */

import { WAY_UP } from "./config";
import { distanceBetween } from "./geometry";
import { isSolid, tileIndex } from "./level";
import type { Game, Point } from "./types";

/* Called every step. */
export function updateLampsBehind(game: Game) {
  const { wayUp, player, special } = game;
  if (!wayUp || special !== null) return;
  wayUp.trail ??= [];
  const { trail } = wayUp;
  const last = trail.at(-1);
  if (!last || distanceBetween(last, player) > WAY_UP.lampsApart) trail.push({ x: player.x, y: player.y, isLit: false });
  /* First the ones where the player hasn't been for the longest time. */
  const next = trail.find((place) => !place.isLit && distanceBetween(place, player) > WAY_UP.lampsBehind);
  if (!next || game.time < (wayUp.nextLampAt ?? 0)) return;
  next.isLit = true;
  wayUp.nextLampAt = game.time + WAY_UP.lampsEvery;
  lightUp(game, next);
  game.events.push({ type: "lampsComeOn", distance: distanceBetween(next, player) });
}

function lightUp({ level }: Game, lamp: Point) {
  const reach = WAY_UP.lampReach;
  for (let y = Math.floor(lamp.y - reach); y <= lamp.y + reach; y++) {
    for (let x = Math.floor(lamp.x - reach); x <= lamp.x + reach; x++) {
      const isOutside = x < 0 || y < 0 || x >= level.width || y >= level.height;
      if (isOutside || isSolid(level, x, y)) continue;
      const share = 1 - distanceBetween({ x: x + 0.5, y: y + 0.5 }, lamp) / reach;
      const index = tileIndex(level, x, y);
      level.light[index] = Math.max(level.light[index], WAY_UP.lampLight * Math.min(1, share * 1.6));
    }
  }
}
