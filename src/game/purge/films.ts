/* All films (film.ts). The worker has the same list, see bodyWorker.ts. */

import type { Film } from "./film";
import { shakingFilm } from "./shakingFilm";
import { swallowFilm } from "./swallowFilm";

export type FilmName = "swallowing" | "shaking";

export const FILMS: Record<FilmName, Film> = { swallowing: swallowFilm, shaking: shakingFilm };
