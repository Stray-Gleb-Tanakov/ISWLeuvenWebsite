/* The end. Outside, in the morning. The player walks home: past the bus stop from the storm, to the
   apartment blocks behind it. ISW-Chan talks for as long as she can still see them. There are three ways to
   end it: their own front door, the door they came out of, and the doorbell. But nobody answers that,
   until the player knows whose name is on it. */

import { buildBunker } from "./bunker";
import { buildHouse, createHouse, SECTION_WIDTH, type HousePlan } from "./blocks";
import { createSleepingFlats, HOME as HOME_ADDRESS, NEXT_HOME } from "./flats";
import { createRandom, distanceBetween } from "./geometry";
import { secondsToRead } from "./quietFloor";
import { createSnow, createSnowTiles, flatten } from "./snowLevel";
import { createTerrain, type Terrain } from "./terrain";
import type { Ending, Estate, Game, Morning, Point, Prop } from "./types";
import { MORNING, PANELKI } from "./specialConfig";

const WIDTH = 112;
/* The house where somebody else lives is further to the south. */
const HEIGHT = 50;
const DOOR: Point = { x: 9.5, y: 22.5 };
const BUS_STOP: Point = { x: 54.5, y: 22.5 };
export const HOME: Point = { x: 91.5, y: 22.5 };
export const DOORBELL: Point = { x: 91.9, y: 25.4 };

export function setUpMorning(game: Game) {
  const terrain = createSoftHills(game.levelSeed);
  for (const place of [DOOR, BUS_STOP, HOME]) flatten(terrain, place, 4);
  const level = createSnowTiles(terrain);
  level.light.fill(MORNING.light);
  /* The same door as in the storm, seen from the other side of the night. */
  buildBunker(level, DOOR, "east");
  const estate = createEstate(game);
  for (const house of estate.houses) buildHouse(level, house);
  game.level = level;
  game.exit = { x: Math.floor(DOOR.x), y: Math.floor(DOOR.y) };
  Object.assign(game.player, { x: DOOR.x + 1.6, y: DOOR.y, angle: 0, torchOn: false });
  game.props = [...placeProps(), ...placeColleagues(game)];
  game.snow = createSnow(game, [], []);
  Object.assign(game.snow.bus, { comesAt: Infinity });
  game.morning = {
    estate,
    lines: writeStory(game),
    told: 0,
    rings: 0,
    nextLineAt: game.time + MORNING.firstLineAfter,
    choice: null,
    chosenAt: 0,
  };
}

/* The same house as in the storm, with the front door at the end of the road. The other two are only on
   the way. */
function createEstate(game: Game): Estate {
  const home = game.isNewHere ? NEXT_HOME : HOME_ADDRESS;
  const { house, entrance } = home;
  const doorOffset = (entrance + 0.5) * SECTION_WIDTH;
  const plans: HousePlan[] = [
    { number: house, left: 93, top: HOME.y - doorOffset, front: "west" },
    { number: (house + 1) % PANELKI.houses, left: 57, top: 4, front: "south" },
    { number: (house + 2) % PANELKI.houses, left: 60, top: 37, front: "north" },
  ];
  return { houses: plans.map(createHouse), flats: createSleepingFlats(home, !hasNobodyLeft(game)) };
}

/* Low and round, higher at the edges. Walking home shouldn't be hard. */
function createSoftHills(seed: number): Terrain {
  const terrain = createTerrain(WIDTH, HEIGHT);
  const random = createRandom(seed + 77);
  const shift = random() * 50;
  for (let y = 0; y <= HEIGHT; y++) {
    for (let x = 0; x <= WIDTH; x++) {
      const fromEdge = Math.min(x, y, WIDTH - x, HEIGHT - y);
      const mountain = Math.max(0, 7 - fromEdge) ** 1.4 * 1.1;
      const fromRoad = Math.abs(y - DOOR.y);
      const hills =
        Math.sin((x + shift) * 0.16) * 0.7 +
        Math.sin((x + shift) * 0.31 + y * 0.4) * 0.35 +
        Math.max(0, fromRoad - 5) * (0.16 + 0.08 * Math.sin(x * 0.4 + shift));
      terrain.corners[y * (WIDTH + 1) + x] = 4 + hills + mountain + random() * 0.12;
    }
  }
  return terrain;
}

function placeProps(): Prop[] {
  const props: Prop[] = [
    { kind: "busStop", ...BUS_STOP },
    /* Its shift is over. */
    { kind: "nightShift", x: BUS_STOP.x - 2.6, y: BUS_STOP.y + 0.9 },
    { kind: "mug", x: BUS_STOP.x - 2.1, y: BUS_STOP.y + 1.2 },
    { kind: "doorbell", x: DOORBELL.x + 0.8, y: DOORBELL.y },
  ];
  for (let x = 20; x < 86; x += 13) props.push({ kind: "pole", x: x + 0.5, y: DOOR.y - 3 });
  return props;
}

/* Everybody the player has clocked out is waiting for the bus too. In a row, like people who don't talk much. */
function placeColleagues({ timeCards }: Game): Prop[] {
  const left = timeCards.filter(({ isClockedOut }) => isClockedOut);
  return left.map(({ look }, index) => ({
    kind: "colleague",
    look,
    x: BUS_STOP.x + 2.1 + index * 0.85,
    y: BUS_STOP.y + 0.75 + Math.sin(look * 2.3) * 0.22,
    /* They look at the road, and down it, to where the bus would come from. */
    angle: Math.PI / 2 + 0.35 + Math.sin(look * 1.7) * 0.3,
  }));
}

/* NEXUS is dead, the Intern is dead, and its badge is still lying where it died. */
export function hasNobodyLeft({ dayOff, sparedNexus, hasMetIntern, intern, wayUp }: Game): boolean {
  if (dayOff?.everybodyDies) return true;
  const hasIntern = intern !== null || wayUp?.hasBadge === true;
  return !sparedNexus && hasMetIntern && !hasIntern;
}

/* ---------- what she says ---------- */

function writeStory(game: Game): string[] {
  return [
    "...it's morning. i forgot that it does that.",
    lineAboutNexus(game),
    lineAboutIntern(game),
    "the door was never locked, by the way. nobody ever tried it.",
    lineAboutBusStop(game),
    hasNobodyLeft(game)
      ? "...that's you. third floor. ...it's dark."
      : "...that's you. third floor. you left the light on.",
  ];
}

function lineAboutBusStop({ timeCards }: Game): string {
  const isAnybodyElseThere = timeCards.some(({ isClockedOut }) => isClockedOut);
  if (isAnybodyElseThere) {
    return (
      "that's the night shift, at the stop. and the day shift. they've never met. " +
      "line 2 stopped in 2019. don't tell them."
    );
  }
  return "that's the night shift, at the stop. he's waiting for line 2. it stopped in 2019. don't tell him.";
}

function lineAboutNexus({ wayUp }: Game): string {
  if (wayUp?.dog) return "he's never been outside. look at him. he's trying to eat it.";
  return "it's quiet downstairs without him. i keep listening for his fans.";
}

function lineAboutIntern({ intern, wayUp, hasMetIntern }: Game): string {
  if (intern) return "the small one wants to know if there are lockers where you live. say yes.";
  if (wayUp?.hasBadge) return "you kept its badge. ...it always wanted to see where you live.";
  if (hasMetIntern) {
    return (
      "there were two of you, for a while. you didn't look for its badge. " +
      "it's okay. i know where it is."
    );
  }
  return "i can see you until the front door. after that it's only curtains.";
}

const GOODBYE = "go home. i won't miss you :)";
const WELCOME_BACK = "...you're letting the cold in. close the door. ...hi.";
/* The first time around it's just the player's own doorbell. */
const NOBODY_ANSWERS = [
  "who are you ringing for. you live alone.",
  "there's a name on it, under yours. it's worn off. stop looking at it.",
];
const LIGHT_IS_OFF = ["the light's off. you saw that.", "nobody's coming down. ...just use your key."];
const INTERCOM = "...hello? ...oh. come up. it's open.";

/* ---------- every step ---------- */

/* Returns true when it's over. */
export function updateMorning(game: Game): boolean {
  const morning = game.morning!;
  if (morning.choice) return game.time - morning.chosenAt > MORNING.fadeAfter;
  tellStory(game, morning);
  return false;
}

/* One line after the other, each with enough time to read it. The last one only close to home. */
function tellStory(game: Game, morning: Morning) {
  if (morning.told >= morning.lines.length || game.time < morning.nextLineAt) return;
  const isLastLine = morning.told === morning.lines.length - 1;
  if (isLastLine && distanceBetween(game.player, HOME) > MORNING.seesHomeFrom) return;
  const line = morning.lines[morning.told];
  morning.told++;
  morning.nextLineAt = game.time + secondsToRead(line) + MORNING.pause;
  game.events.push({ type: "memory", line });
}

/* ---------- the three endings ---------- */

/* She has to be done talking first, and the player has to have seen their window. */
function isAtHome({ morning, time }: Game): boolean {
  if (!morning || morning.choice || morning.told < morning.lines.length) return false;
  return time > morning.nextLineAt - MORNING.doorOpensEarly;
}

export function canGoHome(game: Game): boolean {
  return isAtHome(game) && distanceBetween(game.player, HOME) < MORNING.homeReach;
}

/* As long as nobody answers, the player can only try a few times. */
export function canRing(game: Game): boolean {
  if (!isAtHome(game) || distanceBetween(game.player, DOORBELL) > MORNING.bellReach) return false;
  return isSheHome(game) || game.morning!.rings < excusesFor(game).length;
}

function isSheHome(game: Game): boolean {
  return game.knowsHerName && !hasNobodyLeft(game);
}

const excusesFor = (game: Game) => (hasNobodyLeft(game) ? LIGHT_IS_OFF : NOBODY_ANSWERS);

export function canGoBack({ morning, player }: Game): boolean {
  if (!morning || morning.choice) return false;
  /* She has said something, so nobody goes back in by accident. */
  const hasLeft = morning.told >= 1;
  return hasLeft && distanceBetween(player, DOOR) < MORNING.doorReach;
}

export function goHome(game: Game) {
  choose(game, hasNobodyLeft(game) ? "alone" : "home", GOODBYE);
}

export function goBack(game: Game) {
  choose(game, "stayed", WELCOME_BACK);
}

export function ringBell(game: Game) {
  game.events.push({ type: "bellRings" });
  if (isSheHome(game)) {
    choose(game, "early", INTERCOM);
    return;
  }
  const morning = game.morning!;
  const line = excusesFor(game)[morning.rings];
  morning.rings++;
  morning.nextLineAt = game.time;
  game.events.push({ type: "memory", line });
}

function choose(game: Game, choice: Ending, line: string) {
  const morning = game.morning!;
  morning.choice = choice;
  morning.chosenAt = game.time;
  Object.assign(game.player, { speedX: 0, speedY: 0 });
  game.events.push({ type: "memory", line });
  game.events.push({ type: "endingStarts", ending: choice });
}

/* From 0 to 1: how white the screen is. */
export function fadeOut({ morning, time }: Game): number {
  if (!morning?.choice) return 0;
  const share = (time - morning.chosenAt - MORNING.lineBeforeFade) / MORNING.fadeTime;
  return Math.max(0, Math.min(1, share));
}
