/* Keeps things from standing inside each other. Nobody ever walks into furniture, so without this nobody would notice
   until a phone hangs in the middle of a filing cabinet. */

import { distanceBetween } from "./geometry";
import { isSolid, type Level } from "./level";
import type { Point, Prop } from "./types";

/* How far furniture reaches from its middle, in tiles. Whatever isn't in here lies flat on the floor, or hangs
   on a wall above everything else. */
const REACHES: Partial<Record<Prop["kind"], number>> = {
  serverStack: 1.35,
  fallenDesk: 0.8,
  helpdeskShelf: 0.8,
  filingCabinet: 0.5,
  hangingCables: 0.35,
  rubble: 0.4,
  copier: 0.35,
  suitLocker: 0.3,
  printer3d: 0.32,
  whiteboard: 0.5,
  oldCake: 0.32,
  fallenChair: 0.31,
  deadLaptop: 0.3,
  glassware: 0.3,
  rider: 0.28,
  nextButton: 0.3,
  chair: 0.24,
  stool: 0.22,
  ticketMachine: 0.2,
  bucket: 0.17,
  flowers: 0.15,
  microscope: 0.1,
  mug: 0.1,
  tea: 0.1,
};

/* These are much wider than deep. Half of both, in tiles. */
const LONG_ONES: Partial<Record<Prop["kind"], { wide: number; deep: number }>> = {
  helpDesk: { wide: 3.5, deep: 0.4 },
  growBench: { wide: 0.98, deep: 0.3 },
};

/* Nobody bumps into these: they hang down, grow, are only thin poles with nothing in between, or have a rule of
   their own. See solidThings.ts for everything else. */
const LETS_THROUGH: Prop["kind"][] = [
  "hangingCables",
  "hangingLamp",
  "floorCable",
  "icicles",
  "riser",
  "roots",
  "vines",
  "wallPhone",
  "busStop",
  "mast",
  "swing",
  "helpDesk",
  "bench",
  "printer3d",
  "flowers",
  "cake",
  "badge",
  "key",
];

export const isInTheWay = ({ kind }: Prop): boolean => !LETS_THROUGH.includes(kind);

/* The same for what the player can use or pick up. */
export const OWN_REACH = { onWall: 0.27, item: 0.22, robot: 0.24 };

export const reachOf = (kind: Prop["kind"]): number => REACHES[kind] ?? 0;

const hasSize = ({ kind }: Prop): boolean => kind in REACHES || kind in LONG_ONES;

/* How far this place is from the edge of it. Less than 0 is inside. */
function gapTo(prop: Prop, place: Point): number {
  const size = LONG_ONES[prop.kind];
  if (!size) return distanceBetween(prop, place) - reachOf(prop.kind);
  const { x, y, angle = 0 } = prop;
  const [toX, toY] = [place.x - x, place.y - y];
  const ahead = Math.abs(toX * Math.cos(angle) + toY * Math.sin(angle)) - size.deep;
  const beside = Math.abs(toX * Math.sin(angle) - toY * Math.cos(angle)) - size.wide;
  return Math.max(ahead, beside);
}

/* Whether something that reaches this far would stand in the furniture here. */
export function isTaken(props: Prop[], place: Point, reach: number): boolean {
  return props.some((prop) => hasSize(prop) && gapTo(prop, place) < reach);
}

const WAYS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/* The same place, or as far away from the walls around it as something of this size needs. */
export function outOfWalls(level: Level, place: Point, reach: number): Point {
  let { x, y } = place;
  for (const [stepX, stepY] of WAYS) {
    if (!isSolid(level, x + stepX * reach, y + stepY * reach)) continue;
    /* Up to the side of the wall that can be seen. */
    if (stepX !== 0) x = edgeOf(x + stepX * reach, stepX) - stepX * reach;
    else y = edgeOf(y + stepY * reach, stepY) - stepY * reach;
  }
  return { x, y };
}

const edgeOf = (inWall: number, step: number): number => (step > 0 ? Math.floor(inWall) : Math.floor(inWall) + 1);
