/* The places where nobody fights, and the weapon stays away. */

import type { Game, Robot } from "./types";

export function isPeaceful({ special }: Pick<Game, "special">): boolean {
  return special === "quiet" || special === "morning" || special === "herRoom" || special === "bus";
}

/* NEXUS was the one who made them guard this place. Without him nobody comes out any more to fight, all the way back
   up: not from lockers and vents, and not from under the ice. */
export const haveAllStopped = ({ wayUp }: Pick<Game, "wayUp">): boolean => wayUp !== null;

/* A few of the Day Shift haven't heard about it, see pickLamps in wayUp.ts. */
export const hasStopped = (game: Pick<Game, "wayUp">, { stillFights }: Robot): boolean => {
  return haveAllStopped(game) && stillFights !== true;
};
