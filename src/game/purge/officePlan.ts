/* The big office on the first floor. The opening shows it on the last ordinary afternoon, and the first run starts in
   what is left of it. That's why there is only one drawing of it. */

import { isTaken, outOfWalls, reachOf } from "./elbowRoom";
import { isSolid, setTile, tileIndex, type Level } from "./level";
import type { Prop } from "./types";

/* The walls are in the drawing too, and R is a computer in the wall. t is an empty table, and the others stand
   on one: l a laptop, m a mug, k the cake, f plastic flowers. c is a chair on the floor. */
const PLAN = [
  "######RRR######RRR######RR###",
  "#..ml...lt....ml...tl.......#",
  "#..cc....c....c....cc.......#",
  "#.........................k.#",
  "#.........................l.#",
  "#.........................f.#",
  "#..c....cc.....c....c.......#",
  "#..lm...ltm...tl....ml......#",
  "####RRR######RRR######RRR####",
];
/* Without the walls. */
export const OFFICE_SIZE = { width: PLAN[0].length - 2, height: PLAN.length - 2 };

const TABLES = "tlmkf";
const TABLE_HEIGHT = 0.45;
const THINGS: Record<string, Prop["kind"]> = {
  l: "laptop",
  m: "mug",
  k: "cake",
  f: "flowers",
  c: "chair",
};
/* The flowers are plastic, so nothing has happened to them. */
const THINGS_NOW: typeof THINGS = {
  ...THINGS,
  l: "deadLaptop",
  k: "oldCake",
  c: "fallenChair",
};
/* The table at the end of the hall. Nobody has touched that one. */
const LAST_TABLE_FROM = 26;
const CLOCK: Prop = { kind: "clock", x: 27.9, y: 4.5, above: 1.28, angle: Math.PI };

/* Chances, for every piece. */
const FALLEN_OVER = 0.42;
const TAKEN_AWAY = 0.45;
const STILL_STANDING = 0.3;
/* Legs and corners may lie across each other. */
const TOUCHING = 0.6;

/* left and top are the corner of the drawing in the level. Without random numbers everything is as it used to be. */
export function buildOffice(level: Level, left: number, top: number, random: (() => number) | null): Prop[] {
  const props: Prop[] = [];
  PLAN.forEach((row, planY) => {
    [...row].forEach((letter, planX) => {
      const x = left + planX;
      const y = top + planY;
      if (letter === "R" && isSolid(level, x, y)) level.surfaces[tileIndex(level, x, y)] = "cabinet";
      if (letter === "R" || letter === "#") return;
      setTile(level, x, y, ".");
      const place = { x: x + 0.5, y: y + 0.5 };
      const isUntouched = random === null || planX >= LAST_TABLE_FROM;
      if (isUntouched) {
        if (TABLES.includes(letter)) raiseTable(level, x, y);
        const kind = (random ? THINGS_NOW : THINGS)[letter];
        if (kind) props.push({ kind, ...place, angle: angleAt(planX, planY) });
      } else {
        props.push(...ruin(level, letter, x, y, angleAt(planX, planY), random));
      }
    });
  });
  props.push({ ...CLOCK, x: left + CLOCK.x, y: top + CLOCK.y, text: "23:59" });
  return random ? withoutPileUps(props) : props;
}

/* A desk that has fallen over takes up more room than it used to. Whatever would be inside of it is gone. */
function withoutPileUps(props: Prop[]): Prop[] {
  const isDesk = ({ kind }: Prop) => kind === "fallenDesk";
  const kept: Prop[] = [];
  for (const prop of [...props.filter(isDesk), ...props.filter((other) => !isDesk(other))]) {
    if (!isTaken(kept, prop, reachOf(prop.kind) * TOUCHING)) kept.push(prop);
  }
  return kept;
}

function raiseTable(level: Level, x: number, y: number) {
  const index = tileIndex(level, x, y);
  level.floors[index] = level.floors[index] + TABLE_HEIGHT;
  level.surfaces[index] = "table";
}

function ruin(
  level: Level,
  letter: string,
  x: number,
  y: number,
  angle: number,
  random: () => number,
): Prop[] {
  const isTable = TABLES.includes(letter);
  if (!isTable && letter !== "c") return [];
  const place = { x: x + 0.3 + random() * 0.4, y: y + 0.3 + random() * 0.4 };
  if (letter === "c") {
    if (random() < TAKEN_AWAY / 2) return [];
    return [{ kind: random() < STILL_STANDING ? "chair" : "fallenChair", ...place }];
  }
  if (isInDoorway(level, x, y)) return [];
  if (random() < FALLEN_OVER) return [{ kind: "fallenDesk", ...outOfWalls(level, place, reachOf("fallenDesk")) }];
  raiseTable(level, x, y);
  const kind = THINGS_NOW[letter];
  return kind && random() > TAKEN_AWAY ? [{ kind, x: x + 0.5, y: y + 0.5, angle: angle + random() - 0.5 }] : [];
}

/* Whoever sits at a desk has their back to the middle of the hall. The last table looks down the whole hall. */
function angleAt(planX: number, planY: number): number {
  if (planX >= LAST_TABLE_FROM) return Math.PI;
  return planY < PLAN.length / 2 ? Math.PI / 2 : -Math.PI / 2;
}

/* The ways out are all in the south. A table right in front of one would block it. */
function isInDoorway(level: Level, x: number, y: number): boolean {
  const isAtSouthWall = isSolid(level, x - 2, y + 1) || isSolid(level, x + 2, y + 1);
  return isAtSouthWall && [-1, 0, 1].some((beside) => !isSolid(level, x + beside, y + 1));
}
