/* What somebody sees who puts on the suit: cloth that comes down over their eyes, a moment of darkness with a bit of
   light through the threads, and then the collar going down. */

import { CANVAS } from "./modelsSuit";
import { COLUMNS, dimScreen, ROWS, type Screen } from "./screen";
import { clothOver } from "./suit";
import type { Game } from "./types";

/* How deep the folds hang down, in rows. */
const FOLDS = 7;
const REACH = ROWS + FOLDS * 2;
/* This much light still gets through when it's all the way down. */
const THROUGH_THE_THREADS = 0.05;

function foldAt(column: number): number {
  return Math.sin(column * 0.045) * FOLDS * 0.6 + Math.sin(column * 0.11 + 2) * FOLDS * 0.4;
}

export function drawDressing(screen: Screen, game: Game, isCalm: boolean) {
  const cloth = clothOver(game);
  if (!cloth) return;
  const { down, off } = cloth;
  if (isCalm) {
    dimScreen(screen, 1 - down + off);
    return;
  }
  const lowestRow = down * REACH - FOLDS;
  const highestRow = off * REACH - FOLDS;
  const light = Math.max(THROUGH_THE_THREADS, 0.75 * (1 - down), 0.75 * off);
  for (let column = 0; column < COLUMNS; column++) {
    const fold = foldAt(column);
    const from = off > 0 ? Math.max(0, Math.ceil(highestRow + fold)) : 0;
    const until = Math.min(ROWS, Math.floor(lowestRow + fold));
    for (let row = from; row < until; row++) {
      const fromHem = Math.min(until < ROWS ? until - row : ROWS, off > 0 ? row - from : ROWS);
      drawCloth(screen, column, row, light * (fromHem < 2 ? 0.55 : 1));
    }
  }
}

/* Coarse threads, over and under each other, and soft folds from top to bottom. */
function drawCloth(screen: Screen, column: number, row: number, light: number) {
  const isOver = (column + row) % 2 === 0;
  const fold = 0.8 + Math.sin(column * 0.09 + Math.sin(row * 0.03) * 1.5) * 0.2;
  const brightness = light * fold * (isOver ? 1 : 0.82);
  screen.fill(
    row * COLUMNS + column,
    CANVAS[0] * brightness,
    CANVAS[1] * brightness,
    CANVAS[2] * brightness,
  );
}
