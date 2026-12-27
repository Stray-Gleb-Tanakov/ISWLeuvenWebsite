/* Runs next to the game and does nothing but take pictures of bodies, see bodiesReady.ts. That way the game never has
   to wait for them. */

import { ALBUMS, type AlbumName } from "./bodyAlbums";
import type { BodyPicture } from "./bodyPictures";

/* One picture that somebody needs. */
export interface BodyJob {
  name: AlbumName;
  pose: number;
  side: number;
}

export interface FinishedJob extends BodyJob {
  picture: BodyPicture;
}

/* The part of a worker that is needed here. The project has no types for the rest. */
interface WorkerSelf {
  onmessage: ((event: MessageEvent<BodyJob>) => void) | null;
  postMessage: (message: FinishedJob, transfer: Transferable[]) => void;
}

const worker = self as unknown as WorkerSelf;

worker.onmessage = ({ data: { name, pose, side } }) => {
  const picture = ALBUMS[name].take(pose, side);
  /* The game gets the pictures themselves and not a copy. */
  const buffers = picture.layers.flatMap(({ front, thick, colors, dyes }) => {
    return [front.buffer, thick.buffer, colors.buffer, dyes.buffer];
  });
  worker.postMessage({ name, pose, side, picture }, buffers as ArrayBuffer[]);
};
