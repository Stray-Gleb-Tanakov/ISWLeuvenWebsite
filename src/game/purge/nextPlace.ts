/* Which place comes after which, on the way down. */

import { SPECIAL_FLOORS } from "./config";
import type { Game, SpecialFloor } from "./types";

/* The floor the player is on their way to. */
export interface Place {
  floor: number;
  special: SpecialFloor | null;
}

/* The bus drives around the storm. Everybody else has to walk through it. */
export function nextPlaceDown({ floor, special, takesBus }: Pick<Game, "floor" | "special" | "takesBus">): Place {
  if (special === "snow" && takesBus) return { floor, special: "bus" };
  const specials = SPECIAL_FLOORS[floor] ?? [];
  const here = special === "bus" ? "snow" : special;
  const next = specials[here ? specials.indexOf(here) + 1 : 0];
  return next ? { floor, special: next } : { floor: floor + 1, special: null };
}
