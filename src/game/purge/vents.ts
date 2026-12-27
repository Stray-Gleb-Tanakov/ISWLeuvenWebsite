/* Vents high on the walls. When the player has their back to one, it starts to rattle. A moment later
   a Cable Crawler climbs out, jumps down and goes for them. */

import { VENTS } from "./config";
import {
  angleDifference,
  angleTo,
  distanceBetween,
  hasLineOfSight,
  wallBeside,
} from "./geometry";
import { floorAt } from "./level";
import { chestOf } from "./player";
import { createRobot } from "./spawn";
import { haveAllStopped } from "./peace";
import type { Game, Point, Vent } from "./types";

/* spot is an open tile beside a wall. */
export function createVent(game: Game, spot: Point): Vent {
  const wall = wallBeside(game.level, spot)!;
  return {
    x: spot.x,
    y: spot.y,
    z: floorAt(game.level, spot.x, spot.y) + VENTS.height,
    wallX: Math.floor(spot.x) + wall.x,
    wallY: Math.floor(spot.y) + wall.y,
    state: "closed",
    timeLeft: 0,
    crawlers: game.random() < VENTS.doubleChance ? 2 : 1,
  };
}

export function updateVents(game: Game, seconds: number) {
  if (haveAllStopped(game)) return;
  for (const vent of game.vents) {
    if (vent.state !== "rattling") continue;
    vent.timeLeft -= seconds;
    if (vent.timeLeft <= 0) openVent(game, vent);
  }
  if (game.time < game.nextAmbushAt) return;

  const vent = findVentBehindPlayer(game);
  if (!vent) return;
  vent.state = "rattling";
  vent.timeLeft = VENTS.rattleTime;
  game.nextAmbushAt = game.time + VENTS.minPause + game.random() * VENTS.extraPause;
  game.events.push({ type: "ventRattles", x: vent.x, y: vent.y });
}

function findVentBehindPlayer(game: Game): Vent | null {
  const { player, level } = game;
  const isGoodAmbush = (vent: Vent) => {
    if (vent.state !== "closed") return false;
    const distance = distanceBetween(vent, player);
    if (distance < VENTS.minDistance || distance > VENTS.maxDistance) return false;
    const isBehind = angleDifference(angleTo(player, vent), player.angle) > VENTS.behindAngle;
    return isBehind && hasLineOfSight(level, vent, chestOf(player));
  };
  return game.vents.find(isGoodAmbush) ?? null;
}

function openVent(game: Game, vent: Vent) {
  vent.state = "open";
  game.events.push({ type: "ventOpens", x: vent.x, y: vent.y, z: vent.z });
  for (let count = 0; count < vent.crawlers; count++) {
    const crawler = createRobot(game, "crawler", vent, "hunting");
    const angle = angleTo(vent, game.player) + count * 0.7;
    crawler.z = vent.z - 0.25;
    crawler.speedZ = 1.2;
    crawler.pushX = Math.cos(angle) * 5;
    crawler.pushY = Math.sin(angle) * 5;
    crawler.cooldown = 0.5;
    game.robots.push(crawler);
  }
}
