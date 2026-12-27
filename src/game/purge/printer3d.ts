/* The club's 3D printer. Somebody has left something in its queue. */

import { makeNoise } from "./awareness";
import { CLUB, PRINTER, PRINTS } from "./clubConfig";
import { LOUDNESS } from "./config";
import { angleTo, distanceBetween, moveAtAngle, normalizeAngle } from "./geometry";
import { bodyOf } from "./player";
import { dropItem } from "./spawn";
import type { Game, Prop } from "./types";
import { findInReach, isLevelWith } from "./clubThings";

/* Null once it's empty, or while it's busy. */
export function printerInReach(game: Game): Prop | null {
  const printer = findInReach(game, "printer3d");
  return printer && !printer.isEmpty && printer.openedAt === undefined ? printer : null;
}

export function startPrinting(game: Game, prop: Prop) {
  prop.openedAt = game.time;
  game.events.push({ type: "printStarts", x: prop.x, y: prop.y });
}

/* From 0 to 1, or null when it isn't doing anything. */
export function printProgress({ time }: Pick<Game, "time">, { openedAt, isEmpty }: Prop): number | null {
  if (isEmpty || openedAt === undefined) return null;
  return Math.min(1, (time - openedAt) / CLUB.printTime);
}

/* Called every step. */
export function updatePrinters(game: Game, seconds: number) {
  for (const prop of game.props) {
    if (prop.kind !== "printer3d") continue;
    keepOut(game, prop);
    const progress = printProgress(game, prop);
    if (progress === null) continue;
    hum(game, prop, seconds);
    if (progress === 1) finish(game, prop);
  }
}

/* It isn't loud, but it goes on for a while. */
function hum(game: Game, prop: Prop, seconds: number) {
  const { openedAt = 0, x, y } = prop;
  const hums = (time: number) => Math.floor((time - openedAt) / CLUB.printerHumsEvery);
  if (hums(game.time) === hums(game.time - seconds)) return;
  game.events.push({ type: "printerMoves", x, y });
  makeNoise(game, prop, LOUDNESS.running);
}

function finish(game: Game, prop: Prop) {
  const { x, y, angle = 0, look = 0 } = prop;
  prop.isEmpty = true;
  dropItem(game, PRINTS[look % PRINTS.length], {
    x: x + Math.cos(angle) * PRINTER.dropsInFront,
    y: y + Math.sin(angle) * PRINTER.dropsInFront,
  });
  game.events.push({ type: "printDone", x, y });
}

/* Nobody walks through it. There's a wall behind it, so the way out is to the front or to one of the sides. */
function keepOut(game: Game, prop: Prop) {
  const { player, level } = game;
  const { angle: facing = 0 } = prop;
  if (game.hiding || !isLevelWith(game, prop)) return;
  const distance = distanceBetween(prop, player);
  if (distance > 1) return;
  const turn = normalizeAngle(angleTo(prop, player) - facing);
  const ahead = Math.cos(turn) * distance;
  const beside = Math.sin(turn) * distance;
  const [closest] = [
    { angle: facing, by: PRINTER.toFront - ahead },
    { angle: facing + Math.PI / 2, by: PRINTER.toSide - beside },
    { angle: facing - Math.PI / 2, by: PRINTER.toSide + beside },
  ].sort((first, second) => first.by - second.by);
  if (closest.by > 0) moveAtAngle(level, player, closest.angle, closest.by, bodyOf(player));
}
