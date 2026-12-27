/* Copies: the copiers on the second floor still work, and they print people. A copy is as thin as the paper
   it's made of, makes no sound, and walks with its edge to the front, so there's nothing but a thin white line
   in the dark until it's close. Then it wraps itself around the player's head. One cut and it's only paper. And
   paper is what the Lunch Break likes best. */

import { makeNoise } from "./awareness";
import { COPY } from "./canteenConfig";
import { LOUDNESS } from "./config";
import { damagePlayer } from "./damage";
import { distanceBetween } from "./geometry";
import { angleToChase, walk, type View } from "./robotActions";
import { colleagueOf } from "./colleagues";
import type { Game, Input, Robot } from "./types";

export function updateCopy(game: Game, robot: Robot, view: View, seconds: number) {
  /* There is only space for one. */
  if (game.wrapped || game.grab) return;
  rustle(game, robot, view, seconds);
  const isLevel = Math.abs(robot.z - game.player.z) < 0.7;
  if (view.distance < COPY.wrapsWithin && isLevel && !game.hiding) {
    wrapAround(game, robot);
    return;
  }
  walk(game, robot, angleToChase(game, robot, view), seconds);
}

/* Only from close by, and only for somebody who listens. */
function rustle(game: Game, robot: Robot, view: View, seconds: number) {
  const beats = (time: number) => Math.floor(time / COPY.rustlesEvery);
  if (view.distance > COPY.rustleRange || beats(robot.age) === beats(robot.age - seconds)) return;
  game.events.push({ type: "copyRustles", x: robot.x, y: robot.y });
}

/* From 0, its edge to the front, to 1, when it's so close that it doesn't have to hide any more. */
export function howFarTurned({ player }: Pick<Game, "player">, robot: Robot): number {
  if (robot.stunTime > 0) return 1;
  const { edgeUntil, turnedAt } = COPY;
  const share = (edgeUntil - distanceBetween(robot, player)) / (edgeUntil - turnedAt);
  return Math.max(0, Math.min(1, share));
}

/* A staple through the foot. */
export function pinDown(game: Game, robot: Robot) {
  robot.stunTime = COPY.pinnedFor;
  game.events.push({ type: "copyPinned", x: robot.x, y: robot.y });
}

/* ---------- around the head ---------- */

function wrapAround(game: Game, robot: Robot) {
  robot.health = 0;
  game.wrapped = { look: robot.look, time: 0, tornFor: 0 };
  game.events.push({ type: "copyWraps", look: robot.look });
  /* Nobody stays quiet with paper over their face. */
  makeNoise(game, game.player, LOUDNESS.running);
}

/* Called every step. */
export function updateWrapped(game: Game, input: Input, seconds: number) {
  const { wrapped, player } = game;
  if (!wrapped) return;
  const before = wrapped.time;
  wrapped.time += seconds;
  const hurts = (time: number) => Math.floor(time / COPY.wrapHurtsEvery);
  if (hurts(before) !== hurts(wrapped.time)) {
    damagePlayer(game, COPY.wrapDamage, player, `a copy of ${colleagueOf(wrapped.look).name}. paper isn't air`);
  }
  wrapped.tornFor = input.use ? wrapped.tornFor + seconds : 0;
  if (wrapped.tornFor < COPY.tearTime) return;
  game.wrapped = null;
  game.wrecks.push({ x: player.x, y: player.y, kind: "copy", look: wrapped.look });
  game.events.push({ type: "wrapTorn" });
}
