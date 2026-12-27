/* For a body that's very close: only the black squares of a chessboard are really looked at, and the white ones are
   guessed from the four around them. */

import { COLUMNS, mixPacked, ROWS, type Screen } from "./screen";

/* When one spot of a picture covers this many cells of the screen. Then their neighbours see the same one anyway. */
export const MOST_CELLS_PER_SPOT = 0.75;
/* More than this between two neighbours, in tiles, and they don't belong to the same surface. */
const SAME_SURFACE = 0.02;
/* The number of the last body that was drawn in every cell. */
export const drawnOn = new Uint32Array(COLUMNS * ROWS);
let boards = 0;

export function nextBoard(): number {
  boards++;
  return boards;
}

/* Returns true if the cells around this one say what's here: nobody, or the colour in between. */
export function guessCell({ ink, paper, glyphs, depths }: Screen, board: number, column: number, row: number): boolean {
  if (column === 0 || row === 0 || column === COLUMNS - 1 || row === ROWS - 1) return false;
  const cell = row * COLUMNS + column;
  const [left, right, over, under] = [cell - 1, cell + 1, cell - COLUMNS, cell + COLUMNS];
  const count =
    (drawnOn[left] === board ? 1 : 0) +
    (drawnOn[right] === board ? 1 : 0) +
    (drawnOn[over] === board ? 1 : 0) +
    (drawnOn[under] === board ? 1 : 0);
  if (count === 0) return true;
  const distance = (depths[left] + depths[right]) / 2;
  const isFlat = Math.abs(depths[left] - depths[right]) + Math.abs(depths[over] - depths[under]) < SAME_SURFACE;
  if (count < 4 || !isFlat || distance > depths[cell]) return false;
  const color = mixPacked(ink[left], ink[right], 0.5);
  ink[cell] = color;
  paper[cell] = color;
  glyphs[cell] = 0;
  depths[cell] = distance;
  return true;
}
