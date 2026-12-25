/* Starting somewhere else than on floor 1, to try a place without playing everything before it:
   /mainframe_breach?distinct&start=panelki, or start=3 for floor 3. Only on the developer's own computer. */

import { FLOOR_COUNT, SPECIAL_FLOORS, WEAPON_ORDER } from "./config";
import { enterFloor } from "./floors";
import { enterSpecialFloor } from "./specialFloors";
import type { Game, SpecialFloor } from "./types";

const OWN_COMPUTER = ["localhost", "127.0.0.1", "[::1]"];

/* Null if there is no shortcut in the address, or if this isn't the developer's own computer. */
export function findShortcut({ hostname, search }: Pick<Location, "hostname" | "search">): string | null {
  if (!OWN_COMPUTER.includes(hostname)) return null;
  return new URLSearchParams(search).get("start");
}

/* About what somebody has with them who came here on foot. */
function packBag({ player }: Game) {
  player.weapons = WEAPON_ORDER.filter((weapon) => weapon !== "iswlibur");
  Object.assign(player.ammo, { staples: 80, toner: 12, pings: 8 });
}

/* Does nothing if there is no such place. */
export function takeShortcut(game: Game, place: string) {
  const floor = Number(place) - 1;
  const isFloor = Number.isInteger(floor) && floor >= 0 && floor < FLOOR_COUNT;
  if (isFloor) {
    packBag(game);
    enterFloor(game, floor);
    return;
  }
  const special = place as SpecialFloor;
  const comesAfter = Object.entries(SPECIAL_FLOORS).find(([, specials]) => specials?.includes(special));
  if (!comesAfter) return;
  packBag(game);
  game.floor = Number(comesAfter[0]);
  enterSpecialFloor(game, special);
}
