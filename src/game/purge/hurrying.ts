/* For computers that can't keep up: only every other column of the rooms is worked out, and the ones in between are
   mixed from their neighbours. A bit softer, but it doesn't stutter. People, things and weapons stay sharp. */

import { COLUMNS, mixPacked, ROWS, type Screen } from "./screen";

/* In milliseconds per picture. There are 16 for everything, and the browser needs some of them too. */
const TOO_SLOW = 13;
/* Hurrying saves about a third, so this leaves enough room before it starts all over again. */
const FAST_AGAIN = 8;
/* How much one picture counts. The average of about the last second. */
const SHARE_OF_ONE = 1 / 60;
/* One hiccup, like loading something, doesn't make a computer slow. */
const MOST_FOR_ONE = 40;

/* Keeps track of how long pictures take. */
export class Pace {
  isHurried = false;
  private average = 0;

  add(milliseconds: number) {
    this.average += (Math.min(milliseconds, MOST_FOR_ONE) - this.average) * SHARE_OF_ONE;
    if (this.average > TOO_SLOW) this.isHurried = true;
    if (this.average < FAST_AGAIN) this.isHurried = false;
  }
}

/* Further apart than this, and it isn't the same wall any more. */
const SAME_WALL = 0.06;

/* A column gets the colours in between the ones beside it. At the edge of something it takes the left one. */
export function mixColumn(screen: Screen, column: number) {
  const { ink, paper, glyphs, depths } = screen;
  for (let row = 0; row < ROWS; row++) {
    const cell = row * COLUMNS + column;
    const left = cell - 1;
    const right = cell + 1;
    const isSameWall = Math.abs(depths[left] - depths[right]) < depths[left] * SAME_WALL;
    glyphs[cell] = glyphs[left];
    depths[cell] = depths[left];
    ink[cell] = isSameWall ? mixPacked(ink[left], ink[right], 0.5) : ink[left];
    paper[cell] = isSameWall ? mixPacked(paper[left], paper[right], 0.5) : paper[left];
  }
}
