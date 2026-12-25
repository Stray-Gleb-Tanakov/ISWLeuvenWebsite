/* ISW-Chan plays too. Every now and then she opens or closes a metal door near the player. What she
   does depends on how much she likes them. */

import { CHAN_DOORS } from "./config";
import { angleDifference, angleTo, distanceBetween } from "./geometry";
import type { MetalDoor } from "./level";
import {
  canShutWithoutTrapping,
  doorCentre,
  doorsNear,
  isDoorShut,
  moveMetalDoor,
} from "./metalDoors";
import type { Game } from "./types";

const SLAM_LINES = [
  "oh, were you going there? :)",
  "this one's closed. it's always been closed.",
  "no.",
  "hm. i don't like you over there.",
  "door. closes. that's what they do.",
];
const LOCK_BEHIND_LINES = [
  "you won't need that one any more.",
  "no going back. it's better this way.",
  "i closed it. there was a draught.",
];
const HELP_LINES = [
  "i opened something for you. don't make it weird.",
  "that door was in your way. it isn't now.",
];
const RESCUE_LINES = ["GO. i've got the door.", "they can't open it. i checked. run."];

export function updateChanDoors(game: Game) {
  if (game.time < game.chanMovesDoorAt) return;
  const hasMoved = game.chanMood === "attached" ? helpPlayer(game) : annoyPlayer(game);
  const { pause, extraPause, retry } = CHAN_DOORS;
  game.chanMovesDoorAt = game.time + (hasMoved ? pause + game.random() * extraPause : retry);
}

/* Closes the door the player is running towards, or the one they just came through. */
function annoyPlayer(game: Game): boolean {
  const { player } = game;
  const isMoving = Math.hypot(player.speedX, player.speedY) > 2;
  if (!isMoving) return false;
  const walkingAngle = Math.atan2(player.speedY, player.speedX);
  for (const door of doorsNear(game, CHAN_DOORS.range)) {
    const centre = doorCentre(door);
    const angle = angleDifference(angleTo(player, centre), walkingAngle);
    const isInFront = angle < 0.5;
    const isBehind = angle > 2.4;
    if (!isInFront && !isBehind) continue;
    if (shutDoor(game, door, isInFront ? SLAM_LINES : LOCK_BEHIND_LINES)) return true;
  }
  return false;
}

/* Shuts a door between the player and the robots, or opens one that is in the way. */
function helpPlayer(game: Game): boolean {
  const { player } = game;
  const hunters = game.robots.filter((robot) => robot.awareness === "hunting");
  for (const door of doorsNear(game, CHAN_DOORS.range)) {
    const centre = doorCentre(door);
    const distance = distanceBetween(player, centre);
    const isBehindIt = hunters.filter((robot) => {
      const isOnOtherSide = angleDifference(angleTo(centre, robot), angleTo(centre, player)) > 1.8;
      return isOnOtherSide && distanceBetween(robot, centre) < CHAN_DOORS.range;
    });
    if (!isDoorShut(door) && distance > 1.5 && isBehindIt.length >= CHAN_DOORS.rescueFrom) {
      return shutDoor(game, door, RESCUE_LINES);
    }
    if (isDoorShut(door) && hunters.length === 0) {
      moveMetalDoor(game, door, true);
      say(game, HELP_LINES);
      return true;
    }
  }
  return false;
}

function shutDoor(game: Game, door: MetalDoor, lines: string[]): boolean {
  if (isDoorShut(door)) return false;
  if (!canShutWithoutTrapping(game, door, game.player)) return false;
  moveMetalDoor(game, door, false);
  say(game, lines);
  return true;
}

function say(game: Game, lines: string[]) {
  const line = lines[Math.floor(game.random() * lines.length)];
  game.events.push({ type: "chanMovesDoor", line });
}
