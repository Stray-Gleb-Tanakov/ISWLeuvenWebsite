/* Starting somewhere else than on floor 1, to try a place without playing everything before it:
   /mainframe_breach?distinct&start=panelki, start=3 for floor 3, or start=models for the showroom. Only on the
   developer's own computer. */

import { CANTEEN_FLOOR } from "./canteenConfig";
import { NEXUS_FLOOR, SPECIAL_FLOORS, WEAPON_ORDER } from "./config";
import { createDog } from "./dog";
import { findBusStop, getIn } from "./busStop";
import { enterFloor } from "./floors";
import { enterShowroom } from "./showroom";
import { enterSpecialFloor } from "./specialFloors";
import type { Game, SpecialFloor } from "./types";

const OWN_COMPUTER = ["localhost", "127.0.0.1", "[::1]"];

/* Null if there is no shortcut in the address, or if this isn't the developer's own computer. */
export function findShortcut({ hostname, search }: Pick<Location, "hostname" | "search">): string | null {
  if (!OWN_COMPUTER.includes(hostname)) return null;
  return new URLSearchParams(search).get("start");
}

/* About what somebody has with them who came here on foot. On the first two floors that's hardly anything. */
function packBag({ player }: Game, floor: number) {
  if (floor <= CANTEEN_FLOOR) {
    player.weapons = ["cutter", "stapler"];
    player.ammo.staples = 6;
    return;
  }
  player.weapons = WEAPON_ORDER.filter((weapon) => weapon !== "iswlibur");
  Object.assign(player.ammo, { staples: 12, toner: 3, pings: 1 });
  Object.assign(player.hands.loaded, { staples: 6, toner: 2, pings: 1 });
}

/* Does nothing if there is no such place. */
export function takeShortcut(game: Game, place: string) {
  if (place === "models") {
    enterShowroom(game);
    return;
  }
  const floor = Number(place) - 1;
  const isFloor = Number.isInteger(floor) && floor >= 0 && floor <= NEXUS_FLOOR;
  if (isFloor) {
    /* There was nothing to pick up before the first one. */
    if (floor > 0) packBag(game, floor);
    enterFloor(game, floor);
    return;
  }
  if (place === "herRoom") {
    game.floor = NEXUS_FLOOR;
    game.wayUp = { startedAt: game.time, dog: createDog(game.player), hasBadge: false };
    enterSpecialFloor(game, "herRoom");
    return;
  }
  if (place === "bus" || place === "busStop") {
    game.floor = 1;
    packBag(game, 2);
    enterSpecialFloor(game, "snow");
    /* It has been 412 minutes. */
    game.busDueAt = 0;
    const stop = findBusStop(game)!;
    Object.assign(game.player, { x: stop.x - 1, y: stop.y - 3, angle: 1.2 });
    if (place === "bus") getIn(game);
    return;
  }
  const special = place as SpecialFloor;
  const comesAfter = Object.entries(SPECIAL_FLOORS).find(([, specials]) => specials?.includes(special));
  if (!comesAfter) return;
  game.floor = Number(comesAfter[0]);
  /* Whoever is on the way to the next floor has everything from this one. */
  packBag(game, game.floor + 1);
  enterSpecialFloor(game, special);
}
