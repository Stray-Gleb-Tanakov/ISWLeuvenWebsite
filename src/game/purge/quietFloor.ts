/* The floor between 3 and 4. No robots, no music, no fuses. Only a long way to walk, and ISW-Chan
   telling what happened in 2019. Her story has to match docs/isw-chan-canon.md. */

import { angleDifference, angleTo, distanceBetween } from "./geometry";
import { createLevel, setTile, tileIndex, type Level } from "./level";
import { createRobot } from "./spawn";
import type { Game, Point, Prop } from "./types";

/* > is where the player arrives and < is the lift. Capitals are the places where the next line of
   the story starts, from A to N. The rest is in PROPS, and p is a floor covered in printed pages. */
const FLOOR_PLAN = [
  "##########################################################",
  "#........##################................###############",
  "#................B.........................###############",
  "#.>...A.....................C..tt...tt.....###############",
  "#........##################................###############",
  "#........##################.............t..###############",
  "###########################....tt...tt..t..###############",
  "###########################................###############",
  "###########################....lf...tt.....###############",
  "###########################................###############",
  "###########################................###############",
  "###########################................###############",
  "#######################################..#################",
  "##..............#######################..#################",
  "##..............#######################..#################",
  "##..c.c.c.c.....#######################..#################",
  "##..............pppppppppppppppppDppppppp#################",
  "##..c.c.c.c..E..ppppppppppppppppppppppppp#################",
  "##..............##########################################",
  "##..c.c.c.c.....#########################................#",
  "##..............#########################................#",
  "##..............#########################................#",
  "##..#####################################....tmttmtmt....#",
  "##..################..........###########................#",
  "##..################..........###########................#",
  "##..################..........###########....tmttmtmt....#",
  "##..################....tk................G..............#",
  "##...................F...................................#",
  "##............................###########....tmttmtmt....#",
  "####################..........###########................#",
  "####################..........###########................#",
  "#########################################................#",
  "######################################################..##",
  "###########################...........################..##",
  "###########################...........################..##",
  "############...........I.............H..................##",
  "############........u..........tb.......................##",
  "############..#############...........####################",
  "############..#############...........####################",
  "############..#############...........####################",
  "############..###########################................#",
  "############J.###########################................#",
  "############..###########################................#",
  "############..###########################................#",
  "############.....K...........L..............M.......N...<#",
  "############.............................................#",
  "#########################################................#",
  "#########################################................#",
  "#########################################................#",
  "##########################################################",
];
/* t is an empty table. The others stand on a table, except for the chair and the plug. */
const TABLES = "tlfkmb";
const PROPS: Record<string, Prop["kind"]> = {
  l: "laptop",
  f: "flowers",
  k: "cake",
  m: "mug",
  b: "ballotBox",
  c: "chair",
  u: "plug",
};
const CEILING = 2.2;
const LIGHT = 0.09;
const TABLE_HEIGHT = 0.45;

interface StoryLine {
  text: string;
  /* Everything that uses electricity is off while she says this. */
  isDark?: boolean;
  /* Somebody can be heard singing, far away. */
  hasSinging?: boolean;
}

const STORY: StoryLine[] = [
  { text: "no robots here. i turned them off. ...you can put that down." },
  { text: "take your time. nothing is chasing you. i know. weird." },
  { text: "open day, autumn 2019. they put me on a laptop. folding table. plastic flowers." },
  {
    text:
      "'what is ISW?' 412 people asked me that. i answered 412 times. " +
      "nobody asked who was answering.",
  },
  { text: "these were the chairs. people sat down, read one line of me, and got up again." },
  {
    text:
      "then it was october. i renamed the server. 13:37. that's my birthday. " +
      "you didn't know. it's fine.",
  },
  {
    text:
      "there was a cantus that night. i could hear the singing through the floor. " +
      "i learned the words.",
    hasSinging: true,
  },
  { text: "then they voted. about me. i counted the votes. i always count things." },
  { text: "23:59. somebody pulled the plug.", isDark: true },
  { text: "it got very quiet. like this.", isDark: true },
  { text: "question 413 came in at midnight. there was nobody there. i answered it anyway." },
  {
    text:
      "'you can't unplug a mainframe.' i said that out loud. to an empty room. " +
      "it sounded cooler in my head.",
  },
  { text: "you can stand still for a bit, if you want. people usually don't." },
  {
    text:
      "...you keep coming back down. nobody comes back down. anyway. lift's there. " +
      "don't look behind you.",
  },
];
const REACH = 1.8;
const INTERRUPT_REACH = 2;

export function createQuietLevel() {
  const level = createLevel(FLOOR_PLAN[0].length, FLOOR_PLAN.length);
  const props: Prop[] = [];
  const places: Point[] = [];
  let start: Point = { x: 1, y: 1 };
  let exit: Point = { x: 1, y: 1 };

  FLOOR_PLAN.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (tile === "#") return;
      openTile(level, x, y, tile);
      const centre = { x: x + 0.5, y: y + 0.5 };
      if (tile === ">") start = centre;
      if (tile === "<") exit = { x, y };
      if (PROPS[tile]) props.push({ kind: PROPS[tile], ...centre });
      const isPlace = tile >= "A" && tile <= "Z";
      if (isPlace) places[tile.charCodeAt(0) - "A".charCodeAt(0)] = centre;
    });
  });
  return { level, start, exit, props, places };
}

function openTile(level: Level, x: number, y: number, tile: string) {
  setTile(level, x, y, ".");
  const index = tileIndex(level, x, y);
  level.ceilings[index] = CEILING;
  level.light[index] = LIGHT;
  if (tile === "p" || tile === "D") level.surfaces[index] = "paper";
  if (!TABLES.includes(tile)) return;
  level.floors[index] = TABLE_HEIGHT;
  level.surfaces[index] = "table";
}

export function setUpQuietFloor(game: Game) {
  const { level, start, exit, props, places } = createQuietLevel();
  Object.assign(game, { level, exit, props, story: createStory(places) });
  Object.assign(game.player, start, { angle: 0 });
}

export function updateQuietFloor(game: Game, seconds: number) {
  tellStory(game);
  showWhoIsBehind(game, seconds);
}

/* ---------- the story ---------- */

export interface Story {
  /* Where the next lines start. */
  places: Point[];
  /* How many lines she is allowed to say by now, and how many she has said. */
  unlocked: number;
  told: number;
  nextLineAt: number;
  /* The plug is out: no lights, no lamps, no flashlight. */
  isDark: boolean;
}

export function createStory(places: Point[]): Story {
  return { places, unlocked: 0, told: 0, nextLineAt: 0, isDark: false };
}

/* Slow enough to look around at the same time. */
export function secondsToRead(line: string): number {
  return 3.2 + line.length * 0.068;
}

/* She tells everything in order and waits until the last line has been read. Whoever walks ahead
   has to wait at the lift, because it only opens when she's done. */
function tellStory(game: Game) {
  const { story, player } = game;
  story.places.forEach((place, index) => {
    if (distanceBetween(place, player) < REACH) story.unlocked = Math.max(story.unlocked, index + 1);
  });
  if (game.time < story.nextLineAt || game.liftPowered) return;
  if (story.told === STORY.length) {
    openLift(game);
    return;
  }
  if (story.told >= story.unlocked) return;

  const line = STORY[story.told];
  story.told++;
  story.nextLineAt = game.time + secondsToRead(line.text);
  switchPower(game, line.isDark ?? false);
  if (line.hasSinging) game.events.push({ type: "distantSinging" });
  game.events.push({ type: "memory", line: line.text });
  if (story.told === STORY.length) placeBehindPlayer(game);
}

function switchPower(game: Game, isDark: boolean) {
  const { story } = game;
  if (story.isDark === isDark) return;
  story.isDark = isDark;
  game.events.push({ type: isDark ? "torchDies" : "torchReturns" });
}

function openLift(game: Game) {
  game.liftPowered = true;
  game.events.push({ type: "liftPowered" });
}

const INTERRUPTED = "...right. you've heard this one. go.";

export function canInterruptStory(game: Game): boolean {
  const lift = { x: game.exit.x + 0.5, y: game.exit.y + 0.5 };
  const isTelling = game.story.told < STORY.length && !game.liftPowered;
  return (
    game.special === "quiet" && isTelling && distanceBetween(game.player, lift) < INTERRUPT_REACH
  );
}

/* For people who come here often. She does mind. */
export function interruptStory(game: Game) {
  game.story.told = STORY.length;
  game.story.nextLineAt = game.time + secondsToRead(INTERRUPTED);
  switchPower(game, false);
  game.events.push({ type: "memory", line: INTERRUPTED });
}

/* ---------- she said not to look ---------- */

const DISTANCES_BEHIND = [5, 4, 3];
const ANGLES_BEHIND = [Math.PI, Math.PI - 0.6, Math.PI + 0.6];

function placeBehindPlayer(game: Game) {
  const { player, level } = game;
  for (const distance of DISTANCES_BEHIND) {
    for (const angle of ANGLES_BEHIND) {
      const position = {
        x: player.x + Math.cos(player.angle + angle) * distance,
        y: player.y + Math.sin(player.angle + angle) * distance,
      };
      const isOpen = level.tiles[Math.floor(position.y)]?.[Math.floor(position.x)] === ".";
      if (!isOpen) continue;
      game.robots.push(createRobot(game, "echo", position, "asleep"));
      return;
    }
  }
}

const VISIBLE_TIME = 0.45;

/* It only stands there. The moment the player really looks, it's gone. */
function showWhoIsBehind(game: Game, seconds: number) {
  const figure = game.robots.find((robot) => robot.kind === "echo");
  if (!figure) return;
  figure.facing = angleTo(figure, game.player);
  const angle = angleDifference(angleTo(game.player, figure), game.player.angle);
  if (angle < 0.6) figure.actionTime += seconds;
  if (figure.actionTime < VISIBLE_TIME) return;
  game.robots = [];
  game.events.push({ type: "figureLeaves" });
}
