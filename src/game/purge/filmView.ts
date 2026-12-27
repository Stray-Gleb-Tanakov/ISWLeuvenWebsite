/* Puts a picture of a film (film.ts) over whatever is already on the screen. Where nobody is in it, the real room can
   still be seen. */

import { NOTHING_THERE } from "./closeCamera";
import { packColor, type Color, type Screen } from "./screen";

export interface FilmLight {
  bright: number;
  /* The colour of whatever shines by itself in there. */
  glow: Color;
  /* How much of it is there, from 0 to 1. It takes over cell by cell, in no order that anybody could see. */
  isThere: number;
}

const chance = (seed: number): number => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;

export function playFilm(screen: Screen, cells: Uint32Array, { bright, glow, isThere }: FilmLight) {
  const [red, green, blue] = glow;
  for (let cell = 0; cell < cells.length; cell++) {
    const packed = cells[cell];
    if (packed === NOTHING_THERE || (isThere < 1 && chance(cell) >= isThere)) continue;
    const shines = (packed >>> 24) / 255;
    const color = packColor(
      (packed & 255) * bright + red * shines,
      ((packed >> 8) & 255) * bright + green * shines,
      ((packed >> 16) & 255) * bright + blue * shines,
    );
    screen.glyphs[cell] = 0;
    screen.ink[cell] = color;
    screen.paper[cell] = color;
  }
}
