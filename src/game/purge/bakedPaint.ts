/* Paint that never changes only has to be worked out once. After that it's a small picture for every side. */

import type { Face, Painter, Skin } from "./model";

const ACROSS = 96;
const DOWN = 128;
/* For every spot: red, green, blue, how bright it is, and what it is. In one list, because looking for thousands of
   small objects in the memory takes longer than the painting itself. */
const NUMBERS = 5;
const NOTHING = 0;
const PAINTED = 1;
const LAMP = 2;

export function baked(painter: Painter): Painter {
  const sides = new Map<Face, Float32Array>();
  const bake = (face: Face) => {
    const spots = new Float32Array(ACROSS * DOWN * NUMBERS);
    for (let row = 0; row < DOWN; row++) {
      for (let column = 0; column < ACROSS; column++) {
        const skin = painter(face, (column + 0.5) / ACROSS, (row + 0.5) / DOWN);
        if (!skin) continue;
        spots.set([...skin.color, skin.brightness, skin.glows ? LAMP : PAINTED], (row * ACROSS + column) * NUMBERS);
      }
    }
    sides.set(face, spots);
    return spots;
  };
  /* Whoever asks uses the answer at once, so there only has to be one. */
  const color: [number, number, number] = [0, 0, 0];
  const answer: Skin = { color, brightness: 1, glows: false };
  return (face, across, down) => {
    const spots = sides.get(face) ?? bake(face);
    const column = Math.max(0, Math.min(ACROSS - 1, (across * ACROSS) | 0));
    const row = Math.max(0, Math.min(DOWN - 1, (down * DOWN) | 0));
    const at = (row * ACROSS + column) * NUMBERS;
    const kind = spots[at + 4];
    if (kind === NOTHING) return null;
    color[0] = spots[at];
    color[1] = spots[at + 1];
    color[2] = spots[at + 2];
    answer.brightness = spots[at + 3];
    answer.glows = kind === LAMP;
    return answer;
  };
}
