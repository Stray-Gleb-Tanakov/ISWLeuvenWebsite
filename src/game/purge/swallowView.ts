/* What somebody sees while the Lunch Break eats them: the film from swallowFilm.ts, and then the picture itself goes
   through the shredder. */

import { COLUMNS, packColor, ROWS, type Screen } from "./screen";
import { NOTHING_THERE } from "./closeCamera";
import { filmAt, shareOfFilm } from "./swallowFilm";
import { eaterOf, shareBetween, SWALLOW } from "./swallowing";
import type { Game } from "./types";

/* What the light of the belly does down there. The one with the fuse has a lot more of it. */
const FUSE_LIGHT = [205, 92, 24];
const EMBERS = [46, 7, 5];
/* Nobody holds the flashlight any more, but it still lies somewhere. */
const LEAST_LIGHT = 0.8;
const MOST_LIGHT = 1.25;
/* The teeth shut out most of it. */
const SHUT_IN = 0.6;

const BLACK = packColor(2, 1, 1);
const TORN_EDGE = packColor(166, 156, 138);

const chance = (seed: number): number => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;

export function drawSwallowing(screen: Screen, game: Game, light: number) {
  const time = game.bodyFall!.time;
  const cells = filmAt(time);
  if (cells) playFilm(screen, cells, game, light);
  shredPicture(screen, time);
}

function playFilm(screen: Screen, cells: Uint32Array, game: Game, light: number) {
  const { time } = game.bodyFall!;
  const [red, green, blue] = eaterOf(game)?.belly === "fuse" ? FUSE_LIGHT : EMBERS;
  const isShut = shareBetween(time, SWALLOW.jawShutsAt, SWALLOW.isInAt);
  const bright = Math.max(LEAST_LIGHT, Math.min(MOST_LIGHT, light)) * (1 - isShut * SHUT_IN);
  const isThere = shareOfFilm(time);
  for (let cell = 0; cell < cells.length; cell++) {
    const packed = cells[cell];
    if (packed === NOTHING_THERE || chance(cell) >= isThere) continue;
    const glow = (packed >>> 24) / 255;
    const color = packColor(
      (packed & 255) * bright + red * glow,
      ((packed >> 8) & 255) * bright + green * glow,
      ((packed >> 16) & 255) * bright + blue * glow,
    );
    screen.glyphs[cell] = 0;
    screen.ink[cell] = color;
    screen.paper[cell] = color;
  }
}

/* ---------- through the shredder ---------- */

/* In cells. Real shredders aren't that exact, but this one is old. */
const STRIP = { least: 5, more: 5 };

interface Strip {
  left: number;
  right: number;
  /* As a share of the time that it takes. */
  starts: number;
  lasts: number;
  sways: number;
}

const STRIPS: Strip[] = [];
for (let left = 0; left < COLUMNS; ) {
  const seed = STRIPS.length;
  const right = Math.min(COLUMNS, left + STRIP.least + Math.floor(chance(seed + 5) * STRIP.more));
  STRIPS.push({
    left,
    right,
    starts: chance(seed + 200) * 0.34,
    lasts: 0.5 + chance(seed + 300) * 0.16,
    sways: chance(seed + 400) * Math.PI * 2,
  });
  left = right;
}

/* The picture is pulled down, one strip after the other, and there's nothing behind it. */
function shredPicture(screen: Screen, time: number) {
  const share = (time - SWALLOW.shredsAt) / (SWALLOW.darkAt - SWALLOW.shredsAt);
  if (share <= 0) return;
  const ink = screen.ink.slice();
  const paper = screen.paper.slice();
  const glyphs = screen.glyphs.slice();
  screen.ink.fill(BLACK);
  screen.paper.fill(BLACK);
  screen.glyphs.fill(0);
  if (share >= 1) return;
  for (const { left, right, starts, lasts, sways } of STRIPS) {
    const gone = Math.max(0, Math.min(1, (share - starts) / lasts));
    /* It hangs for a moment, and then it falls. */
    const down = Math.round(gone ** 2.2 * (ROWS + 6));
    const isCut = gone > 0;
    for (let row = down; row < ROWS; row++) {
      const swing = isCut ? Math.round(Math.sin(sways + row * 0.07 + time * 9) * gone * 2.4) : 0;
      for (let column = left; column < right; column++) {
        const to = column + swing;
        if (to < 0 || to >= COLUMNS) continue;
        const [target, source] = [row * COLUMNS + to, (row - down) * COLUMNS + column];
        const isEdge = isCut && (column === right - 1 || row - down < 1);
        const isPaper = isEdge && chance(column * 7 + (row - down)) > 0.3;
        screen.ink[target] = isPaper ? TORN_EDGE : ink[source];
        screen.paper[target] = isPaper ? TORN_EDGE : paper[source];
        screen.glyphs[target] = isPaper ? 0 : glyphs[source];
      }
    }
  }
}
