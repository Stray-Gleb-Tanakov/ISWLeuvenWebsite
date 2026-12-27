/* A film of the way into the mouth of the Lunch Break. It always looks the same, so its pictures are taken long
   before anybody needs them, like those of the bodies (bodiesReady.ts). That way there can be real teeth and a
   real throat this close to the eyes, and it still doesn't slow anything down. How one picture is taken is in
   closeCamera.ts.

   Every cell is one packed colour: red, green, blue, and how much light comes up from the belly. */

import { CloseCamera } from "./closeCamera";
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

/* Every fourth picture is enough to see what happens. They are taken first, and then those in between. */
const isRough = (picture: number): boolean => picture % 4 === 0 || picture === FILM_TIMES.length - 1;
const allPictures = [...FILM_TIMES.keys()];
export const ROUGH_FILM = allPictures.filter(isRough);
export const REST_OF_FILM = allPictures.filter((picture) => !isRough(picture));

const film: (Uint32Array | null)[] = FILM_TIMES.map(() => null);
let underway: { picture: number; camera: CloseCamera } | null = null;

function cameraFor(picture: number): CloseCamera {
  const time = FILM_TIMES[picture];
  return new CloseCamera(closeUpOfLunch(jawAt(time), bladesAt(time)), eyesInFilm(time));
}

export const hasFilmPicture = (picture: number): boolean => film[picture] !== null;
export const isFilmReady = (): boolean => ROUGH_FILM.every(hasFilmPicture);

export function keepFilmPicture(picture: number, cells: Uint32Array) {
  film[picture] = cells;
}

/* All at once, for the other thread. */
export function takeFilmPicture(picture: number): Uint32Array {
  const camera = cameraFor(picture);
  while (!camera.isDone) camera.takeNextRow();
  return camera.cells;
}

/* Works on it until this moment. Returns true once it's done. */
export function makeFilmPicture(picture: number, until: number): boolean {
  if (hasFilmPicture(picture)) return true;
  if (underway?.picture !== picture) underway = { picture, camera: cameraFor(picture) };
  const { camera } = underway;
  while (!camera.isDone) {
    if (performance.now() >= until) return false;
    camera.takeNextRow();
  }
  keepFilmPicture(picture, camera.cells);
  underway = null;
  return true;
}

/* It takes over cell by cell, in no order that anybody could see. From 0 to 1. */
const TAKES_OVER_IN = 0.14;
export const shareOfFilm = (time: number): number => Math.max(0, Math.min(1, (time - FILM_STARTS) / TAKES_OVER_IN));

/* Then the monster itself doesn't have to be drawn any more. */
export const hasTakenOver = (time: number): boolean => shareOfFilm(time) === 1 && filmAt(time) !== null;

/* The one for this moment. If it isn't there yet, the last one before it that is. */
export function filmAt(time: number): Uint32Array | null {
  for (let picture = FILM_TIMES.length - 1; picture >= 0; picture--) {
    if (FILM_TIMES[picture] <= time + 0.001 && film[picture]) return film[picture];
  }
  return null;
}
