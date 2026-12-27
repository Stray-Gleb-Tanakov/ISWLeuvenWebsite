/* The pictures of the real bodies need a few seconds after the page has loaded, see bodiesReady.ts. Whoever is
   faster than that meets some of the robots while they are still made of simple parts, in the same position. */

import { hasBody } from "./bodiesReady";
import type { AlbumName } from "./bodyAlbums";
import { angleDifference, angleTo, distanceBetween } from "./geometry";
import type { Point, Robot, RobotKind } from "./types";

/* Only these can be seen that early. */
const EARLY_ONES: { name: AlbumName; kind: RobotKind }[] = [
  { name: "dayShift", kind: "dayshift" },
  { name: "rack", kind: "walker" },
  { name: "nightShift", kind: "night" },
];
const SEEN_WITHIN = 10;
const SEEN_BESIDE = 1.1;

const real = new Set<AlbumName>();

export const hasRealBody = (name: AlbumName): boolean => real.has(name);

/* Nobody changes while the player is looking. */
export function giveThemBodies(player: Point & { angle: number }, robots: Robot[]) {
  for (const { name, kind } of EARLY_ONES) {
    if (real.has(name) || !hasBody(name)) continue;
    const isSeen = robots.some((robot) => {
      if (robot.kind !== kind || distanceBetween(player, robot) > SEEN_WITHIN) return false;
      return Math.abs(angleDifference(player.angle, angleTo(player, robot))) < SEEN_BESIDE;
    });
    if (!isSeen) real.add(name);
  }
}
