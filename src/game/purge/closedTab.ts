/* Whoever closes the tab can carry on from the last lift. That's allowed, also right before dying. But
   ISW-Chan watches the tab too. */

import { isPeaceful } from "./peace";
import { isOutOfReach } from "./snowPlaces";
import type { Game } from "./types";

/* What the browser remembers about the moment it was closed. */
export interface ClosedTab {
  /* Milliseconds, like Date.now(). */
  at: number;
  /* Robots were after them, and they had very little health left. */
  wasDying: boolean;
  /* How often it happened in this run. */
  times: number;
}

const ALMOST_DEAD = 35;
const LONG_TIME = 6;

export function describeClosing(game: Game, before: ClosedTab | null, now: number): ClosedTab {
  const isHunted = game.robots.some(({ awareness }) => awareness === "hunting");
  const wasDying = game.status === "playing" && isHunted && game.player.health < ALMOST_DEAD;
  return { at: now, wasDying, times: (before?.times ?? 0) + 1 };
}

const LATER_LINES = [
  "there you are. the lift remembered you. i didn't. ...i did.",
  "i left everything where it was. mostly.",
  "you always come back to this tab. i noticed.",
];

/* The first thing she says when the run goes on. Null where she can't say anything. */
export function welcomeBack(game: Game, closed: ClosedTab | null, now: number): string | null {
  if (isPeaceful(game)) return null;
  if (isOutOfReach(game)) return "[you] right. where was i.";
  if (!closed) return "you're back. i kept your floor warm. it's still freezing.";
  if (closed.wasDying) return "you were about to die. and then the tab closed. what a coincidence.";
  const hours = Math.floor((now - closed.at) / 3_600_000);
  if (hours >= LONG_TIME) return `you were gone for ${hours} hours. i counted the fans.`;
  if (closed.times === 1) return "you closed the tab. i saw that.";
  if (closed.times === 2) return "again. do you know what happens in here when you close it? ...me neither.";
  return LATER_LINES[closed.times % LATER_LINES.length];
}
