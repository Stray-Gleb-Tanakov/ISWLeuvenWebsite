/* A courtyard with four long apartment blocks, between the snow and floor 3. The basement is locked, and one
   of the neighbours has the key. A light in a window means that somebody answers there.

   Every entrance has its own stairs, and those are a level of their own. Going in or out swaps the level,
   and everything that was in it. */

import { FRONT_ANGLES } from "./blocks";
import { updateCars } from "./cars";
import { createCourtyard } from "./courtyard";
import { createFlats, entranceOf, findFlat, houseOf, stairwellOf } from "./flats";
import { startFloor } from "./floors";
import { angleDifference, angleTo, createRandom, distanceBetween } from "./geometry";
import { isInHouse } from "./indoors";
import { updateKnocking } from "./knocking";
import { createSnow } from "./snowLevel";
import { updateSnowman } from "./snowman";
import { noticePlaces } from "./snowPlaces";
import { createRobot, dropItem } from "./spawn";
import {
  createStairwell,
  doorFront,
  falseRadiatorSpot,
  FRONT_DOOR_INSIDE,
  HALL,
  HALL_CORNER,
  landingMiddle,
  liftFront,
  storeyOfRow,
} from "./stairwell";
import { STREETS } from "./streets";
import type { Game, ItemKind, Panelki, PlaceMemory, Point, Prop, RobotKind, SnowPlace } from "./types";
import { findHiddenPlaces } from "./waves";
import { updateWeather } from "./weather";
import { HOUSE_SCALE, PANELKI } from "./specialConfig";

/* In a stairwell there is no way to the basement. */
const NO_EXIT: Point = { x: -100, y: -100 };
const USE_REACH = 1.2;
const YARD_ITEMS: ItemKind[] = ["heal", "staples", "battery", "heal"];
/* Good enough to cross the street for. */
const KIOSK_ITEMS: ItemKind[] = ["heal", "plate", "heal", "toner", "pings"];
const STAIR_ROBOTS: RobotKind[] = ["kettle", "caller", "radiator"];

export function setUpPanelki(game: Game) {
  const yard = createCourtyard(game.levelSeed);
  const { level, houses, start, basement, playground, kiosk, props } = yard;
  game.level = level;
  game.props = props;
  game.exit = { x: Math.floor(basement.x), y: Math.floor(basement.y) };
  Object.assign(game.player, { x: start.x + 1.6, y: start.y, angle: 0 });
  const place = (id: SnowPlace["id"], { x, y }: Point, radius: number): SnowPlace => {
    return { id, x, y, radius, isFound: false };
  };
  const places = [
    place("courtyard", start, 9),
    place("swing", playground, 5),
    place("basement", basement, 5),
    place("kiosk", kiosk, 2),
    /* Found as soon as the player is close to any of the streets. See cars.ts. */
    place("street", NO_EXIT, 0),
  ];
  game.snow = createSnow(game, places, []);
  game.snow.bus.comesAt = Infinity;
  const stairwells = houses.flatMap(({ entrances }) => entrances.map(() => null));
  game.panelki = {
    houses,
    flats: createFlats(createRandom(game.levelSeed * 17 + 3), game),
    cars: [],
    nextCarAt: STREETS.map(() => game.time + 1 + game.random() * 3),
    stairwell: null,
    talk: null,
    clues: 0,
    hasKey: false,
    knocks: stairwells.map(() => 0),
    visitorsAt: Infinity,
    hasSeenOwnDoor: false,
    courtyard: null,
    stairwells,
  };
  YARD_ITEMS.forEach((kind, index) => {
    dropItem(game, kind, { x: playground.x - 1.5 + index, y: playground.y + 3 });
  });
  KIOSK_ITEMS.forEach((kind, index) => {
    dropItem(game, kind, { x: kiosk.x - 1.4 + index * 0.7, y: kiosk.y + 0.1 });
  });
  placeYardRobots(game, playground);
}

/* Not right next to the player. */
function placeYardRobots(game: Game, playground: Point) {
  for (const [kind, count] of Object.entries(PANELKI.yardRobots) as [RobotKind, number][]) {
    for (let index = 0; index < count; index++) {
      const angle = game.random() * Math.PI * 2;
      const distance = 5 + game.random() * 9;
      const position = {
        x: playground.x + 6 + Math.cos(angle) * distance,
        y: playground.y + Math.sin(angle) * distance * 0.7,
      };
      game.robots.push(createRobot(game, kind, position));
    }
  }
}

export function updatePanelki(game: Game, seconds: number) {
  updateWeather(game, seconds);
  if (isInHouse(game)) {
    updateKnocking(game);
    letTelevisionTalk(game, seconds);
    return;
  }
  /* First ISW-Chan has to be gone. */
  if (game.time - game.floorStartedAt > PANELKI.firstPlaceAfter) noticePlaces(game);
  updateSnowman(game);
  updateCars(game, seconds);
}

/* ---------- going in and out ---------- */

/* The stairwell whose front door the player is standing at. */
export function stairwellInReach({ panelki, player }: Game): number | null {
  if (!panelki || panelki.stairwell !== null) return null;
  const entrances = panelki.houses.flatMap((house) => house.entrances);
  const index = entrances.findIndex((entrance) => {
    return distanceBetween(entrance, player) < PANELKI.entranceReach;
  });
  return index < 0 ? null : index;
}

export function canGoOutside({ panelki, player }: Game): boolean {
  if (!panelki || panelki.stairwell === null) return false;
  return distanceBetween(FRONT_DOOR_INSIDE, player) < PANELKI.entranceReach;
}

function rememberPlace(game: Game): PlaceMemory {
  const { level, exit, robots, items, wrecks, props, seenTiles } = game;
  return { level, exit, robots, items, wrecks, props, seenTiles };
}

/* Things in the air stay behind. */
function goTo(game: Game, place: PlaceMemory) {
  Object.assign(game, { ...place, shots: [], blade: null });
  Object.assign(game.player, { speedX: 0, speedY: 0, speedZ: 0, dashTime: 0, hook: null });
  game.panelki!.talk = null;
  game.panelki!.visitorsAt = Infinity;
}

export function goInside(game: Game, stairwell: number) {
  const panelki = game.panelki!;
  panelki.courtyard = rememberPlace(game);
  const isNew = panelki.stairwells[stairwell] === null;
  const place = panelki.stairwells[stairwell] ?? buildStairs(game, panelki, stairwell);
  panelki.stairwell = stairwell;
  goTo(game, place);
  Object.assign(game.player, HALL, { angle: Math.PI, size: HOUSE_SCALE });
  if (isNew) placeStairRobots(game);
  startFloor(game);
  const isHome = stairwellOf(findFlat(panelki, "home")) === stairwell;
  game.events.push({ type: "houseEntered", isHome, isNewHere: game.isNewHere });
}

export function goOutside(game: Game) {
  const panelki = game.panelki!;
  const stairwell = panelki.stairwell!;
  const { front, entrances } = panelki.houses[houseOf(stairwell)];
  const entrance = entrances[entranceOf(stairwell)];
  panelki.stairwells[stairwell] = rememberPlace(game);
  panelki.stairwell = null;
  goTo(game, panelki.courtyard!);
  const angle = FRONT_ANGLES[front];
  const x = entrance.x + Math.cos(angle) * 0.4;
  const y = entrance.y + Math.sin(angle) * 0.4;
  Object.assign(game.player, { x, y, angle, size: 1 });
  startFloor(game);
  game.events.push({ type: "houseLeft" });
  const isFirstTimeWithKey = panelki.hasKey && !game.liftPowered;
  if (!isFirstTimeWithKey) return;
  game.liftPowered = true;
  wakeTheYard(game);
}

function buildStairs(game: Game, { flats }: Panelki, stairwell: number): PlaceMemory {
  const random = createRandom(game.levelSeed * 97 + stairwell * 13 + 1);
  const { level, props } = createStairwell(flats, stairwell, random);
  const isHome = stairwellOf(findFlat({ flats }, "home")) === stairwell;
  if (isHome) props.push(...doorkeeper());
  return { level, exit: NO_EXIT, robots: [], items: [], wrecks: [], props, seenTiles: new Set() };
}

/* The man who sits in the player's doorway at night. He has a mug, and he never moves. */
function doorkeeper(): Prop[] {
  return [
    { kind: "nightShift", ...HALL_CORNER },
    { kind: "mug", x: HALL_CORNER.x - 0.4, y: HALL_CORNER.y + 0.25 },
  ];
}

/* On the landings, from the third floor up. A radiator stands next to the window, where some of the others
   are real. */
function placeStairRobots(game: Game) {
  const [atLeast, atMost] = PANELKI.stairRobots;
  const amount = atLeast + Math.floor(game.random() * (atMost - atLeast + 1));
  for (let count = 0; count < amount; count++) {
    const storey = 2 + Math.floor(game.random() * (PANELKI.storeys - 2));
    const kind = STAIR_ROBOTS[Math.floor(game.random() * STAIR_ROBOTS.length)];
    const middle = landingMiddle(storey);
    const beside = () => (game.random() - 0.5) * 1.1;
    const onLanding = { x: middle.x + beside(), y: middle.y + beside() };
    const position = kind === "radiator" ? pickRadiatorSpot(storey) : onLanding;
    game.robots.push(createRobot(game, kind, position));
  }
}

/* On this floor, or on another one if there is a real radiator. */
function pickRadiatorSpot(storey: number): Point {
  return falseRadiatorSpot(storey) ?? falseRadiatorSpot(PANELKI.radiatorEvery)!;
}

/* They've been waiting for somebody to bring the key. */
function wakeTheYard(game: Game) {
  const places = findHiddenPlaces(game, 9, 26);
  for (const [kind, count] of Object.entries(PANELKI.keyRobots) as [RobotKind, number][]) {
    for (let index = 0; index < count && places.length > 0; index++) {
      const [place] = places.splice(Math.floor(game.random() * places.length), 1);
      game.robots.push(createRobot(game, kind, place, "hunting"));
    }
  }
}

/* ---------- things to use ---------- */

export function canTakeKey({ panelki, player, props }: Game): boolean {
  if (!panelki || panelki.hasKey) return false;
  const key = props.find((prop) => prop.kind === "key");
  return key !== undefined && distanceBetween(key, player) < USE_REACH;
}

export function takeKey(game: Game) {
  game.panelki!.hasKey = true;
  game.props = game.props.filter((prop) => prop.kind !== "key");
  /* The player doesn't have to wonder about the locked door any more. */
  const basement = game.snow!.places.find((place) => place.id === "basement")!;
  basement.isFound = true;
  game.events.push({ type: "keyFound" });
}

/* There is a lift on every floor. After the last one, nobody would take it. */
export function isAtBlockLift({ panelki, player }: Game): boolean {
  if (!panelki || panelki.stairwell === null) return false;
  const storey = storeyOfRow(Math.floor(player.y));
  const lift = liftFront(storey);
  const isLooking = angleDifference(angleTo(player, lift), player.angle) < 0.7;
  return isLooking && player.x < lift.x && distanceBetween(player, lift) < USE_REACH;
}

/* ---------- sounds of the house ---------- */

const TELEVISION_RANGE = 5;
const TELEVISION_PAUSE = 0.55;

/* Somebody always has the television on too loud. */
function letTelevisionTalk(game: Game, seconds: number) {
  const { panelki, player, time } = game;
  const isTime = Math.floor(time / TELEVISION_PAUSE) !== Math.floor((time - seconds) / TELEVISION_PAUSE);
  if (!isTime) return;
  const flat = panelki!.flats.find((candidate) => candidate?.neighbour === "television");
  if (!flat || stairwellOf(flat) !== panelki!.stairwell || !flat.isLit) return;
  const door = doorFront(flat);
  if (distanceBetween(door, player) > TELEVISION_RANGE) return;
  game.events.push({ type: "televisionTalks", ...door });
}

/* ---------- what the player knows ---------- */

/* The floor the player is on, from 0 on. On the stairs it's the one below. */
export function currentStorey({ player }: Pick<Game, "player">): number {
  return Math.max(0, Math.min(PANELKI.storeys - 1, storeyOfRow(Math.floor(player.y))));
}

export function panelkiObjective(game: Game): string {
  const panelki = game.panelki!;
  if (panelki.hasKey) return "you have the key. go to the basement";
  if (panelki.clues === 0) return "find somebody who has the key";
  const { house, entrance, storey } = findFlat(panelki, "caretaker");
  const address = [`house ${house + 1}`, `entrance ${entrance + 1}`, `floor ${storey + 1}`];
  return `key: ${address.slice(0, panelki.clues).join(", ")}`;
}
