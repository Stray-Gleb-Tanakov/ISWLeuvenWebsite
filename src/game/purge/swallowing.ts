/* The end of whoever is too weak to tear themselves loose from the Lunch Break. It lifts them up, tips its head back
   and pushes them in, head first. In here is what happens when, and where the eyes are on the way. The pictures of it
   are in swallowFilm.ts. */

import { angleTo, normalizeAngle } from "./geometry";
import { headOfLunch } from "./lunchPoses";
import { outOfPosture } from "./bodyShapes";
import type { Vector } from "./model";
import type { Game, Robot } from "./types";

/* Seconds since the player died. */
export const SWALLOW = {
  /* It takes them in both hands. */
  headBackAt: 0.16,
  /* They hang above its mouth. */
  liftedAt: 0.86,
  /* It has had a good look at them, or it would have, with eyes. */
  goesInAt: 1.5,
  jawShutsAt: 1.95,
  /* Its teeth are behind them now, and the blades are not. */
  isInAt: 2.42,
  shredsAt: 2.36,
  darkAt: 3.05,
  overAt: 3.45,
};

/* How far the jaw is open once it has shut. There is somebody in between. */
const BITTEN = 0.34;

const mix = (from: number, to: number, share: number): number => from + (to - from) * share;

/* From 0 to 1 between two moments, slow at both ends. */
export function shareBetween(time: number, from: number, to: number): number {
  const share = Math.max(0, Math.min(1, (time - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

/* 1 is as far as it goes. */
export const jawAt = (time: number): number => mix(1, BITTEN, shareBetween(time, SWALLOW.jawShutsAt, SWALLOW.isInAt));

/* The motor gets faster and faster. In turns of the blades. */
export const bladesAt = (time: number): number => time * 0.5 + time * time * 0.42;

/* ---------- the way in ---------- */

/* Seen from the robot: in front of it, and above the ground. The tilt is in radians, down is negative. */
export interface EyePlace {
  ahead: number;
  height: number;
  tilt: number;
}

/* In the space of its head: in front of the hinge of the jaw, and above it. */
const HANGING = { ahead: 0.4, up: -0.02 };
const LOOKING_IN = { ahead: 0.31, up: -0.05 };
const BETWEEN_THE_TEETH = { ahead: 0.112, up: -0.065 };
/* Not straight ahead, but down its throat. */
const LOOKS_DOWN = -0.1;

function placeInHead(ahead: number, up: number): EyePlace {
  const { posture } = headOfLunch("feeding");
  const [, y, z]: Vector = outOfPosture(posture, [0, ahead, up]);
  return { ahead: y, height: z, tilt: LOOKS_DOWN - posture.pitch! };
}

/* Once they hang above its mouth this is always the same, so there can be a film of it. */
export function eyesInFilm(time: number): EyePlace {
  const looking = shareBetween(time, SWALLOW.liftedAt - 0.2, SWALLOW.goesInAt + 0.1);
  /* Slowly at first, and then all at once. */
  const going = Math.max(0, Math.min(1, (time - SWALLOW.goesInAt) / (SWALLOW.isInAt - SWALLOW.goesInAt)));
  const ahead = mix(HANGING.ahead, LOOKING_IN.ahead, looking);
  const up = mix(HANGING.up, LOOKING_IN.up, looking);
  const share = going ** 1.7;
  return placeInHead(mix(ahead, BETWEEN_THE_TEETH.ahead, share), mix(up, BETWEEN_THE_TEETH.up, share));
}

/* ---------- in the game ---------- */

export function eaterOf({ bodyFall, robots }: Pick<Game, "bodyFall" | "robots">): Robot | null {
  if (bodyFall?.eatenBy === undefined) return null;
  return robots.find(({ id }) => id === bodyFall.eatenBy) ?? null;
}

export interface SwallowedView {
  x: number;
  y: number;
  /* Of the eyes, as an absolute height. */
  z: number;
  angle: number;
  pitch: number;
}

/* Null as long as nobody is being eaten. */
export function swallowedView(game: Game): SwallowedView | null {
  const robot = eaterOf(game);
  if (!robot) return null;
  const { player, bodyFall } = game;
  const { time, eyesWere } = bodyFall!;
  const place = eyesInFilm(time);
  const lifted = shareBetween(time, 0, SWALLOW.liftedAt);
  /* It isn't careful. */
  const jerk = Math.sin(time * 19) * 0.012 * (1 - shareBetween(time, 0.2, SWALLOW.liftedAt));
  const turn = normalizeAngle(angleTo(player, robot) - player.angle);
  const there = robot.facing + Math.PI;
  const angle = player.angle + turn;
  return {
    x: mix(player.x, robot.x + Math.cos(robot.facing) * place.ahead, lifted),
    y: mix(player.y, robot.y + Math.sin(robot.facing) * place.ahead, lifted),
    z: mix(eyesWere ?? player.z, robot.z + place.height, lifted) + jerk,
    angle: angle + normalizeAngle(there - angle) * lifted,
    pitch: mix(player.pitch, Math.tan(place.tilt), lifted),
  };
}
