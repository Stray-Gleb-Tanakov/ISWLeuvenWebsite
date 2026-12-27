/* Finding things in the snow, and getting the boiler to work. ISW-Chan can't reach the player out here until
   the generator runs, so until then the player talks to themselves. */

import { makeNoise, startHunting } from "./awareness";
import { LOUDNESS } from "./config";
import { distanceBetween } from "./geometry";
import { distanceToPipe, isPipeWarm } from "./pipes";
import { lightUp } from "./snowLevel";
import { createRobot } from "./spawn";
import type { Game, Point, RobotKind, SnowPlace } from "./types";
import { findHiddenPlaces } from "./hiddenPlaces";
import { GENERATOR, SNOW_FLOOR } from "./specialConfig";

export function updatePlaces(game: Game, seconds: number) {
  const snow = game.snow!;
  if (snow.poweredAt !== null) {
    lightNextLamp(game, snow.poweredAt);
    const explainsAt = snow.poweredAt + GENERATOR.explainsAfter;
    const isTime = game.time >= explainsAt && game.time - seconds < explainsAt;
    if (isTime) game.events.push({ type: "chanExplainsLamps" });
  }
  /* First the player has to get up. */
  if (game.time - game.floorStartedAt >= GENERATOR.firstPlaceAfter) noticePlaces(game);
}

export function noticePlaces(game: Game) {
  for (const place of game.snow!.places) {
    if (place.isFound || distanceTo(game, place) > place.radius) continue;
    place.isFound = true;
    /* It isn't cold any more, and there is nothing to find out about it. */
    if (place.id === "pipe" && isPipeWarm(game)) continue;
    game.events.push({ type: "placeFound", id: place.id });
  }
}

function distanceTo({ level, player }: Game, place: SnowPlace): number {
  return place.id === "pipe" ? distanceToPipe(level, player) : distanceBetween(place, player);
}

export function isPlaceFound(game: Game, id: SnowPlace["id"]): boolean {
  return game.snow?.places.some((place) => place.id === id && place.isFound) ?? false;
}

/* In the snow ISW-Chan can't see or hear anything until the generator runs. The courtyard isn't on any of
   her maps. */
export function isOutOfReach({ special, snow }: Game): boolean {
  if (special === "panelki" || special === "bus") return true;
  return special === "snow" && snow!.poweredAt === null;
}

/* What the player knows about getting out of here. */
export function snowObjective(game: Game): string {
  if (game.snow!.poweredAt !== null) return "follow the warm pipe";
  if (isPlaceFound(game, "generator")) return "start the boiler";
  if (isPlaceFound(game, "pipe")) return "the pipe is cold. find the boiler";
  return "find a way out of the snow";
}

/* ---------- the generator ---------- */

export function findGenerator({ props }: Game): Point | null {
  return props.find((prop) => prop.kind === "generator") ?? null;
}

export function isAtGenerator(game: Game): boolean {
  const generator = findGenerator(game);
  if (!generator || !game.snow || game.snow.poweredAt !== null) return false;
  return distanceBetween(generator, game.player) < GENERATOR.reach;
}

/* It never starts the first time. */
export function pullCord(game: Game) {
  const snow = game.snow!;
  if (game.time - snow.pulledAt < GENERATOR.pullPause) return;
  snow.pulls++;
  snow.pulledAt = game.time;
  const starts = snow.pulls >= GENERATOR.pulls;
  game.events.push({ type: "cordPulled", starts });
  makeNoise(game, game.player, LOUDNESS.stapler);
  if (!starts) return;
  snow.poweredAt = game.time;
  wakeTheSnow(game);
}

/* One lamp after the other, all along the pipe. When the last one is on, it's warm enough to go on. */
function lightNextLamp(game: Game, poweredAt: number) {
  const snow = game.snow!;
  const lampsDue = Math.floor((game.time - poweredAt) / GENERATOR.lampPause);
  if (snow.lampsLit >= Math.min(lampsDue, snow.lamps.length)) return;
  const lamp = snow.lamps[snow.lampsLit];
  snow.lampsLit++;
  lightUp(game.level, lamp, SNOW_FLOOR.lampLight, SNOW_FLOOR.lampRange);
  game.events.push({ type: "lampLights", x: lamp.x, y: lamp.y });
  if (snow.lampsLit === snow.lamps.length) game.liftPowered = true;
}

export function isLampLit({ snow }: Game, lamp: Point): boolean {
  if (!snow) return true;
  const index = snow.lamps.findIndex(({ x, y }) => x === lamp.x && y === lamp.y);
  return index < snow.lampsLit;
}

/* Everything that was asleep under the snow hears the engine. */
function wakeTheSnow(game: Game) {
  for (const robot of game.robots) {
    if (robot.kind !== "walker" && robot.awareness !== "hunting") startHunting(game, robot);
  }
  const places = findHiddenPlaces(game, 12, 30);
  const send = (kind: RobotKind, count: number) => {
    for (let index = 0; index < count && places.length > 0; index++) {
      const [place] = places.splice(Math.floor(game.random() * places.length), 1);
      game.robots.push(createRobot(game, kind, place, "hunting"));
    }
  };
  for (const [kind, count] of Object.entries(GENERATOR.robots) as [RobotKind, number][]) {
    send(kind, count);
  }
}
