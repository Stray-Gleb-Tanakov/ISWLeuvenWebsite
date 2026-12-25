/* The drawing of the heap. It is glued together from pieces of the robots the player broke, so it looks
   different in every run. */

import { createRandom } from "./geometry";
import { ROBOT_SPRITES } from "./sprites";
import type { Heap, RobotKind } from "./types";

const COLUMNS = 52;
const ROWS = 36;
const PIECES = 46;
const PIECE = { width: 13, height: 8 };
const EYES = 7;

/* How high the pile is in every column, as a share of the whole height. */
function pileHeight(column: number): number {
  const fromMiddle = Math.abs((column + 0.5) / COLUMNS - 0.5) * 2;
  return Math.sqrt(Math.max(0, 1 - fromMiddle ** 2.4));
}

type Broken = Partial<Record<RobotKind, number>>;

function pickKind(broken: Broken, random: () => number): RobotKind {
  const entries = Object.entries(broken) as [RobotKind, number][];
  const total = entries.reduce((sum, [, amount]) => sum + amount, 0);
  let left = random() * total;
  for (const [kind, amount] of entries) {
    left -= amount;
    if (left <= 0) return kind;
  }
  return entries[0]?.[0] ?? "sweeper";
}

function createHeapRows(broken: Broken, seed: number): string[] {
  const random = createRandom(seed + 413);
  const isInPile = (column: number, row: number) => {
    return column >= 0 && column < COLUMNS && ROWS - row <= pileHeight(column) * ROWS;
  };
  const grid: string[][] = Array.from({ length: ROWS }, (_, row) => {
    return Array.from({ length: COLUMNS }, (__, column) => {
      if (!isInPile(column, row)) return " ";
      return random() < 0.3 ? "#" : "@";
    });
  });

  for (let piece = 0; piece < PIECES; piece++) {
    const [rows] = ROBOT_SPRITES[pickKind(broken, random)].frames;
    const fromRow = Math.floor(random() * Math.max(1, rows.length - PIECE.height));
    const fromColumn = Math.floor(random() * Math.max(1, rows[0].length - PIECE.width));
    const left = Math.floor(random() * (COLUMNS - PIECE.width / 2));
    const top = Math.floor(random() * ROWS);
    for (let y = 0; y < PIECE.height; y++) {
      for (let x = 0; x < PIECE.width; x++) {
        const letter = rows[fromRow + y]?.[fromColumn + x] ?? " ";
        const isInside = top + y < ROWS && isInPile(left + x, top + y);
        if (letter !== " " && isInside) grid[top + y][left + x] = letter;
      }
    }
  }
  /* Red lamps in places where nobody would put eyes. */
  for (let eye = 0; eye < EYES; eye++) {
    const column = 8 + Math.floor(random() * (COLUMNS - 16));
    const row = Math.floor(ROWS * (0.2 + random() * 0.5));
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [5, 0], [6, 0], [5, 1], [6, 1]]) {
      if (isInPile(column + x, row + y)) grid[row + y][column + x] = "r";
    }
  }
  return grid.map((row) => row.join(""));
}

/* It only has to be glued together once. */
const drawings = new WeakMap<Heap, string[]>();

export function heapRows(heap: Heap, broken: Broken, seed: number): string[] {
  const known = drawings.get(heap);
  if (known) return known;
  const rows = createHeapRows(broken, seed);
  drawings.set(heap, rows);
  return rows;
}
