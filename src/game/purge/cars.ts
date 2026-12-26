/* The traffic around the courtyard. Nobody drives these cars, and none of them brakes. Now and then one
   passes by, and as soon as somebody stands on the road, there is one on its way to them. */

import { killPlayer, destroyRobot } from "./damage";
import { YARD_HEIGHT, YARD_WIDTH } from "./courtyard";
import { distanceBetween } from "./geometry";
import { isOutside } from "./indoors";
import { catchPlayer } from "./iveMode";
import { floorAt } from "./level";
import {
  across,
  along,
  distanceToRoad,
  laneAt,
  laneCentre,
  laneDirection,
  LANES,
  pointOnStreet,
  streetAt,
  STREETS,
  type Street,
} from "./streets";
import type { Car, Game, Panelki, Point, Point3 } from "./types";

const CAR = {
  speed: 27,
  /* Seconds between two cars on the same street, at least and at most. */
  shortestPause: 3,
  longestPause: 8,
  /* How far away they come into the world, and leave it again. */
  startsAt: 60,
  /* Seconds until the one for somebody on the road is there. */
  arrivesIn: 1.5,
  /* Half its length and half its width, and how high it is. */
  halfLength: 0.9,
  halfWidth: 0.37,
  height: 0.5,
  /* How the player flies away. */
  throwSpeed: 13,
  throwsUp: 5,
  colors: 5,
};
const BODY = 0.18;
const HONKS_FROM = 34;
const HEARD_FROM = 16;
const NOTICES_ROAD_FROM = 5;

export const streetOf = (car: Car): Street => STREETS[car.street];

export function updateCars(game: Game, seconds: number) {
  const { panelki } = game;
  if (!panelki) return;
  for (const car of panelki.cars) drive(game, car, seconds);
  panelki.cars = panelki.cars.filter((car) => !hasLeft(car));
  sendCars(game, panelki);
  if (!isOutside(game)) return;
  if (game.status !== "playing") return;
  sendCarToPlayer(game, panelki);
  noticeRoad(game);
}

/* ---------- where they come from ---------- */

const lengthOf = (street: Street) => (street.isHorizontal ? YARD_WIDTH : YARD_HEIGHT);

function createCar(game: Game, street: number, lane: number, alongStreet: number): Car {
  const direction = laneDirection(STREETS[street], lane);
  const place = pointOnStreet(STREETS[street], alongStreet, laneCentre(STREETS[street], lane));
  const color = Math.floor(game.random() * CAR.colors);
  return { ...place, street, lane, direction, color, hasPassed: false, hasHonked: false };
}

function sendCars(game: Game, panelki: Panelki) {
  STREETS.forEach((street, index) => {
    if (game.time < panelki.nextCarAt[index]) return;
    const pause = CAR.shortestPause + game.random() * (CAR.longestPause - CAR.shortestPause);
    panelki.nextCarAt[index] = game.time + pause;
    const lane = LANES[Math.floor(game.random() * LANES.length)];
    const isForward = laneDirection(street, lane) === 1;
    const start = isForward ? -CAR.startsAt : lengthOf(street) + CAR.startsAt;
    panelki.cars.push(createCar(game, index, lane, start));
  });
}

/* Crossing the road takes less time than the car needs. Standing on it doesn't. */
function sendCarToPlayer(game: Game, panelki: Panelki) {
  const { player } = game;
  const street = streetAt(player);
  if (!street) return;
  const index = STREETS.indexOf(street);
  const lane = laneAt(street, across(street, player));
  const isOnItsWay = panelki.cars.some((car) => {
    const isInLane = car.street === index && car.lane === lane;
    const distance = distanceAhead(car, player);
    return isInLane && distance > 0 && distance < CAR.speed * (CAR.arrivesIn + 0.2);
  });
  if (isOnItsWay) return;
  const distance = CAR.speed * CAR.arrivesIn;
  const start = along(street, player) - laneDirection(street, lane) * distance;
  panelki.cars.push(createCar(game, index, lane, start));
}

/* ---------- driving ---------- */

/* How far it still is until the car reaches this point. Negative behind it. */
function distanceAhead(car: Car, point: Point): number {
  const street = streetOf(car);
  return (along(street, point) - along(street, car)) * car.direction;
}

function hasLeft(car: Car): boolean {
  const street = streetOf(car);
  const position = along(street, car);
  const end = lengthOf(street) + CAR.startsAt;
  return car.direction === 1 ? position > end : position < -CAR.startsAt;
}

function drive(game: Game, car: Car, seconds: number) {
  const street = streetOf(car);
  const position = along(street, car) + car.direction * CAR.speed * seconds;
  Object.assign(car, pointOnStreet(street, position, across(street, car)));
  /* From inside they can only be seen. */
  if (!isOutside(game)) return;
  makeCarSounds(game, car);
  for (const robot of game.robots) {
    if (robot.health > 0 && isHit(game, car, robot)) destroyRobot(game, robot, "car");
  }
  if (game.status === "playing" && isHit(game, car, game.player)) runOver(game, car);
}

/* Somebody who jumps at exactly the right moment gets away with it. */
function isHit({ level }: Game, car: Car, body: Point3): boolean {
  const street = streetOf(car);
  const isInFront = Math.abs(along(street, body) - along(street, car)) < CAR.halfLength + BODY;
  const isInLane = Math.abs(across(street, body) - across(street, car)) < CAR.halfWidth + BODY;
  const isLow = body.z < floorAt(level, body.x, body.y) + CAR.height;
  return isInFront && isInLane && isLow;
}

function runOver(game: Game, car: Car) {
  const { player } = game;
  if (catchPlayer(game)) return;
  killPlayer(game, car, "a car that didn't brake");
  const speed = pointOnStreet(streetOf(car), car.direction * CAR.throwSpeed, (game.random() - 0.5) * 4);
  Object.assign(player, { speedX: speed.x, speedY: speed.y, speedZ: CAR.throwsUp });
  game.bodyFall!.isThrown = true;
  game.events.push({ type: "carHits", x: car.x, y: car.y });
}

function makeCarSounds(game: Game, car: Car) {
  const { player } = game;
  const distance = distanceAhead(car, player);
  const isInLane = Math.abs(across(streetOf(car), player) - across(streetOf(car), car)) < 1.3;
  if (!car.hasHonked && isInLane && distance > 0 && distance < HONKS_FROM) {
    car.hasHonked = true;
    game.events.push({ type: "carHonks", x: car.x, y: car.y });
  }
  if (car.hasPassed || distance > HEARD_FROM * 0.4) return;
  car.hasPassed = true;
  if (distanceBetween(car, player) < HEARD_FROM * 1.4) {
    game.events.push({ type: "carPasses", x: car.x, y: car.y });
  }
}

/* The first time the player comes close to a road. */
function noticeRoad(game: Game) {
  const place = game.snow!.places.find(({ id }) => id === "street");
  if (!place || place.isFound || distanceToRoad(game.player) > NOTICES_ROAD_FROM) return;
  place.isFound = true;
  game.events.push({ type: "placeFound", id: "street" });
}
