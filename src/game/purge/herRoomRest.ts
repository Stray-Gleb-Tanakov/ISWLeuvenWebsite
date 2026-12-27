/* Nobody has to do anything in ISW-Chan's room. There's a beanbag to sit on, and a cat. */

import { distanceBetween } from "./geometry";
import { ABOUT_THE_CAT, SITTING } from "./herRoomTexts";
import { HER_ROOM } from "./specialConfig";
import type { Game, HerRoom, Point } from "./types";

export const BEANBAG: Point = { x: 1.38, y: 2.72 };
export const CAT: Point = { x: 3.62, y: 3.6 };
/* Right in front of it. That's as good as on it, because nobody sees their own legs. */
export const SEAT: Point = { x: 1.8, y: 2.56 };

export const isSitting = ({ herRoom }: Pick<Game, "herRoom">): boolean => (herRoom?.satDownAt ?? null) !== null;

export const secondsOnBeanbag = ({ herRoom, time }: Pick<Game, "herRoom" | "time">): number => {
  const satDownAt = herRoom?.satDownAt ?? null;
  return satDownAt === null ? 0 : time - satDownAt;
};

/* Only as long as she's there. */
function isInReach({ herRoom, player }: Game, thing: Point): boolean {
  const isFree = herRoom?.plug === "in" && herRoom.heldFor === 0;
  return isFree && distanceBetween(player, thing) < HER_ROOM.restReach;
}

export const canSitDown = (game: Game): boolean => !isSitting(game) && isInReach(game, BEANBAG);
export const canPetCat = (game: Game): boolean => !isSitting(game) && isInReach(game, CAT);

export function sitDown(game: Game) {
  game.herRoom!.satDownAt = game.time;
}

export function getUp(game: Game) {
  game.herRoom!.satDownAt = null;
  /* What she was going to say can wait a little longer. */
  game.herRoom!.nextLineAt = Math.max(game.herRoom!.nextLineAt, game.time + HER_ROOM.pauseAfterSitting);
}

export function petCat(game: Game) {
  const room = game.herRoom!;
  game.events.push({ type: "catPurrs", ...CAT });
  if (room.hasPetted) return;
  room.hasPetted = true;
  game.events.push({ type: "memory", line: ABOUT_THE_CAT });
}

/* She doesn't know what to do with somebody who only sits there. */
export function talkToSitting(game: Game, room: HerRoom) {
  const next = SITTING[room.saidSitting];
  if (!next || secondsOnBeanbag(game) < next.at) return;
  room.saidSitting++;
  game.events.push({ type: "memory", line: next.line });
  if (room.saidSitting === SITTING.length) game.events.push({ type: "achievement", id: "justSat" });
}
