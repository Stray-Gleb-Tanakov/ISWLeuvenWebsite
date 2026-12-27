/* The cable on the belt of the suit. It holds one person, once per floor. Whoever falls into the void hangs on
   it until they have pulled themselves back up, hand over hand, and everybody on the floor can hear that. */

import { makeNoise } from "./awareness";
import { damagePlayer } from "./damage";
import { distanceBetween } from "./geometry";
import { floorAt, isSolid, isWalkingSurface, surfaceAt } from "./level";
import type { Game, Input, Point3 } from "./types";

export const ROPE = {
  /* How far below the edge it stops the fall, in tiles. */
  length: 2.7,
  pulls: 7,
  pullTime: 0.95,
  /* Nobody can hang there forever, but they can rest. */
  slipsPerSecond: 0.035,
  loudness: 7,
  jerkDamage: 8,
  /* The last bit, over the edge. */
  overTheEdge: 0.9,
};

export interface Rope {
  isTorn: boolean;
  /* Just over the edge, with the climbing button still down. Nobody walks on before they have let go of it. */
  isOnKnees: boolean;
  hanging: Hanging | null;
}

export interface Hanging {
  /* Where the player stood, and where they were when it went tight. */
  edge: Point3;
  from: Point3;
  /* How far they are back up, from 0 to 1, and how far into this pull. */
  climbed: number;
  pull: number;
}

export const createRope = (): Rope => ({ isTorn: false, isOnKnees: false, hanging: null });

export const hasRope = ({ player, rope }: Pick<Game, "player" | "rope">): boolean => player.hasSuit && !rope.isTorn;

/* Called while somebody falls into the void. Returns true once the rope has them. */
export function catchWithRope(game: Game): boolean {
  const { player, rope, lastSafePlace } = game;
  if (rope.hanging) return true;
  if (!hasRope(game) || player.z > lastSafePlace.z - ROPE.length) return false;
  const { x, y, z } = player;
  rope.hanging = { edge: closestEdge(game), from: { x, y, z }, climbed: 0, pull: 0 };
  game.events.push({ type: "ropeCatches" });
  damagePlayer(game, ROPE.jerkDamage, lastSafePlace, "a sudden stop");
  return true;
}

const LOOKS_AROUND = 6;

/* Where they stood last, unless that's far away, like after a jump from a lonely pillar. Then the closest floor. */
function closestEdge({ level, player, lastSafePlace }: Game): Point3 {
  let closest = lastSafePlace;
  let distance = distanceBetween(player, lastSafePlace);
  if (distance < 2) return { ...lastSafePlace };
  const [column, row] = [Math.floor(player.x), Math.floor(player.y)];
  for (let y = row - LOOKS_AROUND; y <= row + LOOKS_AROUND; y++) {
    for (let x = column - LOOKS_AROUND; x <= column + LOOKS_AROUND; x++) {
      if (isSolid(level, x, y) || !isWalkingSurface(surfaceAt(level, x, y))) continue;
      const place = { x: x + 0.5, y: y + 0.5, z: floorAt(level, x, y) };
      if (distanceBetween(player, place) >= distance) continue;
      distance = distanceBetween(player, place);
      closest = place;
    }
  }
  return { ...closest };
}

/* Called instead of walking, for as long as the player hangs there. */
export function climbRope(game: Game, input: Input, seconds: number) {
  const { player, rope } = game;
  const hanging = rope.hanging!;
  const isPulling = input.forward > 0.1 || input.use;
  Object.assign(player, { speedX: 0, speedY: 0, speedZ: 0, isOnGround: false });
  if (isPulling) pull(game, hanging, seconds);
  else hanging.climbed = Math.max(0, hanging.climbed - ROPE.slipsPerSecond * seconds);

  const { edge, from } = hanging;
  const height = hanging.climbed + (easedPull(hanging) - hanging.pull) / ROPE.pulls;
  /* Closer to the wall the higher they get, and over the edge at the very end. */
  const inwards = Math.max(0, (hanging.climbed - ROPE.overTheEdge) / (1 - ROPE.overTheEdge));
  player.x = from.x + (edge.x - from.x) * inwards;
  player.y = from.y + (edge.y - from.y) * inwards;
  player.z = from.z + (edge.z - from.z) * height;
  if (hanging.climbed < 1) return;
  Object.assign(player, edge, { isOnGround: true, airTime: 0 });
  Object.assign(rope, { hanging: null, isTorn: true, isOnKnees: true });
  game.events.push({ type: "ropeTears" });
}

/* Or they would climb out, and walk right back in. */
export function catchBreath({ rope }: Game, input: Input): Input {
  if (!rope.isOnKnees) return input;
  if (input.forward <= 0.1) {
    rope.isOnKnees = false;
    return input;
  }
  return { ...input, forward: 0, run: false };
}

/* One hand over the other: most of the way goes by in the middle of a pull. */
export const easedPull = ({ pull: share }: Hanging): number => share * share * (3 - 2 * share);

function pull(game: Game, hanging: Hanging, seconds: number) {
  const share = seconds / ROPE.pullTime;
  hanging.climbed = Math.min(1, hanging.climbed + share / ROPE.pulls);
  hanging.pull += share;
  if (hanging.pull < 1) return;
  hanging.pull = 0;
  game.events.push({ type: "ropePull" });
  makeNoise(game, hanging.edge, ROPE.loudness);
}
