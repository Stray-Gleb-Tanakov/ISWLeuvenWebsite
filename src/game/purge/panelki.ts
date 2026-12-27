/* A courtyard with six long apartment blocks, between the snow and floor 3. The way down is in one of the
   basements. That one is locked, and one of the neighbours has the key. A light in a window means that
   somebody answers there.

   Every entrance has its own stairs, and those are a level of their own. So is every basement. Going in or out
   swaps the level, and everything that was in it. */

import { FRONT_ANGLES } from "./blocks";
import { createBasement, entranceAt, farEnd, footOfStairs, stairDoor } from "./basement";
import { furnishBasement, hidingPlaces, suppliesIn, updateBasement } from "./basementThings";
import { updateCars } from "./cars";
import { createCourtyard } from "./courtyard";
import { createFlats, entranceOf, findFlat, houseOf, stairwellOf } from "./flats";
import { startFloor } from "./floors";
import { angleDifference, angleTo, canReach, createRandom, distanceBetween, shuffle } from "./geometry";
import { letSomebodyOpen } from "./hosts";
import { isInBasement, isInHouse, isInYard } from "./indoors";
import { updateIntercom } from "./intercom";
import { floorAt } from "./level";
import { flatInReach, updateKnocking } from "./knocking";
import { createSnow } from "./snowLevel";
import { updateSnowman } from "./snowman";
import { noticePlaces } from "./snowPlaces";
import { createRobot, dropItem } from "./spawn";
import {
  BASEMENT_DOOR,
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
import { findHiddenPlaces } from "./hiddenPlaces";
import { updateWeather } from "./weather";
import { HOUSE_SCALE, PANELKI } from "./specialConfig";

/* In a stairwell there is no way to the basement. */
const NO_EXIT: Point = { x: -100, y: -100 };
const USE_REACH = 1.2;
const BASEMENT_DOOR_REACH = 1.1;
const YARD_ITEMS: ItemKind[] = ["heal", "staples", "battery", "heal"];
/* Good enough to cross the street for. */
const KIOSK_ITEMS: ItemKind[] = ["heal", "plate", "heal", "toner", "pings"];
const STAIR_ROBOTS: RobotKind[] = ["kettle", "caller", "radiator"];

export function setUpPanelki(game: Game) {
  const yard = createCourtyard(game.levelSeed);
  const { level, houses, start, corner, playground, kiosk, props } = yard;
  game.level = level;
  game.props = props;
  game.exit = NO_EXIT;
  Object.assign(game.player, start, { angle: 0 });
  const place = (id: SnowPlace["id"], { x, y }: Point, radius: number): SnowPlace => {
    return { id, x, y, radius, isFound: false };
  };
  const places = [
    place("courtyard", corner, 6),
    place("swing", playground, 5),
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
    hasSmelledSoup: false,
    hosts: ["saw", ...shuffle(["cat", "daughter", "chairs"], createRandom(game.levelSeed * 17 + 5))],
    courtyard: null,
    stairwells,
    basement: null,
    basements: houses.map(() => null),
    thingsSeen: [],
    intercom: null,
    wrongNumbers: 0,
    callsHome: 0,
    isYardAwake: false,
    isBasementAwake: false,
  };
  YARD_ITEMS.forEach((kind, index) => {
    dropItem(game, kind, { x: playground.x - 1.5 + index, y: playground.y + 3 });
  });
  KIOSK_ITEMS.forEach((kind, index) => {
    dropItem(game, kind, { x: kiosk.x - 1.4 + index * 0.7, y: kiosk.y + 0.1 });
  });
  placeYardRobots(game, playground);
}

const START_ROW = 38;

/* On the same side of the pipe as before the storm, and just as far away from it. */
export function arriveBesidePipe(game: Game, besidePipe: number) {
  const { player, level } = game;
  player.y = START_ROW + Math.max(-1.8, Math.min(1.6, besidePipe));
  player.z = floorAt(level, player.x, player.y);
  game.lastSafePlace = { x: player.x, y: player.y, z: player.z };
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
    updateCars(game, seconds);
    if (isInBasement(game)) {
      updateBasement(game, seconds);
      return;
    }
    updateKnocking(game);
    letTelevisionTalk(game, seconds);
    return;
  }
  /* First ISW-Chan has to be gone. */
  if (game.time - game.floorStartedAt > PANELKI.firstPlaceAfter) noticePlaces(game);
  updateSnowman(game);
  updateCars(game, seconds);
  updateIntercom(game);
}

/* ---------- going in and out ---------- */

/* The stairwell whose front door the player is standing at. */
export function stairwellInReach(game: Game): number | null {
  const { panelki, player } = game;
  if (!panelki || !isInYard(game)) return null;
  const entrances = panelki.houses.flatMap((house) => house.entrances);
  const index = entrances.findIndex((entrance) => {
    return distanceBetween(entrance, player) < PANELKI.entranceReach;
  });
  return index < 0 ? null : index;
}

/* Just in front of the wall, so nobody ends up inside of it. */
export function frontDoorOf({ panelki }: Game, stairwell: number): Point {
  const { front, entrances } = panelki!.houses[houseOf(stairwell)];
  const { x, y } = entrances[entranceOf(stairwell)];
  const angle = FRONT_ANGLES[front];
  return { x: x - Math.cos(angle) * 0.36, y: y - Math.sin(angle) * 0.36 };
}

export function canGoOutside(game: Game): boolean {
  const { panelki, player } = game;
  if (!panelki || panelki.stairwell === null) return false;
  return canReach(player, FRONT_DOOR_INSIDE, PANELKI.entranceReach) && !looksAtFlatInsteadOf(game, FRONT_DOOR_INSIDE);
}

/* On the ground floor somebody lives right next to the other two doors. The one the player looks at counts. */
function looksAtFlatInsteadOf(game: Game, door: Point): boolean {
  const { player } = game;
  const flat = flatInReach(game);
  const offAngle = (place: Point) => angleDifference(angleTo(player, place), player.angle);
  return flat !== null && offAngle(doorFront(flat)) < offAngle(door);
}

function rememberPlace(game: Game): PlaceMemory {
  const { level, exit, robots, items, wrecks, props, seenTiles } = game;
  return { level, exit, robots, items, wrecks, props, seenTiles };
}

/* Things in the air stay behind. */
function goTo(game: Game, place: PlaceMemory) {
  Object.assign(game, { ...place, shots: [] });
  Object.assign(game.player, { speedX: 0, speedY: 0, speedZ: 0 });
  Object.assign(game.panelki!, { talk: null, visitorsAt: Infinity, intercom: null });
}

export function goInside(game: Game, stairwell: number) {
  const panelki = game.panelki!;
  panelki.courtyard = rememberPlace(game);
  enterStairwell(game, panelki, stairwell);
  const isHome = stairwellOf(findFlat(panelki, "home")) === stairwell;
  game.events.push({ type: "houseEntered", isHome, isNewHere: game.isNewHere });
}

function enterStairwell(game: Game, panelki: Panelki, stairwell: number) {
  const isNew = panelki.stairwells[stairwell] === null;
  letSomebodyOpen(panelki, stairwell);
  const place = panelki.stairwells[stairwell] ?? buildStairs(game, panelki, stairwell);
  panelki.stairwell = stairwell;
  goTo(game, place);
  Object.assign(game.player, HALL, { angle: Math.PI, size: HOUSE_SCALE });
  if (isNew) placeStairRobots(game);
  startFloor(game);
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
  if (!panelki.hasKey || panelki.isYardAwake) return;
  panelki.isYardAwake = true;
  wakeTheYard(game);
}

/* ---------- the basement ---------- */

/* The steel door in the hall. */
export function canGoDownstairs(game: Game): boolean {
  const { panelki, player } = game;
  if (!panelki || panelki.stairwell === null) return false;
  return canReach(player, BASEMENT_DOOR, BASEMENT_DOOR_REACH) && !looksAtFlatInsteadOf(game, BASEMENT_DOOR);
}

/* Null if it's locked. All the others are open, because nobody has anything worth stealing. */
export function basementBelow({ panelki }: Game): { house: number; entrance: number } | null {
  const { stairwell, hasKey } = panelki!;
  const house = houseOf(stairwell!);
  const isLocked = house === findFlat(panelki!, "caretaker").house && !hasKey;
  return isLocked ? null : { house, entrance: entranceOf(stairwell!) };
}

export function goDownstairs(game: Game, house: number, entrance: number) {
  const panelki = game.panelki!;
  panelki.stairwells[panelki.stairwell!] = rememberPlace(game);
  panelki.stairwell = null;
  const place = panelki.basements[house] ?? buildBasement(game, panelki, house, entrance);
  panelki.basement = house;
  goTo(game, place);
  Object.assign(game.player, footOfStairs(entrance), { angle: Math.PI / 2, size: HOUSE_SCALE });
  const isWayDown = game.exit !== NO_EXIT;
  if (isWayDown && !panelki.isBasementAwake) {
    panelki.isBasementAwake = true;
    wakeTheBasement(game, entrance);
  }
  startFloor(game);
  game.events.push({ type: "basementEntered" });
}

/* The stairs the player is standing at, counted through all the houses. */
export function entranceUpstairs({ panelki, player }: Game): number | null {
  if (!panelki || panelki.basement === null) return null;
  const entrance = entranceAt(player.x);
  const isClose = canReach(player, stairDoor(entrance), BASEMENT_DOOR_REACH);
  return isClose ? stairwellOf({ house: panelki.basement, entrance }) : null;
}

export function goUpstairs(game: Game, stairwell: number) {
  const panelki = game.panelki!;
  panelki.basements[panelki.basement!] = rememberPlace(game);
  panelki.basement = null;
  enterStairwell(game, panelki, stairwell);
  Object.assign(game.player, { x: BASEMENT_DOOR.x, y: BASEMENT_DOOR.y + 0.3, angle: Math.PI });
  startFloor(game);
}

/* The exit is as far as possible from the entrance the caretaker lives at. */
function buildBasement(game: Game, panelki: Panelki, house: number, entrance: number): PlaceMemory {
  const random = createRandom(game.levelSeed * 61 + house * 19 + 7);
  const level = createBasement(random);
  const props = furnishBasement(house, game.levelSeed, random);
  const items = suppliesIn(random).map(({ kind, place }) => ({ id: game.nextId++, kind, ...place }));
  const hasWayDown = house === findFlat(panelki, "caretaker").house;
  const exit = hasWayDown ? farEnd(entrance) : NO_EXIT;
  return { level, exit, robots: [], items, wrecks: [], props, seenTiles: new Set() };
}

function wakeTheBasement(game: Game, entrance: number) {
  const places = hidingPlaces(entrance);
  for (const [kind, count] of Object.entries(PANELKI.basementRobots) as [RobotKind, number][]) {
    for (let index = 0; index < count && places.length > 0; index++) {
      const [place] = places.splice(Math.floor(game.random() * places.length), 1);
      game.robots.push(createRobot(game, kind, place));
    }
  }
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
  const panelki = game.panelki!;
  panelki.hasKey = true;
  /* Somebody has heard it jingle, and comes up to have a look. */
  panelki.visitorsAt = game.time + PANELKI.visitorsAfterKey;
  game.liftPowered = true;
  game.props = game.props.filter((prop) => prop.kind !== "key");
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
  const flat = panelki!.flats.find((candidate) => candidate.neighbour === "television");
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
