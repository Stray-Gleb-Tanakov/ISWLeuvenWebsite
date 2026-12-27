/* A film of the Night Shift, seen by whoever is in its hands. It always looks the same, so its pictures are taken long
   before anybody needs them, see film.ts. Around it is the real room.

   Every cell is one packed colour: red, green, blue, and how much its eyes shine. */

import { CloseCamera } from "./closeCamera";
import { Film } from "./film";
import { closeUpOfNightShift } from "./nightShiftCloseUp";
import { eyesAt, SHAKING, stanceAt } from "./shaking";

const PICTURES = 20;
const TIMES = Array.from({ length: PICTURES }, (_, picture) => (picture / PICTURES) * SHAKING.loop);

/* Every other picture is enough to see what happens. */
export const shakingFilm = new Film(
  TIMES,
  (time) => new CloseCamera(closeUpOfNightShift(stanceAt(time)), eyesAt(time)),
  2,
);
