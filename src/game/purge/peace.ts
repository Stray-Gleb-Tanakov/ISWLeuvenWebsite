/* The places where nobody fights, and the weapon stays away. */

import type { Game } from "./types";

export function isPeaceful({ special }: Pick<Game, "special">): boolean {
  return special === "quiet" || special === "morning";
}
