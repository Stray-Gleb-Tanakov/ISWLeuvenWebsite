/* What somebody sees while the Night Shift shakes them: where their eyes are, and the film from shakingFilm.ts in front
   of the real room. */

import { shareBetween } from "./bodyShapes";
import type { HeldView } from "./camera";
import { playFilm } from "./filmView";
import { normalizeAngle } from "./geometry";
import { eyesOf } from "./player";
import { rollScreen } from "./screenRoll";
import type { Color, Screen } from "./screen";
import { eyesAt, momentAt, SHAKING } from "./shaking";
import { shakingFilm } from "./shakingFilm";
import type { Game, Grab, Robot } from "./types";

/* The same amber as its eyes in nightShiftModel.ts. */
const EYES: Color = [240, 164, 52];
/* Also without a flashlight there has to be something to see. */
const LEAST_LIGHT = 1.12;
const MOST_LIGHT = 1.5;
/* How far everything leans over from one push to the next, in radians. */
const ROLLS = 0.05;
/* The film takes over while they are still being turned around, when nobody can look closely. */
const TAKES_OVER = { from: SHAKING.turnsFor - 0.06, until: SHAKING.turnsFor + 0.02 };

const isShaking = ({ grab, status }: Pick<Game, "grab" | "status">): boolean => {
  return grab?.by === "night" && status === "playing";
};

/* Then it doesn't have to be drawn as a body any more. */
export function isInFilm(game: Game, robot: Robot): boolean {
  const { grab } = game;
  if (!grab || !isShaking(game) || grab.robotId !== robot.id) return false;
  return grab.time >= TAKES_OVER.until && shakingFilm.isReady;
}

/* Which moment of the loop this is. It stands still while it looks at them, and always for whoever doesn't want any
   shaking. */
function momentOfLoop({ time, letsGoAt, isFirst }: Grab, isCalm: boolean): number {
  const isStill = isCalm || (letsGoAt !== null && isFirst);
  return isStill ? 0 : Math.max(0, time - SHAKING.turnsFor) % SHAKING.loop;
}

export interface ShakenView extends HeldView {
  /* In radians. */
  roll: number;
  /* What the film has to show, and how much of it is there. */
  moment: number;
  film: number;
}

const mix = (from: number, to: number, share: number): number => from + (to - from) * share;

/* From their own feet into its hands. Null while nobody is in them. */
export function shakenView(game: Game, isCalm: boolean): ShakenView | null {
  const { grab, player } = game;
  const robot = game.robots.find(({ id }) => id === grab?.robotId);
  if (!robot || !grab || !isShaking(game)) return null;
  const moment = momentOfLoop(grab, isCalm);
  const eyes = eyesAt(moment);
  const lifted = shareBetween(grab.time, 0, SHAKING.turnsFor);
  const there = robot.facing + Math.PI;
  return {
    x: mix(player.x, robot.x + Math.cos(robot.facing) * eyes.ahead, lifted),
    y: mix(player.y, robot.y + Math.sin(robot.facing) * eyes.ahead, lifted),
    z: mix(eyesOf(player).z, robot.z + eyes.height, lifted),
    angle: player.angle + normalizeAngle(there - player.angle) * lifted,
    pitch: mix(player.pitch, Math.tan(eyes.tilt), lifted),
    roll: isCalm ? 0 : momentAt(moment).whip * ROLLS * lifted,
    moment,
    film: shareBetween(grab.time, TAKES_OVER.from, TAKES_OVER.until),
  };
}

export function drawShaking(screen: Screen, { moment, film, roll }: ShakenView, light: number) {
  const cells = shakingFilm.isReady ? shakingFilm.at(moment) : null;
  const bright = Math.max(LEAST_LIGHT, Math.min(MOST_LIGHT, light * 1.35));
  if (cells && film > 0) playFilm(screen, cells, { bright, glow: EYES, isThere: film });
  rollScreen(screen, roll);
}

/* From 0, open, to 1, shut. */
export function eyelidsAfter(eyelids: number, { grab }: Pick<Game, "grab">, seconds: number): number {
  const isShutting = grab?.by === "night" && grab.letsGoAt !== null && grab.time >= grab.letsGoAt;
  if (isShutting) return Math.min(1, eyelids + seconds / SHAKING.eyesShutIn);
  return Math.max(0, eyelids - seconds / SHAKING.eyesOpenIn);
}
