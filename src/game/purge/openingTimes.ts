/* When everything happens in the opening, the animation before the first run. All times are in seconds since it
   began.

   It is one shot: through the office on an ordinary afternoon until somebody pulls the plug, down the lift
   shaft past every floor, and all the way up again. */

/* From 0 to 1 between two moments, slow at both ends. */
export function shareBetween(time: number, from: number, until: number): number {
  const share = Math.max(0, Math.min(1, (time - from) / (until - from)));
  return share * share * (3 - 2 * share);
}

/* ---------- the office ---------- */

export const FADES_IN_FOR = 0.9;
/* The camera glides from one end to the other. */
const GLIDE = { from: 1, until: 8.4, start: 2.2, end: 24.3 };
/* In minutes since midnight: 13:37 and 23:59. */
const CLOCK = { from: 1.6, until: 8.2, start: 817, end: 1439 };
/* One row of lamps after the other, always just before the camera gets there. */
export const LAMPS_GO_OUT_AT = [2.2, 3.6, 4.9, 6.2];
export const PLUG_AT = 9.2;
export const EYES_OPEN_AT = [10.4, 10.8, 11.1, 11.35, 11.8];
/* The floor breaks, and a moment later there isn't one. */
export const BREAKS_AT = 12.35;
export const FALLS_AT = 12.7;

/* Three places to stand still at, for people who don't want the camera to move. */
const CALM_PLACES = [
  { until: 3.2, x: 2.2 },
  { until: 6.4, x: 13 },
  { until: Infinity, x: 24.3 },
];
const CALM_FADE = 0.35;

export interface OfficeView {
  /* Where the camera is. */
  x: number;
  /* From 0 to 1. */
  darkness: number;
}

export function officeAt(time: number, isCalm: boolean): OfficeView {
  const fadeIn = 1 - shareBetween(time, 0, FADES_IN_FOR);
  if (!isCalm) {
    const share = shareBetween(time, GLIDE.from, GLIDE.until);
    return { x: GLIDE.start + (GLIDE.end - GLIDE.start) * share, darkness: fadeIn };
  }
  const { x } = CALM_PLACES.find(({ until }) => time < until)!;
  const toNextCut = Math.min(...CALM_PLACES.map(({ until }) => Math.abs(time - until)));
  return { x, darkness: Math.max(fadeIn, 1 - toNextCut / CALM_FADE) };
}

/* What the clock on the wall says. */
export function clockAt(time: number): string {
  const share = Math.max(0, Math.min(1, (time - CLOCK.from) / (CLOCK.until - CLOCK.from)));
  const minutes = Math.round(CLOCK.start + (CLOCK.end - CLOCK.start) * share);
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  return `${twoDigits(Math.floor(minutes / 60))}:${twoDigits(minutes % 60)}`;
}

/* ---------- what she types ---------- */

/* She doesn't get to finish it. */
const LAST_WORDS = "hello? is anybody still th";
const TYPES_FROM = 7;
const LETTERS_PER_SECOND = 13;

/* When each of her letters appears. */
export const LETTERS_AT = Array.from(LAST_WORDS, (_, index) => TYPES_FROM + (index + 1) / LETTERS_PER_SECOND);

export function lastWordsAt(time: number): string | null {
  if (time < TYPES_FROM || time >= PLUG_AT) return null;
  return LAST_WORDS.slice(0, Math.floor((time - TYPES_FROM) * LETTERS_PER_SECOND));
}

/* ---------- the shaft ---------- */

export const DOOR_COUNT = 6;
const FIRST_DOOR = -14;
const DOORS_APART = 15;
/* The camera is this far above the floor when it's right in front of a door. */
const EYE_HEIGHT = 1.05;
/* How high the floor behind a door is. The fall starts at 0. */
export const doorBottom = (door: number) => FIRST_DOOR - door * DOORS_APART;

/* In tiles per second. In front of a door the time almost stands still. */
const SLOW = 3.1;
const FAST = 36;
const GRAVITY = 30;
/* How close to a door it gets slow, and from where on it's as fast as it can be. */
const SLOW_WITHIN = 1.1;
const FAST_FROM = 4.4;
const STEP = 1 / 120;

const lookingInto = (door: number) => doorBottom(door) + EYE_HEIGHT;
const LAST_HEIGHT = lookingInto(DOOR_COUNT - 1);

function fastestAt(height: number): number {
  const doors = Array.from({ length: DOOR_COUNT }, (_, door) => Math.abs(height - lookingInto(door)));
  const share = shareBetween(Math.min(...doors), SLOW_WITHIN, FAST_FROM);
  const speed = SLOW + (FAST - SLOW) * share;
  /* The last one is the bottom. */
  return Math.min(speed, 0.2 + (height - LAST_HEIGHT) * 2.6);
}

/* The height after every step of the fall. */
function simulateFall(): number[] {
  const heights: number[] = [];
  let height = 0;
  let speed = 0;
  while (height - LAST_HEIGHT > 0.01) {
    heights.push(height);
    speed = Math.min(speed + GRAVITY * STEP, fastestAt(height));
    height -= speed * STEP;
  }
  return heights;
}

const FALL = simulateFall();
const RISE_TIME = 2.1;
/* With less movement there is a still picture of every floor instead. */
const CALM_STAY = 1.7;

export interface Timeline {
  isCalm: boolean;
  /* The end of the fall. */
  landsAt: number;
  eyesOpenAt: number;
  jumpsAt: number;
  risesAt: number;
  /* The doors of the lift are in front of everything from here on. */
  doorsAt: number;
  endsAt: number;
}

export function createTimeline(isCalm: boolean): Timeline {
  const fallTime = isCalm ? (DOOR_COUNT - 1) * CALM_STAY + 0.5 : FALL.length * STEP;
  const landsAt = FALLS_AT + fallTime;
  const jumpsAt = landsAt + 2;
  const risesAt = jumpsAt + 0.36;
  const doorsAt = risesAt + (isCalm ? 0.6 : RISE_TIME);
  return { isCalm, landsAt, eyesOpenAt: landsAt + 0.5, jumpsAt, risesAt, doorsAt, endsAt: doorsAt + 0.9 };
}

export interface ShaftMoment {
  height: number;
  /* In tiles per second, down is negative. */
  speed: number;
  darkness: number;
}

/* How much the picture shakes, from 0 to 1: when the floor breaks, when he jumps, and all the way up. */
export function shakeAt(time: number, { isCalm, jumpsAt, risesAt, doorsAt }: Timeline): number {
  if (isCalm) return 0;
  if (time >= BREAKS_AT && time < FALLS_AT) return 0.9;
  if (time >= jumpsAt && time < risesAt + 0.25) return 1;
  return time >= risesAt && time < doorsAt ? 0.3 : 0;
}

export function shaftAt(time: number, timeline: Timeline): ShaftMoment {
  if (timeline.isCalm) return calmShaftAt(time, timeline);
  const { landsAt, risesAt, doorsAt } = timeline;
  if (time >= risesAt) {
    const heightAt = (moment: number) => LAST_HEIGHT * (1 - shareBetween(moment, risesAt, doorsAt));
    const speed = (heightAt(time + STEP) - heightAt(time)) / STEP;
    return { height: heightAt(time), speed, darkness: shareBetween(time, doorsAt - 0.2, doorsAt) };
  }
  const fadeIn = 1 - shareBetween(time, FALLS_AT, FALLS_AT + 0.4);
  if (time >= landsAt) return { height: LAST_HEIGHT, speed: 0, darkness: 0 };
  const step = Math.min(FALL.length - 2, Math.floor((time - FALLS_AT) / STEP));
  return { height: FALL[step], speed: (FALL[step + 1] - FALL[step]) / STEP, darkness: fadeIn };
}

function calmShaftAt(time: number, { risesAt }: Timeline): ShaftMoment {
  const stay = (time - FALLS_AT) / CALM_STAY;
  const door = Math.min(DOOR_COUNT - 1, Math.floor(stay));
  const isLast = door === DOOR_COUNT - 1;
  const inStay = (stay - door) * CALM_STAY;
  const fadeOut = isLast ? risesAt - time : CALM_STAY - inStay;
  const darkness = 1 - Math.max(0, Math.min(1, Math.min(inStay, fadeOut) / CALM_FADE));
  return { height: lookingInto(door), speed: 0, darkness };
}
