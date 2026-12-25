/* Tilts the finished picture: every column of characters moves up or down a bit. */

import { COLUMNS, ROWS, type Screen } from "./screen";

/* slope is how many rows the picture goes down per column. */
export function tiltScreen(screen: Screen, slope: number) {
  const mostRows = Math.abs(slope) * (COLUMNS / 2);
  if (mostRows < 0.5) return;
  for (let column = 0; column < COLUMNS; column++) {
    const shift = Math.round((column - COLUMNS / 2) * slope);
    if (shift !== 0) moveColumn(screen, column, shift);
  }
}

/* What falls off the screen is gone, and the last row is repeated on the other side. */
function moveColumn(screen: Screen, column: number, shift: number) {
  const isDown = shift > 0;
  for (let step = 0; step < ROWS; step++) {
    const row = isDown ? ROWS - 1 - step : step;
    const from = Math.max(0, Math.min(ROWS - 1, row - shift));
    const target = row * COLUMNS + column;
    const source = from * COLUMNS + column;
    screen.glyphs[target] = screen.glyphs[source];
    screen.ink[target] = screen.ink[source];
    screen.paper[target] = screen.paper[source];
  }
}
