/* Frost that grows over the screen from its edges, the way it does on a window: long stems, with branches on both
   sides, and branches on those. Made once. It only says how cold it has to be before a spot is white. */

import { CELL_HEIGHT, CELL_WIDTH, COLUMNS, ROWS } from "./screen";
import { createRandom } from "./geometry";

export interface FrostFerns {
  /* From 0 at the edges to more than 1 in the middle. */
  crystals: Float32Array;
  /* The thin white in between comes later. */
  haze: Float32Array;
}

const STEMS = 74;
/* Cells are higher than they are wide. */
const FLATTEN = CELL_WIDTH / CELL_HEIGHT;
const LONGEST = 0.62 * COLUMNS;
const TURN = 1.02;

class Grower {
  readonly crystals = new Float32Array(COLUMNS * ROWS).fill(Infinity);
  private readonly random = createRandom(77);

  growAll() {
    for (let stem = 0; stem < STEMS; stem++) {
      const { x, y } = this.pickEdge();
      const toMiddle = Math.atan2((ROWS / 2 - y) / FLATTEN, COLUMNS / 2 - x);
      const angle = toMiddle + (this.random() - 0.5) * 1.3;
      const length = LONGEST * (0.35 + this.random() * 0.65);
      this.grow(x, y, angle, length, this.random() * 0.12, 0);
    }
  }

  private pickEdge(): { x: number; y: number } {
    const along = this.random();
    const isLevel = this.random() < 0.62;
    const isFirst = this.random() < 0.5;
    if (isLevel) return { x: along * COLUMNS, y: isFirst ? 0 : ROWS - 1 };
    return { x: isFirst ? 0 : COLUMNS - 1, y: along * ROWS };
  }

  /* time: how cold it was when this one started. */
  private grow(x: number, y: number, angle: number, length: number, time: number, order: number) {
    const every = order === 0 ? 5 : 3;
    let bend = angle;
    for (let step = 0; step < length; step++) {
      const now = time + (step / LONGEST) * (order === 0 ? 1.05 : 1.5);
      const column = Math.round(x + Math.cos(bend) * step);
      const row = Math.round(y + Math.sin(bend) * step * FLATTEN);
      if (column < 0 || row < 0 || column >= COLUMNS || row >= ROWS) return;
      const cell = row * COLUMNS + column;
      this.crystals[cell] = Math.min(this.crystals[cell], now);
      if (order === 0) bend += (this.random() - 0.5) * 0.004;
      if (order > 1 || step % every !== every - 1) continue;
      const side = Math.floor(step / every) % 2 === 0 ? 1 : -1;
      const left = (length - step) * (order === 0 ? 0.3 : 0.42);
      const longest = order === 0 ? 24 : 7;
      this.grow(column, row, bend + side * TURN, Math.min(longest, left) * (0.6 + this.random() * 0.4), now, order + 1);
    }
  }
}

/* White creeps out of the crystals. */
const CREEPS = 0.034;

function makeHaze(crystals: Float32Array): Float32Array {
  const haze = crystals.slice();
  const last = haze.length - 1;
  for (const way of [1, -1]) {
    for (let count = 0; count <= last; count++) {
      const cell = way > 0 ? count : last - count;
      const beside = (haze[cell - way] ?? Infinity) + CREEPS;
      const under = (haze[cell - way * COLUMNS] ?? Infinity) + CREEPS * 1.5;
      haze[cell] = Math.min(haze[cell], beside, under);
    }
  }
  return haze;
}

let ferns: FrostFerns | null = null;

export function frostFerns(): FrostFerns {
  if (!ferns) {
    const grower = new Grower();
    grower.growAll();
    ferns = { crystals: grower.crystals, haze: makeHaze(grower.crystals) };
  }
  return ferns;
}

/* How white a cell is. cold runs from 0 to 1. */
export function frostAt({ crystals, haze }: FrostFerns, cell: number, cold: number): number {
  const crystal = Math.max(0, Math.min(1, (cold * 1.12 - crystals[cell]) * 9));
  const white = Math.max(0, Math.min(1, (cold * 1.12 - 0.08 - haze[cell]) * 2.2));
  return Math.min(0.92, crystal * (0.5 - white * 0.3) + white * 0.7);
}
