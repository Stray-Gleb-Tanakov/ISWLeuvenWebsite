/* The pictures of the bodies (see bodyPictures.ts) take a while: about half a minute for every kind of monster
   on a slow computer. So another thread takes them, from the title screen on. Where that isn't possible the
   game does it itself, a bit in every frame. */

import { ALBUMS, type AlbumName } from "./bodyAlbums";
import type { BodyJob, FinishedJob } from "./bodyWorker";
import { NEXUS_FLOOR } from "./config";
import { HELPDESK_FLOOR } from "./helpdeskConfig";
import { STOREY_FLOOR } from "./storeyConfig";

/* The floors on which somebody can meet them. */
const LIVES_ON: Record<AlbumName, number[]> = {
  dayShift: [0, 2, 3, 4],
  dialUp: [2, 3],
  root: [STOREY_FLOOR],
  thinCaller: [HELPDESK_FLOOR],
  wideCaller: [HELPDESK_FLOOR],
  hound: [NEXUS_FLOOR],
};
/* These are in the film at the beginning. */
const IN_THE_FILM: AlbumName[] = ["dayShift", "hound", "dialUp"];
/* Enough to begin with. The others are in between. */
const FIRST_SIDES = [0, 8, 4, 12];
const OTHER_SIDES = [2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15];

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

export function jobsFor(floor: number): BodyJob[] {
  const names = Object.keys(ALBUMS) as AlbumName[];
  names.sort((first, second) => untilMet(first, floor) - untilMet(second, floor));
  const allPoses = (name: AlbumName, sides: number[]): BodyJob[] => {
    const poses = [...Array(ALBUMS[name].poses).keys()];
    return sides.flatMap((side) => poses.map((pose) => ({ name, pose, side })));
  };
  const first = floor === 0 ? IN_THE_FILM : names.filter((name) => untilMet(name, floor) === 0);
  return [
    ...first.flatMap((name) => allPoses(name, FIRST_SIDES)),
    ...names.flatMap((name) => allPoses(name, [...FIRST_SIDES, ...OTHER_SIDES])),
  ];
}

const isDone = ({ name, pose, side }: BodyJob): boolean => ALBUMS[name].has(pose, side);

/* ---------- who does it ---------- */

let jobs: BodyJob[] = [];
let plannedFor = -1;
/* Null: nobody has started yet. Empty: there is no other thread. */
let workers: Worker[] | null = null;
/* What the workers are doing at the moment. */
const underway = new Set<string>();
const keyOf = ({ name, pose, side }: BodyJob): string => `${name} ${pose} ${side}`;

function hireWorkers(): Worker[] {
  if (typeof Worker === "undefined") return [];
  const count = navigator.hardwareConcurrency >= CORES_FOR_TWO ? 2 : 1;
  try {
    return Array.from({ length: count }, () => {
      const worker = new Worker(new URL("./bodyWorker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<FinishedJob>) => {
        ALBUMS[data.name].keep(data.pose, data.side, data.picture);
        underway.delete(keyOf(data));
        giveWork(worker);
      };
      worker.onerror = sendHome;
      return worker;
    });
  } catch {
    return [];
  }
}

/* Everything is there, or something is wrong with them. Then the game does the rest itself. */
function sendHome() {
  workers?.forEach((worker) => worker.terminate());
  workers = [];
  underway.clear();
}

function nextJob(): BodyJob | null {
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
export function prepareBodies(floor: number) {
  if (floor !== plannedFor) {
    plannedFor = floor;
    jobs = jobsFor(floor).filter((job) => !isDone(job));
  }
  if (jobs.length === 0) return;
  if (workers === null) {
    workers = hireWorkers();
    for (let round = 0; round < JOBS_PER_WORKER; round++) workers.forEach(giveWork);
  }
  if (workers.length === 0) workInThisFrame();
}

function workInThisFrame() {
  const until = performance.now() + WORKS_FOR;
  for (let job = nextJob(); job; job = nextJob()) {
    if (!ALBUMS[job.name].make(job.pose, job.side, until)) return;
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
