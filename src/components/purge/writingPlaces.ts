/* Where the player wrote on the walls of the padded room: the same three letters, everywhere.

   Everything is measured in the picture 13-white-room, as if it were 160 wide and 90 high. The letters
   follow its walls, so they get bigger and wider the closer the wall is. */

import { createRandom } from "@/game/purge/geometry";

export const PICTURE = { width: 160, height: 90 };

/* All lines of the side walls meet here, behind the door. */
const VANISHING = { x: 80, y: 44.3 };
/* How far the corners of the back wall are from the middle. */
const BACK_WALL = 33;
/* How long the side walls are. It makes the letters on them look narrow far away, and wide close by. */
const ROOM_DEPTH = 2740;

/* One word is about 10 wide and 5 high. */
const COLUMN = 8.6;
const ROW = 4.7;
const HIGHEST = -31;
const ROWS = 11;
const SKIPPED = 0.16;

export interface Writing {
  transform: string;
  /* Which of the handwritings. */
  hand: number;
  opacity: number;
  /* When it appears, in seconds. */
  delay: number;
}

/* Three times the same word, never written the same way. The middle of each is at 0, 0. */
export const HANDS = [
  "M-4.6 -2.3 L-4.8 2.3 M-0.9 -1.6 C-1.8 -2.9 -3.4 -2.1 -3 -0.9 C-2.6 0.2 -0.8 -0.1 -1 1.4 C-1.2 2.7 -3 2.6 -3.4 1.5 M0.2 -2.2 L1.1 2.2 L2.3 -0.9 L3.4 2.3 L4.6 -2.5",
  "M-5 -2.2 H-3.8 M-4.4 -2.2 V2.3 M-5 2.3 H-3.8 M-0.8 -2 C-2.2 -2.8 -3.2 -1.6 -2.6 -0.6 C-2.1 0.2 -0.7 0.4 -0.9 1.5 C-1.1 2.5 -2.5 2.6 -3.1 1.9 M0.1 -2 C0.3 0 0.6 2.4 1.3 2.2 C2 2 1.9 -0.4 2.3 -0.6 C2.7 -0.4 2.8 2.3 3.6 2.2 C4.3 2 4.5 -0.8 4.7 -2.2",
  "M-4.4 -2.6 L-4.5 1.9 M-1.1 -2.2 L-2.9 -1.5 L-1.1 0.6 L-3.2 2.1 M0 -1.7 L0.8 2.5 L2.1 -1.5 L3.2 2 L4.9 -2.1 M-5 3.1 L4.6 2.9",
];

interface Spot {
  x: number;
  y: number;
  /* How much wider and higher than on the back wall. */
  width: number;
  height: number;
  slope: number;
}

/* `along` runs from the back wall towards us, `height` from the ceiling down. */
function spotOnSideWall(side: -1 | 1, along: number, height: number): Spot {
  const fromMiddle = ROOM_DEPTH / (ROOM_DEPTH / BACK_WALL - along);
  const scale = fromMiddle / BACK_WALL;
  return {
    x: VANISHING.x + side * fromMiddle,
    y: VANISHING.y + height * scale,
    width: (fromMiddle * fromMiddle) / ROOM_DEPTH,
    height: scale,
    slope: (side * height) / BACK_WALL,
  };
}

const spotOnBackWall = (x: number, height: number): Spot => {
  return { x, y: VANISHING.y + height, width: 1, height: 1, slope: 0 };
};

type Wall = (column: number, height: number) => Spot;
const WALLS: { columns: number; wall: Wall }[] = [
  { columns: 5, wall: (column, height) => spotOnSideWall(-1, 5.5 + column * COLUMN, height) },
  { columns: 5, wall: (column, height) => spotOnSideWall(1, 5.5 + column * COLUMN, height) },
  { columns: 2, wall: (column, height) => spotOnBackWall(52.6 + column * COLUMN, height) },
  { columns: 2, wall: (column, height) => spotOnBackWall(98.8 + column * COLUMN, height) },
];

export function createWritings(): Writing[] {
  const random = createRandom(413);
  const between = (min: number, max: number) => min + random() * (max - min);
  const writings: Writing[] = [];
  for (const { columns, wall } of WALLS) {
    for (let index = 0; index < columns * ROWS; index++) {
      const column = (index % columns) + between(-0.15, 0.15);
      const row = Math.floor(index / columns) + between(-0.3, 0.3);
      const spot = wall(column, HIGHEST + row * ROW);
      const size = between(0.42, 0.86);
      const turn = between(-13, 13);
      const isSkipped = random() < SKIPPED;
      if (isSkipped) continue;
      writings.push({
        transform: `${followWall(spot)} rotate(${turn.toFixed(1)}) scale(${size.toFixed(2)})`,
        hand: writings.length % HANDS.length,
        opacity: between(0.35, 0.85),
        delay: between(0, 2.4),
      });
    }
  }
  return writings;
}

function followWall({ x, y, width, height, slope }: Spot): string {
  const numbers = [width, width * slope, 0, height, x, y];
  return `matrix(${numbers.map((number) => number.toFixed(3)).join(" ")})`;
}
