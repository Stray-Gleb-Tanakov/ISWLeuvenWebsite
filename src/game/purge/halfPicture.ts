/* Something that fills the whole screen and takes long to draw: only half of its cells are worked out, or even less
   where there's not much to see, and the rest is filled in. Used for the ICE. */

import { COLUMNS, mixPacked, ROWS, type Screen } from "./screen";

/* From this many cells of the screen on it's worth it. */
export const BIG = 12_000;

export interface ScreenArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/* Up to this much, of twice 255, nobody sees that two colours aren't the same. */
const PLAIN = 12;
const SAME_DEPTH = 0.06;

/* Of two packed colours. */
function differenceOf(first: number, second: number): number {
  const red = Math.abs((first & 255) - (second & 255));
  return red + Math.abs(((first >> 8) & 255) - ((second >> 8) & 255));
}

/* The other half of the chessboard. As long as nothing moves it's still there from the picture before. Otherwise a
   cell gets the colour in between those beside it, which nobody notices in something this cloudy. */
export class HalfPicture {
  odd = 0;
  private isStill = false;
  private view: number[] = [];
  private picture = 0;
  private readonly drawnIn = new Uint32Array(COLUMNS * ROWS);
  private readonly colors = new Uint32Array(COLUMNS * ROWS);
  private readonly depths = new Float32Array(COLUMNS * ROWS);

  start(view: number[]) {
    this.isStill = view.every((value, index) => Math.abs(value - this.view[index]) < 1e-4);
    this.view = view;
    this.odd = 1 - this.odd;
    this.picture++;
  }

  remember(screen: Screen, cell: number) {
    this.drawnIn[cell] = this.picture;
    this.colors[cell] = screen.ink[cell];
    this.depths[cell] = screen.depths[cell];
  }

  /* For a cell whose four neighbours across the corners are there already. If all of them look nearly the same, so does
     this one. Returns false if somebody has to look. */
  guess(screen: Screen, cell: number): boolean {
    const { drawnIn, colors, depths, picture } = this;
    const [first, second] = [cell - COLUMNS - 1, cell - COLUMNS + 1];
    const [third, fourth] = [cell + COLUMNS - 1, cell + COLUMNS + 1];
    const isThere = (other: number) => drawnIn[other] === picture;
    if (!isThere(first) || !isThere(second) || !isThere(third) || !isThere(fourth)) return false;
    const step = Math.abs(depths[first] - depths[fourth]) + Math.abs(depths[second] - depths[third]);
    if (step > SAME_DEPTH) return false;
    const one = mixPacked(colors[first], colors[fourth], 0.5);
    const two = mixPacked(colors[second], colors[third], 0.5);
    const isPlain =
      differenceOf(colors[first], colors[fourth]) < PLAIN &&
      differenceOf(colors[second], colors[third]) < PLAIN &&
      differenceOf(one, two) < PLAIN;
    if (!isPlain) return false;
    const color = mixPacked(one, two, 0.5);
    const depth = (depths[first] + depths[fourth]) / 2;
    /* Something else can be in front of it here. */
    if (depth > screen.depths[cell]) return false;
    screen.glyphs[cell] = 0;
    screen.ink[cell] = color;
    screen.paper[cell] = color;
    screen.depths[cell] = depth;
    this.remember(screen, cell);
    return true;
  }

  fillIn(screen: Screen, { left, right, top, bottom }: ScreenArea) {
    const { drawnIn, colors, depths, picture, isStill, odd } = this;
    for (let row = top; row <= bottom; row++) {
      const first = ((row + left) & 1) === odd ? left + 1 : left;
      for (let column = first; column <= right; column += 2) {
        const cell = row * COLUMNS + column;
        if (isStill && drawnIn[cell] === picture - 1) {
          screen.ink[cell] = colors[cell];
          screen.paper[cell] = colors[cell];
          screen.depths[cell] = depths[cell];
          continue;
        }
        const isDrawn = (other: number) => drawnIn[other] === picture;
        let before = column > left && isDrawn(cell - 1) ? cell - 1 : cell + 1;
        let after = column < right && isDrawn(cell + 1) ? cell + 1 : before;
        if (!isDrawn(before)) continue;
        /* Along an edge, and not across it. */
        const [over, under] = [cell - COLUMNS, cell + COLUMNS];
        const hasBoth = row > top && row < bottom && isDrawn(over) && isDrawn(under);
        if (hasBoth && differenceOf(colors[over], colors[under]) < differenceOf(colors[before], colors[after])) {
          before = over;
          after = under;
        }
        const color = (((colors[before] ^ colors[after]) & 0xfefefefe) >>> 1) + (colors[before] & colors[after]);
        screen.ink[cell] = color;
        screen.paper[cell] = color;
        screen.depths[cell] = depths[before];
      }
    }
  }
}
