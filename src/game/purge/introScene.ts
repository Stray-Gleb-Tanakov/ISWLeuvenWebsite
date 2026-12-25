/* The intro: first a text adventure, then what is behind it. This is the script, and the 3D room that
   shows up when the text gets cut in half. The screen is drawn by PurgeIntro.tsx. */

import { NO_INPUT } from "./game";
import { countStepsTo } from "./geometry";
import { createLevel, setTile } from "./level";
import { createRobot } from "./spawn";
import type { Game, Input } from "./types";

interface ScriptLine {
  /* The game prints fast, the player types slowly. */
  by: "game" | "player";
  text: string;
  /* Seconds of silence after it. */
  pause: number;
}

const SCRIPT: ScriptLine[] = [
  { by: "game", text: "MAINFRAME BREACH. A text adventure.", pause: 0.5 },
  { by: "game", text: "You are in a server room. It is dark. There is a robot here.", pause: 0.9 },
  { by: "player", text: "attack robot", pause: 0.35 },
  { by: "game", text: "You don't have a weapon.", pause: 0.6 },
  { by: "player", text: "look", pause: 0.3 },
  { by: "game", text: "Server racks. A desk. A paper cutter, the big kind, with an arm.", pause: 0.8 },
  { by: "player", text: "take the arm", pause: 0.35 },
  { by: "game", text: "You take the arm off the paper cutter. Why would you do that?", pause: 0.9 },
  { by: "player", text: "attack robot", pause: 0.4 },
  /* It doesn't get to finish this one. */
  { by: "game", text: "Roll for initia", pause: 0 },
];
const LETTERS_PER_SECOND = { game: 60, player: 13 };

export interface TimedLine extends ScriptLine {
  startsAt: number;
  endsAt: number;
}

function timeScript(): TimedLine[] {
  let time = 0.6;
  return SCRIPT.map((line) => {
    const startsAt = time;
    const endsAt = startsAt + line.text.length / LETTERS_PER_SECOND[line.by];
    time = endsAt + line.pause;
    return { ...line, startsAt, endsAt };
  });
}

const TIMED_SCRIPT = timeScript();
export const CUT_AT = TIMED_SCRIPT[TIMED_SCRIPT.length - 1].endsAt;

/* What is on the text screen after this many seconds. */
export function introTextAt(seconds: number): { by: ScriptLine["by"]; text: string }[] {
  return TIMED_SCRIPT.filter((line) => seconds >= line.startsAt).map(({ by, text, startsAt }) => {
    const letters = Math.floor((seconds - startsAt) * LETTERS_PER_SECOND[by]);
    return { by, text: text.slice(0, letters) };
  });
}

/* In seconds after the cut. */
export const AFTER_CUT = {
  halvesGone: 1.3,
  title: [0.75, 1.1, 1.45],
  firstLine: 2.5,
  secondLine: 4.4,
  end: 7,
};
/* Everything behind the text happens in slow motion. */
export const INTRO_SPEED = 0.3;

/* A small room, and a robot that is standing much too close. */
export function setUpIntroScene(game: Game) {
  const width = 13;
  const height = 9;
  const level = createLevel(width, height);
  level.ceilings.fill(2.4);
  level.light.fill(0.32);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) setTile(level, x, y, ".");
  }
  Object.assign(game, {
    level,
    robots: [],
    items: [],
    lockers: [],
    cameras: [],
    vents: [],
    cables: [],
    fans: [],
    terminals: [],
    phones: [],
    events: [],
    exit: { x: 1, y: 1 },
    nextPatrolAt: Infinity,
    nextAmbushAt: Infinity,
    nextCallAt: Infinity,
  });
  Object.assign(game.player, { x: 2.5, y: 4.5, z: 0, angle: 0, pitch: 0.02 });
  game.stepsToPlayer = countStepsTo(level, game.player);

  const victim = createRobot(game, "walker", { x: 4, y: 4.45 }, "hunting");
  Object.assign(victim, { health: 1, stunTime: 99, isOverclocked: false });
  const friends = [2.2, 6.6].map((y) => createRobot(game, "drone", { x: 8.5, y }, "asleep"));
  game.robots = [victim, ...friends];
}

/* In the time of the scene. By then the two halves of the text have come apart. */
const SWINGS_AT = 0.13;

/* One swing. And nothing to pick up afterwards: this is an intro. */
export function introInput(game: Game): Input {
  game.items = [];
  return { ...NO_INPUT, attack: game.time > SWINGS_AT && game.kills === 0 };
}
