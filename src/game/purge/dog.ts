/* NEXUS, after somebody patted him. He walks along, bites what hunts the player, and lies down when
   there is nothing to do. */

import { paceBehind, placeBeside, turnedTowards, wantsToFollow, wayToPlayer } from "./companions";
import { DOG, PLAYER } from "./config";
import { damageRobot } from "./damage";
import {
  angleTo,
  applyGravity,
  distanceBetween,
  hasLineOfSight,
  moveAtAngle,
} from "./geometry";
import { isPeaceful } from "./peace";
import { robotCentre } from "./robotBody";
import type { Dog, Game, Point3, Robot } from "./types";

export function createDog({ x, y, z }: Point3): Dog {
  return {
    x,
    y,
    z,
    speedZ: 0,
    isMoving: false,
    biteTime: 0,
    cooldown: 0,
    lostFor: 0,
    barksAt: 0,
  };
}

/* He is always on the same floor as the player, and he always looks proud of it. */
export function bringDogAlong(game: Game) {
  const dog = game.wayUp?.dog;
  if (!dog) return;
  const place = placeBeside(game, game.player, DOG.followDistance);
  Object.assign(dog, { ...place, speedZ: 0, lostFor: 0, barksAt: game.time + DOG.barkPause });
}

export function updateDog(game: Game, seconds: number) {
  const dog = game.wayUp?.dog;
  if (!dog) return;
  dog.biteTime = Math.max(0, dog.biteTime - seconds);
  dog.cooldown -= seconds;
  const prey = isPeaceful(game) ? null : findPrey(game, dog);
  if (prey) hunt(game, dog, prey, seconds);
  else follow(game, dog, seconds);

  /* When there is nothing to do he looks at whoever has patted him. */
  if (!prey && !dog.isMoving) turnTo(dog, angleTo(dog, game.player), seconds * 0.4);

  applyGravity(game.level, dog, DOG.body, PLAYER.gravity, seconds);
  if (dog.z < DOG.fallsBelow) comeBack(game, dog);
}

/* Whoever hunts the player, except for the Night Shift. Even he doesn't touch that. */
function findPrey(game: Game, dog: Dog): Robot | null {
  const eyes = { ...dog, z: dog.z + 0.5 };
  const prey = game.robots
    .filter((robot) => robot.awareness === "hunting" && robot.health > 0 && robot.kind !== "night")
    .filter((robot) => distanceBetween(robot, dog) < DOG.huntingRange)
    .filter((robot) => Math.abs(robot.z - dog.z) < 1.2)
    .filter((robot) => hasLineOfSight(game.level, eyes, robotCentre(robot)))
    .sort((first, second) => distanceBetween(first, dog) - distanceBetween(second, dog));
  return prey[0] ?? null;
}

function hunt(game: Game, dog: Dog, prey: Robot, seconds: number) {
  if (game.time > dog.barksAt) {
    dog.barksAt = game.time + DOG.barkPause;
    game.events.push({ type: "dogBarks", x: dog.x, y: dog.y });
  }
  if (distanceBetween(dog, prey) > DOG.reach) {
    walk(game, dog, angleTo(dog, prey), DOG.speed, seconds);
    return;
  }
  dog.isMoving = false;
  if (dog.cooldown > 0) return;
  dog.cooldown = DOG.biteCooldown;
  dog.biteTime = DOG.biteTime;
  damageRobot(game, prey, DOG.damage, "dog", dog, 5);
}

function follow(game: Game, dog: Dog, seconds: number) {
  const distance = distanceBetween(dog, game.player);
  if (!wantsToFollow(dog.isMoving, distance, DOG.followDistance)) {
    dog.isMoving = false;
    dog.lostFor = 0;
    return;
  }
  walk(game, dog, wayToPlayer(game, dog), paceBehind(game, distance, DOG.followDistance, DOG.speed), seconds);
  dog.lostFor = distance > DOG.lostDistance ? dog.lostFor + seconds : 0;
  if (dog.lostFor > DOG.lostTime) comeBack(game, dog);
}

function turnTo(dog: Dog, angle: number, seconds: number) {
  dog.facing = turnedTowards(dog.facing ?? angle, angle, seconds);
}

function walk(game: Game, dog: Dog, angle: number, speed: number, seconds: number) {
  dog.isMoving = true;
  dog.walked = (dog.walked ?? 0) + speed * seconds;
  moveAtAngle(game.level, dog, angle, speed * seconds, DOG.body);
  turnTo(dog, angle, seconds);
}

function comeBack(game: Game, dog: Dog) {
  Object.assign(dog, { ...placeBeside(game, game.lastSafePlace, DOG.followDistance), speedZ: 0, lostFor: 0 });
}
