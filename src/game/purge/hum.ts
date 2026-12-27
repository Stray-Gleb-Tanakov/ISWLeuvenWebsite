/* The stack of servers on the second floor. It hums so loudly that nobody next to it can hear anything else. */

import { HUM } from "./canteenConfig";
import { distanceBetween } from "./geometry";
import type { Game, Point, Prop } from "./types";

export const stackOf = ({ props }: Pick<Game, "props">): Prop | null => {
  return props.find(({ kind }) => kind === "serverStack") ?? null;
};

/* How much of a sound is left for others. */
export function shareHeard(game: Pick<Game, "props">, source: Point): number {
  const stack = stackOf(game);
  return stack && distanceBetween(stack, source) < HUM.hidesWithin ? HUM.share : 1;
}

/* Called every step. One long note after the other. */
export function updateHum(game: Game, seconds: number) {
  const stack = stackOf(game);
  if (!stack || distanceBetween(stack, game.player) > HUM.heardWithin) return;
  const notes = (time: number) => Math.floor(time / HUM.every);
  if (notes(game.time) === notes(game.time - seconds)) return;
  const isNextTo = distanceBetween(stack, game.player) < HUM.hidesWithin;
  game.events.push({ type: "serversHum", x: stack.x, y: stack.y, isNextTo });
}
