/* The copiers on the second floor. Every now and then one of them starts, warms up, and prints another copy of
   somebody from the Day Shift. Whoever pulls the plug has peace, and the staples that are still in it. */

import { startHunting } from "./awareness";
import { COPIER } from "./canteenConfig";
import { COLLEAGUES } from "./colleagues";
import { PLAYER } from "./config";
import { canReach, distanceBetween } from "./geometry";
import { takeItem } from "./player";
import { createRobot, dropItem } from "./spawn";
import { haveAllStopped } from "./peace";
import type { Game, Point, Prop } from "./types";

export const copiersIn = ({ props }: Pick<Game, "props">): Prop[] => props.filter(({ kind }) => kind === "copier");

export const isPluggedIn = ({ isEmpty }: Prop): boolean => !isEmpty;

/* Called every step. */
export function updateCopiers(game: Game, seconds: number) {
  if (haveAllStopped(game)) return;
  for (const copier of copiersIn(game).filter(isPluggedIn)) {
    if (copier.printingFor !== undefined) print(game, copier, seconds);
    else if (shouldStart(game, copier)) start(game, copier);
  }
}

function shouldStart(game: Game, copier: Prop): boolean {
  if (game.time < (copier.printsAt ?? Infinity)) return false;
  const copies = game.robots.filter(({ kind }) => kind === "copy").length;
  return copies < COPIER.mostCopies && distanceBetween(copier, game.player) < COPIER.range;
}

function start(game: Game, copier: Prop) {
  copier.printingFor = 0;
  copier.look = Math.floor(game.random() * COLLEAGUES.length);
  game.events.push({ type: "copierStarts", x: copier.x, y: copier.y });
}

function print(game: Game, copier: Prop, seconds: number) {
  copier.printingFor! += seconds;
  if (copier.printingFor! < COPIER.printTime) return;
  copier.printingFor = undefined;
  copier.printsAt = game.time + COPIER.pause + game.random() * COPIER.pauseSpread;
  const robot = createRobot(game, "copy", inFrontOf(copier), "patrol");
  Object.assign(robot, { look: copier.look, facing: copier.angle ?? 0 });
  game.robots.push(robot);
  game.events.push({ type: "copyPrinted", x: robot.x, y: robot.y });
  startHunting(game, robot);
}

function inFrontOf({ x, y, angle = 0 }: Prop): Point {
  return { x: x + Math.cos(angle) * COPIER.putsDown, y: y + Math.sin(angle) * COPIER.putsDown };
}

/* ---------- the plug ---------- */

export function copierInReach(game: Game): Prop | null {
  const isInReach = (copier: Prop) => isPluggedIn(copier) && canReach(game.player, copier, PLAYER.useReach);
  return copiersIn(game).find(isInReach) ?? null;
}

export function pullPlug(game: Game, copier: Prop) {
  copier.isEmpty = true;
  copier.printingFor = undefined;
  game.events.push({ type: "copierDies", x: copier.x, y: copier.y });
  if (!takeItem(game, "staples")) dropItem(game, "staples", inFrontOf(copier));
}
