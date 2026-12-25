/* The drawing of line 2: a bus on four long legs. It is too big to draw by hand, so the legs are drawn
   by the computer for every step. Seen from the side, driving to the right. */

import type { Sprite } from "./sprites";

const COLUMNS = 64;
const BODY_ROWS = 22;
const LEG_ROWS = 74;
const WALKING_FRAMES = 12;
/* Eight characters are one tile. */
const PER_TILE = 8;
const STRIDE = 11;
const LEGS = [
  /* The two on the far side are darker, and take turns with the others. */
  { hip: 13, phase: 0.5, material: "@" },
  { hip: 51, phase: 0, material: "@" },
  { hip: 15, phase: 0, material: "#" },
  { hip: 49, phase: 0.5, material: "#" },
];

type Grid = string[][];

/* ---------- the body ---------- */

const WINDOW_WIDTH = 7;
/* Windows with somebody behind them. */
const TAKEN_SEATS = [1, 2, 4, 6];

function bodyMaterial(column: number, row: number): string {
  const isEdge = column === 0 || column === COLUMNS - 1 || row === 0;
  if (isEdge) return "%";
  if (row === BODY_ROWS - 1) return "@";
  if (row >= 15 && row <= 17 && column >= COLUMNS - 4) return "e";
  if (row >= 15 && row <= 17 && column <= 2) return "r";
  if (row >= 5 && row <= 12) return windowMaterial(column, row);
  const isSign = row >= 2 && row <= 3 && column > 44 && column < 60;
  if (isSign) return "a";
  if (row === 14) return "w";
  return "#";
}

function windowMaterial(column: number, row: number): string {
  const seat = Math.floor((column - 2) / WINDOW_WIDTH);
  const across = (column - 2) % WINDOW_WIDTH;
  if (column < 3 || across === 0 || seat > 8) return "#";
  const isHead = row >= 7 && across >= 2 && across <= 4;
  const isShoulder = row >= 10 && across >= 1 && across <= 5;
  const isTaken = TAKEN_SEATS.includes(seat);
  return isTaken && (isHead || isShoulder) ? "k" : "a";
}

function drawBody(grid: Grid) {
  for (let row = 0; row < BODY_ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) grid[row][column] = bodyMaterial(column, row);
  }
}

/* ---------- the legs ---------- */

interface Spot {
  column: number;
  row: number;
}

function drawLine(grid: Grid, from: Spot, to: Spot, width: number, material: string) {
  const steps = Math.ceil(Math.hypot(to.column - from.column, to.row - from.row));
  for (let step = 0; step <= steps; step++) {
    const share = steps === 0 ? 0 : step / steps;
    const row = Math.round(from.row + (to.row - from.row) * share);
    const middle = from.column + (to.column - from.column) * share;
    for (let offset = 0; offset < width; offset++) {
      const column = Math.round(middle - width / 2 + offset);
      if (grid[row]?.[column] !== undefined) grid[row][column] = material;
    }
  }
}

/* Half of the time a foot stands still and the bus moves over it. The other half it swings forward. */
function footAt(hip: number, phase: number, ground: number): Spot {
  if (phase < 0.5) return { column: hip + STRIDE - phase * 4 * STRIDE, row: ground };
  const swing = (phase - 0.5) * 2;
  const lift = Math.sin(swing * Math.PI) * 15;
  return { column: hip - STRIDE + swing * 2 * STRIDE, row: ground - lift };
}

function drawLeg(grid: Grid, hip: number, foot: Spot, material: string) {
  const top = { column: hip, row: BODY_ROWS };
  const knee = {
    column: (hip + foot.column) / 2 + (hip < COLUMNS / 2 ? -7 : 7),
    row: (top.row + foot.row) / 2 - 2,
  };
  drawLine(grid, top, knee, 4, material);
  drawLine(grid, knee, foot, 3, material);
  const heel = { column: foot.column - 3, row: foot.row };
  const toe = { column: foot.column + 3, row: foot.row };
  drawLine(grid, heel, toe, 2, material === "#" ? "%" : "@");
}

function createFrame(legRows: number, footOf: (hip: number, phase: number) => Spot): string[] {
  const rows = BODY_ROWS + legRows;
  const grid: Grid = Array.from({ length: rows }, () => Array<string>(COLUMNS).fill(" "));
  for (const { hip, phase, material } of LEGS) drawLeg(grid, hip, footOf(hip, phase), material);
  drawBody(grid);
  return grid.map((row) => row.join(""));
}

const walkingFrames = Array.from({ length: WALKING_FRAMES }, (_, frame) => {
  const ground = BODY_ROWS + LEG_ROWS - 1;
  return createFrame(LEG_ROWS, (hip, phase) => {
    return footAt(hip, (phase + frame / WALKING_FRAMES) % 1, ground);
  });
});

type BusPicture = Pick<Sprite, "width" | "height" | "color"> & { rows: string[] };

function pictureOf(rows: string[]): BusPicture {
  return {
    rows,
    width: COLUMNS / PER_TILE,
    height: rows.length / PER_TILE,
    color: [58, 66, 82],
  };
}

/* strides counts pairs of steps. */
export function walkingBus(strides: number): BusPicture {
  const frame = Math.floor((strides % 1) * WALKING_FRAMES);
  return pictureOf(walkingFrames[frame]);
}

export const mirrored = (rows: string[]) => rows.map((row) => [...row].reverse().join(""));
