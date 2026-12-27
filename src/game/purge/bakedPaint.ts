/* Paint that never changes only has to be worked out once. After that it's a small picture for every side. */

import type { Face, Painter, Skin } from "./model";

const ACROSS = 96;
const DOWN = 128;

export function baked(painter: Painter): Painter {
  const sides = new Map<Face, (Skin | null)[]>();
  const bake = (face: Face) => {
    const spots: (Skin | null)[] = [];
    for (let row = 0; row < DOWN; row++) {
      for (let column = 0; column < ACROSS; column++) {
        spots.push(painter(face, (column + 0.5) / ACROSS, (row + 0.5) / DOWN));
      }
    }
    sides.set(face, spots);
    return spots;
  };
  return (face, across, down) => {
    const spots = sides.get(face) ?? bake(face);
    const column = Math.max(0, Math.min(ACROSS - 1, (across * ACROSS) | 0));
    const row = Math.max(0, Math.min(DOWN - 1, (down * DOWN) | 0));
    return spots[row * ACROSS + column];
  };
}
