/* Runs next to the game and does nothing but take pictures, see bodiesReady.ts. That way the game never has to wait for
   them. */

import { ALBUMS } from "./bodyAlbums";
import { takeIceMaps } from "./iceMaps";
import { isForFilm, isForIce, type FinishedJob, type Job } from "./pictureJobs";
import { takeHands } from "./stuckHands";
import { takeFilmPicture } from "./swallowFilm";

/* The part of a worker that is needed here. The project has no types for the rest. */
interface WorkerSelf {
  onmessage: ((event: MessageEvent<Job>) => void) | null;
  postMessage: (message: FinishedJob, transfer: Transferable[]) => void;
}

const worker = self as unknown as WorkerSelf;

function doJob(job: Job): FinishedJob {
  if (isForFilm(job)) return { ...job, cells: takeFilmPicture(job.film) };
  if (!isForIce(job)) return { ...job, picture: ALBUMS[job.name].take(job.pose, job.side) };
  return job.ice === "hands" ? { ...job, hands: takeHands() } : { ...job, maps: takeIceMaps(job.ice === "with") };
}

/* Everything big in it. The game gets these themselves and not a copy. */
function buffersIn(value: unknown): ArrayBuffer[] {
  if (ArrayBuffer.isView(value)) return [value.buffer as ArrayBuffer];
  if (value === null || typeof value !== "object" || value instanceof Map) return [];
  return Object.values(value).flatMap(buffersIn);
}

worker.onmessage = ({ data }) => {
  const finished = doJob(data);
  worker.postMessage(finished, [...new Set(buffersIn(finished))]);
};
