/* A film of the way into the mouth of the Lunch Break. It always looks the same, so its pictures are taken long
   before anybody needs them, see film.ts. That way there can be real teeth and a real throat this close to the eyes,
   and it still doesn't slow anything down.

   Every cell is one packed colour: red, green, blue, and how much light comes up from the belly. */

import { CloseCamera } from "./closeCamera";
import { Film } from "./film";
import { bladesAt, eyesInFilm, jawAt, SWALLOW } from "./swallowing";
import { closeUpOfLunch } from "./swallowShapes";

/* It begins while they are still being lifted, so nobody notices when it takes over. */
export const FILM_STARTS = SWALLOW.liftedAt - 0.1;
/* In pictures per second. Nearly nothing happens until it pushes. */
const WHILE_LOOKING = 12;
const ON_THE_WAY_IN = 24;

/* When every picture is shown. */
export const FILM_TIMES: number[] = [];
for (let time = FILM_STARTS; time < SWALLOW.isInAt; ) {
  FILM_TIMES.push(time);
  time += 1 / (time < SWALLOW.goesInAt ? WHILE_LOOKING : ON_THE_WAY_IN);
}
FILM_TIMES.push(SWALLOW.isInAt);

/* Every fourth picture is enough to see what happens. */
export const swallowFilm = new Film(
  FILM_TIMES,
  (time) => new CloseCamera(closeUpOfLunch(jawAt(time), bladesAt(time)), eyesInFilm(time)),
  4,
);

/* It takes over cell by cell, in no order that anybody could see. From 0 to 1. */
const TAKES_OVER_IN = 0.14;
export const shareOfFilm = (time: number): number => Math.max(0, Math.min(1, (time - FILM_STARTS) / TAKES_OVER_IN));

/* Then the monster itself doesn't have to be drawn any more. */
export const hasTakenOver = (time: number): boolean => shareOfFilm(time) === 1 && swallowFilm.at(time) !== null;
