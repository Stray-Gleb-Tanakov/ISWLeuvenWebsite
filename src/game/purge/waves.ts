/* Reinforcements. Taking a fuse sends a wave of robots after the player, and as long as they stay on
   a floor, small patrols keep coming. */

import { WAVES } from "./config";
import { hasLineOfSight, stepsAt } from "./geometry";
import { floorAt } from "./level";
import { eyesOf } from "./player";
import { createRobot, isArena } from "./spawn";
import type { Game, Point, RobotKind } from "./types";

/* Which robots come, from the first floor to the last. Each one can be picked more than once. */
const WAVE_ROBOTS: RobotKind[][] = [
  ["sweeper", "sweeper", "sweeper", "drone", "drone", "mouse"],
  ["sweeper", "sweeper", "drone", "drone", "crawler", "mouse"],
  ["sweeper", "sweeper", "drone", "crawler", "firewall"],
  ["sweeper", "drone", "drone", "crawler", "crawler", "firewall", "walker"],
  ["sweeper", "drone", "drone", "crawler", "crawler", "firewall", "walker"],
];

/* Places the player can't see, with a route to them that is this many steps long. */
export function findHiddenPlaces(game: Game, minSteps: number, maxSteps: number): Point[] {
  const { level, player } = game;
  const places: Point[] = [];
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const place = { x: x + 0.5, y: y + 0.5 };
      const steps = stepsAt(level, game.stepsToPlayer, place);
      if (steps < minSteps || steps > maxSteps) continue;
      const eyes = { ...place, z: floorAt(level, x, y) + 0.8 };
      if (!hasLineOfSight(level, eyes, eyesOf(player))) places.push(place);
    }
  }
  return places;
}

export function sendWave(game: Game, size: number) {
  if (isArena(game) || game.special !== null) return;
  const places = findHiddenPlaces(game, WAVES.minSteps, WAVES.maxSteps);
  const kinds = WAVE_ROBOTS[Math.min(game.floor, WAVE_ROBOTS.length - 1)];
  const hunters = game.robots.filter((robot) => robot.awareness === "hunting").length;
  let firewalls = game.robots.filter((robot) => robot.kind === "firewall").length;
  const maxHunters = WAVES.maxHunters + game.floor * WAVES.extraHuntersPerFloor;
  const amount = Math.min(size, Math.floor(maxHunters) - hunters);
  for (let count = 0; count < amount && places.length > 0; count++) {
    const [place] = places.splice(Math.floor(game.random() * places.length), 1);
    let kind = kinds[Math.floor(game.random() * kinds.length)];
    if (kind === "firewall" && ++firewalls > WAVES.maxFirewalls) kind = "sweeper";
    game.robots.push(createRobot(game, kind, place, "hunting"));
  }
  if (amount > 0) game.events.push({ type: "waveComes", size: amount });
}

export function sendWaveForFuse(game: Game) {
  sendWave(game, Math.round(WAVES.fuseSize + game.floor * WAVES.extraPerFloor));
}

/* Called every step. The patrols come faster on deeper floors. */
export function updatePatrols(game: Game) {
  if (game.time < game.nextPatrolAt) return;
  const pause = WAVES.patrolPause - game.floor * WAVES.shorterPerFloor;
  game.nextPatrolAt = game.time + pause;
  sendWave(game, WAVES.patrolSize);
}
