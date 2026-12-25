/* For the end: turns the finished picture around its middle, and closes the player's eyes over it. */

import { CELL_HEIGHT, CELL_WIDTH, COLUMNS, packColor, ROWS, type Screen } from "./screen";

const WIDTH = COLUMNS * CELL_WIDTH;
const HEIGHT = ROWS * CELL_HEIGHT;
const NOTHING = packColor(3, 3, 5);
const SPACE = 0;

/* angle in radians, clockwise. The picture gets a bit bigger, or its corners would be empty. */
export function rollScreen(screen: Screen, angle: number) {
  if (Math.abs(angle) < 0.005) return;
  const glyphs = screen.glyphs.slice();
  const ink = screen.ink.slice();
  const paper = screen.paper.slice();
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const zoom = 1 + (WIDTH / HEIGHT - 1) * Math.abs(sin) * 0.85;

  for (let row = 0; row < ROWS; row++) {
    const y = ((row + 0.5) * CELL_HEIGHT - HEIGHT / 2) / zoom;
    for (let column = 0; column < COLUMNS; column++) {
      const x = ((column + 0.5) * CELL_WIDTH - WIDTH / 2) / zoom;
      const sourceColumn = Math.floor((x * cos + y * sin + WIDTH / 2) / CELL_WIDTH);
      const sourceRow = Math.floor((y * cos - x * sin + HEIGHT / 2) / CELL_HEIGHT);
      const target = row * COLUMNS + column;
      const isOutside =
        sourceColumn < 0 || sourceRow < 0 || sourceColumn >= COLUMNS || sourceRow >= ROWS;
      if (isOutside) {
        screen.glyphs[target] = SPACE;
        screen.ink[target] = NOTHING;
        screen.paper[target] = NOTHING;
        continue;
      }
      const source = sourceRow * COLUMNS + sourceColumn;
      screen.glyphs[target] = glyphs[source];
      screen.ink[target] = ink[source];
      screen.paper[target] = paper[source];
    }
  }
}

/* share from 0, open, to 1, shut. The lids are round, like an eye. */
export function closeEyes(screen: Screen, share: number) {
  if (share <= 0) return;
  for (let column = 0; column < COLUMNS; column++) {
    const fromMiddle = (column / COLUMNS) * 2 - 1;
    const opening = Math.max(0, 1 - share) * Math.sqrt(Math.max(0, 1.25 - fromMiddle * fromMiddle));
    const lidRows = Math.round((ROWS / 2) * (1 - Math.min(1, opening)));
    for (let row = 0; row < lidRows; row++) {
      cover(screen, row, column);
      cover(screen, ROWS - 1 - row, column);
    }
  }
}

function cover(screen: Screen, row: number, column: number) {
  const cell = row * COLUMNS + column;
  screen.glyphs[cell] = SPACE;
  screen.ink[cell] = NOTHING;
  screen.paper[cell] = NOTHING;
}
