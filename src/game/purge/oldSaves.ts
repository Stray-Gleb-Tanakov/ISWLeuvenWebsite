/* Runs that were saved before the game got slow. Back then the player could dash, and the floors were crowded.
   Whoever comes back to one of those runs gets it in the new rules. */

import { AMMO, UPGRADES } from "./config";
import { createNotes } from "./notes";
import type { AmmoType, Game, UpgradeId } from "./types";

/* That many robots stay on a floor that the player has already left behind. */
const MOST_ROBOTS = 8;

/* There were points for style. Now there aren't. */
const isFromFastTimes = (state: Game): boolean => "style" in state;

export function updateOldSave(state: Game) {
  /* From when everybody walked through the furniture. */
  state.wedged ??= { x: 0, y: 0, time: 0 };
  /* From when the ICE only came once. */
  state.iceVisits ??= 0;
  state.iceHints ??= { hits: 0, hasHurried: false, hasLeft: false };
  for (const memory of state.memories) {
    if (!memory) continue;
    /* From before there were old walls, and storeys. */
    memory.level.old ??= null;
    memory.level.storeys ??= null;
    memory.level.links ??= [];
    memory.level.lab ??= null;
  }
  if (!isFromFastTimes(state)) return;
  const { player } = state;
  player.upgrades = player.upgrades.filter((upgrade: UpgradeId) => upgrade in UPGRADES);
  for (const kind of Object.keys(AMMO) as AmmoType[]) {
    player.ammo[kind] = Math.min(player.ammo[kind] ?? 0, AMMO[kind].max);
  }
  state.notes = createNotes();
  for (const memory of state.memories) {
    if (memory) memory.robots = memory.robots.slice(0, MOST_ROBOTS);
  }
}
