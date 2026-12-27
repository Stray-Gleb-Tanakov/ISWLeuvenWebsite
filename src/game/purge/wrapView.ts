/* What somebody sees with a copy around their head: the back of a sheet of paper, with a face shining through it from
   the other side. Whoever pulls hard enough makes a hole in it. */

import { COPY } from "./canteenConfig";
import { copiedFace } from "./modelsCanteen";
import { COLUMNS, ROWS, type Color, type Screen } from "./screen";
import type { Game } from "./types";
import { hashTile } from "./walls";

const PAPER: Color = [226, 216, 190];
/* There's hardly any light in here. */
const LIGHT = 0.3;
const FACE_SHOWS = 0.62;
/* Seconds until it's closed. */
const CLOSES_IN = 0.3;
/* Where the hole starts, and how big it gets, as a share of the screen. */
const HOLE = { x: 0.47, y: 0.5, size: 0.75, ragged: 0.13 };
const EDGE = 0.025;

/* From 0 to 1, always the same for the same place. */
const noise = (first: number, second: number) => (hashTile(first, second) % 1000) / 1000;

function creaseAt(x: number, y: number): number {
  const first = Math.abs(Math.sin(x * 9 + Math.sin(y * 6) * 1.7));
  const second = Math.abs(Math.sin(y * 7 - Math.sin(x * 5 + 1) * 2.1));
  return Math.min(first, second) < 0.06 ? 0.3 : 0;
}

export function drawWrap(screen: Screen, { wrapped }: Pick<Game, "wrapped">, isCalm: boolean) {
  if (!wrapped) return;
  const { look, time, tornFor } = wrapped;
  const closed = Math.min(1, time / CLOSES_IN);
  /* It moves in and out with every breath. */
  const breath = isCalm ? 1 : 1 + Math.sin(time * 5) * 0.035;
  const hole = (tornFor / COPY.tearTime) * HOLE.size;
  for (let row = 0; row < ROWS; row++) {
    const y = row / ROWS;
    for (let column = 0; column < COLUMNS; column++) {
      const x = column / COLUMNS;
      const isStillOpen = Math.abs(x - 0.5) * 2 < 1 - closed;
      if (isStillOpen) continue;
      const fromHole = Math.hypot(x - HOLE.x, (y - HOLE.y) * 0.62);
      const angle = Math.atan2(y - HOLE.y, x - HOLE.x);
      const rim = hole + (noise(Math.floor(angle * 9), look) - 0.5) * HOLE.ragged * Math.min(1, hole * 4);
      if (hole > 0 && fromHole < rim) continue;
      const isTorn = hole > 0 && fromHole < rim + EDGE;
      /* Mirrored, because this is the back of it. */
      const face = copiedFace(0.5 + ((0.5 - x) * 0.92) / breath, 0.5 + ((y - 0.52) * 0.98) / breath, look);
      const fibre = noise(column >> 1, row) * 0.05;
      const light = isTorn ? 0.72 : LIGHT * (1 - face * FACE_SHOWS) * (1 + creaseAt(x, y)) + fibre;
      screen.fill(row * COLUMNS + column, PAPER[0] * light, PAPER[1] * light, PAPER[2] * light);
    }
  }
}
