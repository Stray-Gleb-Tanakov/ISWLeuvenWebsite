/* The archive, between floor 5 and NEXUS. Everything the player broke in this run is stored here. It
   doesn't like being stored. In the back there is a vault with a number lock (vault.ts). */

import { createHeap, updateHeap } from "./heap";
import { createLevel, setTile, tileIndex } from "./level";
import { closeAtOnce } from "./metalDoors";
import { dropItem } from "./spawn";
import type { Game, ItemKind, Point } from "./types";
import { createVault, updateVault } from "./vault";
import { ARCHIVE } from "./specialConfig";

/* > is where the player comes in, < is the lift, H is where the heap lies, V is the door of the vault, S
   is what stands in it, and k is the lock beside the door. Small letters are supplies. */
const PLAN = [
  "###############################",
  "############...S...############",
  "############.......############",
  "############.......############",
  "##############kVV##############",
  "#.............................#",
  "#....##.....h.....h.....##....#",
  "#....##.................##....#",
  "#....##....##.....##....##....#",
  "#..........##.....##..........#",
  "#>...........................<#",
  "#...............H.............#",
  "#..........##.....##..........#",
  "#....##....##.....##....##....#",
  "#....##.................##....#",
  "#....##..t....s.....p...##....#",
  "#.......h.....b.....h.........#",
  "###############################",
];
const SUPPLIES: Record<string, ItemKind> = {
  h: "heal",
  t: "toner",
  s: "staples",
  p: "pings",
  b: "battery",
};
const VAULT_DOOR_NUMBER = 13;

export function setUpArchive(game: Game) {
  const level = createLevel(PLAN[0].length, PLAN.length);
  level.ceilings.fill(ARCHIVE.ceiling);
  level.light.fill(ARCHIVE.light);
  game.level = level;
  const doorTiles: Point[] = [];
  let heapPlace: Point = { x: 1, y: 1 };
  let lockPlace: Point = { x: 1, y: 1 };
  let swordPlace: Point = { x: 1, y: 1 };

  PLAN.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (tile === "#") return;
      const centre = { x: x + 0.5, y: y + 0.5 };
      /* The lock hangs on the wall, on the side of the room. */
      if (tile === "k") {
        lockPlace = { x: centre.x, y: y + 1.25 };
        return;
      }
      setTile(level, x, y, ".");
      level.surfaces[tileIndex(level, x, y)] = "paper";
      if (tile === "V") doorTiles.push({ x, y });
      if (tile === ">") Object.assign(game.player, centre, { angle: 0 });
      if (tile === "<") game.exit = { x, y };
      if (tile === "H") heapPlace = centre;
      if (tile === "S") swordPlace = centre;
      if (SUPPLIES[tile]) dropItem(game, SUPPLIES[tile], centre);
    });
  });

  const door = { number: VAULT_DOOR_NUMBER, tiles: doorTiles, state: "closed" as const, gap: 0 };
  level.metalDoors.push(door);
  closeAtOnce(level, door);
  game.vault = createVault(lockPlace, swordPlace);
  game.props.push({ kind: "keypad", ...lockPlace }, { kind: "swordStone", ...swordPlace });
  createHeap(game, heapPlace);
}

export function updateArchive(game: Game, seconds: number) {
  updateHeap(game, seconds);
  updateVault(game, seconds);
}
