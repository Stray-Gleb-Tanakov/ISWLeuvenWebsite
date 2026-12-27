/* Every radiator in the building is on the same pipe. Whoever knocks on one of them gets an answer: one knock for
   everybody who is still on duty. Nobody ever says who that is. */

import { makeNoise } from "./awareness";
import { KNOCKING, LOUDNESS, PLAYER } from "./config";
import { canReach, distanceBetween } from "./geometry";
import type { Game, Prop } from "./types";
import { hangOnWall, isFreeSpot, isOnCabinet, wallSpots } from "./wallSpots";

export function hangUpRadiators(game: Game) {
  const { level, random } = game;
  const spots = wallSpots(level).filter((spot) => !isOnCabinet(level, spot));
  for (let count = 0; count < KNOCKING.radiators; count++) {
    const free = spots.filter((spot) => {
      const isFar = findRadiators(game).every((other) => distanceBetween(other, spot) > KNOCKING.apart);
      return isFar && isFreeSpot(game, spot, KNOCKING.elbowRoom);
    });
    if (free.length === 0) return;
    game.props.push(hangOnWall("riser", free[Math.floor(random() * free.length)], KNOCKING.toWall));
  }
}

const findRadiators = ({ props }: Pick<Game, "props">) => props.filter(({ kind }) => kind === "riser");

export function radiatorInReach(game: Game): Prop | null {
  return findRadiators(game).find((radiator) => canReach(game.player, radiator, PLAYER.useReach)) ?? null;
}

/* Everybody whose battery is still in, whether they're standing or lying down. */
export const countAwake = ({ shift, timeCards }: Pick<Game, "shift" | "timeCards">): number => {
  return shift.filter((look) => !timeCards.some((card) => card.look === look)).length;
};

export function knockOnRadiator(game: Game, radiator: Prop) {
  const { knocking, time } = game;
  /* One question at a time. */
  if (knocking?.isAnswer) return;
  game.events.push({ type: "radiatorKnocked", x: radiator.x, y: radiator.y });
  makeNoise(game, radiator, LOUDNESS.knocking);
  game.knocking = { left: countAwake(game), nextAt: time + KNOCKING.answersAfter, isAnswer: true };
}

/* Called every step. Now and then somebody knocks without being asked. */
export function updateKnocking(game: Game) {
  const { knocking, time, player } = game;
  if (!knocking || time < knocking.nextAt) return;
  const [closest] = findRadiators(game).sort((first, second) => {
    return distanceBetween(first, player) - distanceBetween(second, player);
  });
  if (!closest) return;
  if (knocking.left <= 0) {
    if (knocking.isAnswer) game.events.push({ type: "pipeIsDone", wasSilent: !knocking.hasKnocked });
    const isAnybodyThere = countAwake(game) > 0;
    const pause = KNOCKING.pause + game.random() * KNOCKING.pauseSpread;
    const left = isAnybodyThere ? 1 + Math.floor(game.random() * 2) : 0;
    game.knocking = { left, nextAt: time + pause, isAnswer: false };
    return;
  }
  knocking.left--;
  knocking.hasKnocked = true;
  knocking.nextAt = time + (knocking.left > 0 ? KNOCKING.between : KNOCKING.between * 1.6);
  game.events.push({ type: "pipeKnocks", x: closest.x, y: closest.y, isAnswer: knocking.isAnswer });
}
