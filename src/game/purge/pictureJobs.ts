/* What the game asks the other thread for (bodyWorker.ts), and what it gets back. */

import type { AlbumName } from "./bodyAlbums";
import type { BodyPicture } from "./bodyPictures";
import type { FilmName } from "./films";
import type { IceMaps } from "./iceMaps";
import type { Hands } from "./stuckHands";

/* One picture that somebody needs. */
export interface BodyJob {
  name: AlbumName;
  pose: number;
  side: number;
}

/* Or one of a film. */
export interface FilmJob {
  film: FilmName;
  picture: number;
}

/* Or the people in the ICE, with or without whoever died in it last. The hands are the player's own, on the ice. */
export interface IceJob {
  ice: "with" | "without" | "hands";
}

export type Job = BodyJob | FilmJob | IceJob;
export type FinishedJob =
  | (BodyJob & { body: BodyPicture })
  | (FilmJob & { cells: Uint32Array })
  | (IceJob & { maps: IceMaps })
  | (IceJob & { hands: Hands });

export const isForFilm = (job: Job): job is FilmJob => "film" in job;
export const isForIce = (job: Job): job is IceJob => "ice" in job;
