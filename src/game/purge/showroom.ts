/* A bright hall with one of everything in it, to look at the 3D models from all sides. Only on the developer's own
   computer: /mainframe_breach?distinct&start=models */

import { createLevel, setTile, tileIndex } from "./level";
import { createOldBuilding } from "./ruins";
import { dropItem } from "./spawn";
import { clearStage } from "./stage";
import type { Game, ItemKind, Point, Prop, RobotKind } from "./types";

const WIDTH = 25;
const HEIGHT = 30;
const CEILING = 5.8;
const TABLE_HEIGHT = 0.45;
/* Much more than anywhere else, because light gets weaker with distance and the far end should be bright too. */
const LIGHT = 6;

/* One row after the other, from the door to the back. Small things stand on a table. */
const ON_TABLES: Prop["kind"][][] = [
  ["laptop", "deadLaptop", "cake", "oldCake", "flowers", "tea", "mug", "can", "badge", "ballotBox"],
  ["microscope", "glassware"],
];
const ITEMS: ItemKind[] = ["heal", "staples", "toner", "pings", "plate", "battery", "fuse"];
const ON_THE_FLOOR: Prop["kind"][][] = [
  ["chair", "fallenChair", "fallenDesk", "filingCabinet", "rubble", "bucket", "plug", "boxes", "shelf"],
  ["kitchenTable", "bicycle", "sled", "suitcase", "cats", "heater", "radiator", "keypad"],
  ["laundry", "train", "piano", "cinema", "whiteboard", "generator"],
  ["busStop", "swing", "suitLocker", "swordStone", "doorbell", "pole", "birch"],
  ["copier", "floorCable", "valve", "serverStack", "rider"],
  ["growBench", "stool", "printer3d", "ticketMachine", "bench", "helpdeskShelf"],
];
const HANGING: { kind: Prop["kind"]; above: number }[] = [
  { kind: "hangingCables", above: 0.7 },
  { kind: "hangingLamp", above: 0.7 },
  { kind: "icicles", above: 0.7 },
  { kind: "vines", above: 1.6 },
  { kind: "poster", above: 0.5 },
  { kind: "arrowSign", above: 0.9 },
  { kind: "serverLabel", above: 0.7 },
  { kind: "roots", above: 1.9 },
  { kind: "nextButton", above: 0.6 },
  { kind: "wallPhone", above: 0 },
];
const WRECKS: RobotKind[] = ["sweeper", "walker"];

/* Spread evenly over the width of the hall. */
function rowOf(count: number, y: number): Point[] {
  return Array.from({ length: count }, (_, index) => ({ x: ((index + 0.5) / count) * (WIDTH - 2) + 1, y }));
}

export function enterShowroom(game: Game) {
  const level = createLevel(WIDTH, HEIGHT);
  for (let y = 1; y < HEIGHT - 1; y++) {
    for (let x = 1; x < WIDTH - 1; x++) setTile(level, x, y, ".");
  }
  level.ceilings.fill(CEILING);
  level.light.fill(LIGHT);
  level.old = createOldBuilding(level, 0);
  clearStage(game, level);
  const onTable = ({ x, y }: Point): Point => {
    const place = { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 };
    level.floors[tileIndex(level, place.x, place.y)] = TABLE_HEIGHT;
    level.surfaces[tileIndex(level, place.x, place.y)] = "table";
    return place;
  };

  ON_TABLES.forEach((kinds, row) => {
    rowOf(kinds.length, 6.5 + row * 3).forEach((place, index) => {
      game.props.push({ kind: kinds[index], ...onTable(place), turns: true });
    });
  });
  rowOf(ITEMS.length, 9.5).forEach((place, index) => dropItem(game, ITEMS[index], onTable(place)));
  ON_THE_FLOOR.forEach((kinds, row) => {
    rowOf(kinds.length, 12.5 + row * 3.6).forEach((place, index) => {
      game.props.push({ kind: kinds[index], ...place, turns: true });
    });
  });
  rowOf(HANGING.length + WRECKS.length, 27.3).forEach((place, index) => {
    if (index < HANGING.length) game.props.push({ ...HANGING[index], ...place, turns: true });
    else game.wrecks.push({ kind: WRECKS[index - HANGING.length], ...place });
  });
  /* These have their backs to a wall. */
  game.lockers.push(
    { x: 4.5, y: 1.28, open: false, content: "nothing" },
    { x: 6.5, y: 1.28, open: true, content: "nothing" },
  );
  game.terminals.push({ x: 9.5, y: 1.3, usesLeft: 1, hasOffered: true });
  game.terminals.push({ x: 15.5, y: 1.3, usesLeft: 0, hasOffered: true });
  game.phones.push({ x: 18.5, y: 1.3, ringsFor: 0, isDead: false }, { x: 20.5, y: 1.3, ringsFor: 0, isDead: true });
  game.exit = { x: WIDTH - 2, y: 1 };
  game.liftPowered = false;
  Object.assign(game.player, { x: WIDTH / 2, y: 2.4, z: 0, angle: Math.PI / 2, pitch: -0.15 });
  game.entrance = { x: 2, y: 2 };
  Object.assign(game, { nightShiftArrivesAt: Infinity, fusesNeeded: 0, isRepeatedLevel: false });
  game.lastSafePlace = { x: game.player.x, y: game.player.y, z: 0 };
}
