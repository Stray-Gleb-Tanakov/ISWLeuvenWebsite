/* The pictures of the monsters (bodyPictures.ts), of the people in the ICE and of the film in swallowFilm.ts take a
   while: about two minutes for all of them. So another thread takes them, from the title screen on, and only those that
   somebody can meet on this floor or on the next one. Where that isn't possible the game does it itself, a bit in every
   frame. */

import { ALBUMS, type AlbumName } from "./bodyAlbums";
import { CANTEEN_FLOOR } from "./canteenConfig";
import { NEXUS_FLOOR } from "./config";
import { HELPDESK_FLOOR } from "./helpdeskConfig";
import { ICE } from "./iceConfig";
import { hasIceMaps, keepIceMaps, makeIceMaps } from "./iceMaps";
import { isForFilm, isForIce, type FinishedJob, type IceJob, type Job } from "./pictureJobs";
import { STOREY_FLOOR } from "./storeyConfig";
import { hasHands, keepHands, makeHands } from "./stuckHands";
import {
  hasFilmPicture,
  keepFilmPicture,
  makeFilmPicture,
  REST_OF_FILM,
  ROUGH_FILM,
} from "./swallowFilm";

/* The floors on which somebody can meet them. */
const LIVES_ON: Record<AlbumName, number[]> = {
  dayShift: [0, 2, 3, 4],
  lunch: [CANTEEN_FLOOR],
  dialUp: [2, 3],
  /* Two of them stand in the snow, before the third floor. */
  rack: [1, 2, 3],
  /* In the dark room after the fourth. */
  off: [3],
  root: [STOREY_FLOOR],
  thinCaller: [HELPDESK_FLOOR],
  wideCaller: [HELPDESK_FLOOR],
  hound: [NEXUS_FLOOR],
};
/* These are in the film at the beginning, see opening.ts. */
export const IN_THE_OPENING: AlbumName[] = ["dayShift", "rack", "hound", "dialUp"];
/* Enough to begin with. The others are in between. */
const FIRST_SIDES = [0, 8, 4, 12];
const OTHER_SIDES = [2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15];

/* What it looks like when the Lunch Break eats somebody. */
const filmJobs = (pictures: number[]): Job[] => pictures.map((film) => ({ film }));

/* Milliseconds per frame, if there is no other thread. */
const WORKS_FOR = 3;
/* Every worker always has something waiting. */
const JOBS_PER_WORKER = 2;
/* A computer with this many cores has enough left for a second one. */
const CORES_FOR_TWO = 6;

/* ---------- what comes first ---------- */

/* How long it takes until somebody gets there. Whatever is on the floors before is only needed on the way back. */
function untilMet(name: AlbumName, floor: number): number {
  const ahead = LIVES_ON[name].filter((home) => home >= floor);
  return ahead.length > 0 ? Math.min(...ahead) - floor : 100;
}

/* Whoever is further away than this many floors can wait. Most runs never get there. */
const FLOORS_AHEAD = 1;

/* alsoNeeded is for somebody who isn't on any of these floors, like the dog on the way up. */
export function jobsFor(floor: number, alsoNeeded: readonly AlbumName[] = [], isInTheIce = false): Job[] {
  const allPoses = (name: AlbumName, sides: number[]): Job[] => {
    const poses = [...Array(ALBUMS[name].poses).keys()];
    return sides.flatMap((side) => poses.map((pose) => ({ name, pose, side })));
  };
  const soon = (Object.keys(ALBUMS) as AlbumName[])
    .filter((name) => untilMet(name, floor) <= FLOORS_AHEAD)
    .sort((first, second) => untilMet(first, floor) - untilMet(second, floor));
  const names = [...new Set([...alsoNeeded, ...soon])];
  const isHere = (name: AlbumName) => alsoNeeded.includes(name) || untilMet(name, floor) === 0;
  const ice: Job[] = Math.abs(floor - ICE.floor) <= FLOORS_AHEAD ? iceJobs(isInTheIce) : [];
  return [
    ...names.filter(isHere).flatMap((name) => allPoses(name, FIRST_SIDES)),
    ...ice,
    ...(floor === CANTEEN_FLOOR ? filmJobs(ROUGH_FILM) : []),
    ...names.flatMap((name) => allPoses(name, [...FIRST_SIDES, ...OTHER_SIDES])),
    ...(names.includes("lunch") ? [...filmJobs(ROUGH_FILM), ...filmJobs(REST_OF_FILM)] : []),
  ];
}

const iceJobs = (isInTheIce: boolean): IceJob[] => [{ ice: isInTheIce ? "with" : "without" }, { ice: "hands" }];

const hasIce = ({ ice }: IceJob): boolean => (ice === "hands" ? hasHands() : hasIceMaps(ice === "with"));

const isDone = (job: Job): boolean => {
  if (isForIce(job)) return hasIce(job);
  return isForFilm(job) ? hasFilmPicture(job.film) : ALBUMS[job.name].has(job.pose, job.side);
};

/* ---------- who does it ---------- */

let jobs: Job[] = [];
let plannedFor = "";
/* Null: nobody has started yet. Empty: there is no other thread. */
let workers: Worker[] | null = null;
/* False once something has gone wrong with them. */
let areWorkersFine = true;
/* What the workers are doing at the moment. */
const underway = new Set<string>();
const keyOf = (job: Job): string => {
  if (isForIce(job)) return `ice ${job.ice}`;
  return isForFilm(job) ? `film ${job.film}` : `${job.name} ${job.pose} ${job.side}`;
};

function hireWorkers(): Worker[] {
  if (typeof Worker === "undefined") {
    areWorkersFine = false;
    return [];
  }
  const count = navigator.hardwareConcurrency >= CORES_FOR_TWO ? 2 : 1;
  try {
    return Array.from({ length: count }, () => {
      const worker = new Worker(new URL("./bodyWorker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<FinishedJob>) => {
        keep(data);
        underway.delete(keyOf(data));
        giveWork(worker);
      };
      worker.onerror = () => {
        areWorkersFine = false;
        sendHome();
      };
      return worker;
    });
  } catch {
    areWorkersFine = false;
    return [];
  }
}

function keep(data: FinishedJob) {
  if ("cells" in data) keepFilmPicture(data.film, data.cells);
  else if ("maps" in data) keepIceMaps(data.ice === "with", data.maps);
  else if ("hands" in data) keepHands(data.hands);
  else ALBUMS[data.name].keep(data.pose, data.side, data.picture);
}

/* Everything is there, or something is wrong with them. Then the game does the rest itself. */
function sendHome() {
  workers?.forEach((worker) => worker.terminate());
  workers = [];
  underway.clear();
}

function nextJob(): Job | null {
  while (jobs.length > 0 && isDone(jobs[0])) jobs.shift();
  return jobs.find((job) => !isDone(job) && !underway.has(keyOf(job))) ?? null;
}

function giveWork(worker: Worker) {
  const job = nextJob();
  if (job) {
    underway.add(keyOf(job));
    worker.postMessage(job);
  } else if (underway.size === 0) {
    sendHome();
  }
}

/* Called from the title screen on, and then in every frame. */
export function prepareBodies(floor: number, alsoNeeded: readonly AlbumName[] = [], isInTheIce = false) {
  const plan = `${floor} ${alsoNeeded} ${isInTheIce}`;
  if (plan !== plannedFor) {
    plannedFor = plan;
    jobs = jobsFor(floor, alsoNeeded, isInTheIce).filter((job) => !isDone(job));
    /* Whoever has been sent home is needed again, and nobody sits around while there is something to do. */
    if (workers?.length === 0 && areWorkersFine) workers = null;
    else workers?.forEach(giveWork);
  }
  if (jobs.length === 0) return;
  if (workers === null) {
    workers = hireWorkers();
    for (let round = 0; round < JOBS_PER_WORKER; round++) workers.forEach(giveWork);
  }
  if (workers.length === 0) workInThisFrame();
}

function make(job: Job, until: number): boolean {
  if (isForFilm(job)) return makeFilmPicture(job.film, until);
  if (!isForIce(job)) return ALBUMS[job.name].make(job.pose, job.side, until);
  return job.ice === "hands" ? makeHands(until) : makeIceMaps(job.ice === "with", until);
}

function workInThisFrame() {
  const until = performance.now() + WORKS_FOR;
  for (let job = nextJob(); job; job = nextJob()) {
    if (!make(job, until)) return;
  }
}

/* Whether it can be seen from everywhere, even if not all sides are there yet. */
export function hasBody(name: AlbumName): boolean {
  const album = ALBUMS[name];
  for (let pose = 0; pose < album.poses; pose++) {
    if (!FIRST_SIDES.every((side) => album.has(pose, side))) return false;
  }
  return true;
}
