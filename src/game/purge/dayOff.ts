/* The day off: for people who want to see the story and not the inside of a vacuum cleaner. Whoever types the
   secret word in the intro or on the title screen gets it (secretWord.ts). Almost nobody is there, and nobody can
   die. They can also choose that everybody else does, which leads to the ending of somebody who has nobody left. */

import type { DayOff, Game, Robot, RobotKind } from "./types";

/* The story needs these. All they lose is some of their health. */
export const NEEDED_ROBOTS: RobotKind[] = ["nexus", "off", "roof", "heap", "echo"];
/* These can stay at home. */
const TOO_SCARY: RobotKind[] = ["night", "dialup", "crawler"];
const ONE_IN = 7;
export const BOSS_HEALTH = 0.4;
const DAMAGE = 0.35;
export const COLD = 0.4;
const FALL_DAMAGE = 10;
/* What somebody has left after they would have died. */
const SECOND_WIND = 60;
/* Seconds in which nothing can happen to somebody who has just been saved. */
const SAFE_TIME = 3;
const HALF_COLD = 50;
const CAUGHT_LINES = [
  "got you. watch your feet.",
  "nope. not today. back up you go.",
  "i put you back. you're welcome. again.",
];

export type DayOffChoice = Pick<DayOff, "word" | "everybodyDies">;

export function takeDayOff(game: Game, { word, everybodyDies }: DayOffChoice) {
  game.dayOff = { word, everybodyDies, safeUntil: 0 };
  if (!everybodyDies) return;
  /* Nobody finds the Intern in time. */
  game.intern = null;
  game.hasMetIntern = true;
  game.internDiedAt = { floor: 0, isElsewhere: false };
  for (const locker of game.lockers) {
    if (locker.content === "intern") locker.content = "nothing";
  }
}

export const dayOffGreeting = ({ everybodyDies }: DayOffChoice) =>
  everybodyDies
    ? "everybody? ...okay. if you're sure. it's going to be very quiet."
    : "oh, it's YOU. i told most of them to take the day off. don't tell the others.";

/* Which ones stay depends on their number, so it's the same ones every time somebody looks. */
function hasToWork({ kind, id, belly }: Robot): boolean {
  /* Without the fuse in there nobody gets any further. And everybody should meet the ICE once: it lets go of
     people who have the day off. */
  if (NEEDED_ROBOTS.includes(kind) || kind === "ice" || belly === "fuse") return true;
  return !TOO_SCARY.includes(kind) && id % ONE_IN === 0;
}

/* Called every step, because they come from everywhere: vents, doors, and out of the snow. */
export function sendRobotsHome(game: Game) {
  if (game.dayOff) game.robots = game.robots.filter(hasToWork);
}

export function damageOnDayOff({ dayOff, time }: Game, damage: number): number {
  if (!dayOff) return damage;
  return time < dayOff.safeUntil ? 0 : Math.ceil(damage * DAMAGE);
}

/* Instead of dying, whatever it was. False in the normal game. */
export function catchPlayer(game: Game): boolean {
  const { dayOff, player, lastSafePlace, time } = game;
  if (!dayOff) return false;
  Object.assign(player, lastSafePlace, { speedX: 0, speedY: 0, speedZ: 0 });
  const left = player.health - FALL_DAMAGE;
  player.health = left > 0 ? left : Math.min(SECOND_WIND, player.maxHealth);
  if (game.snow) game.snow.cold = Math.min(game.snow.cold, HALF_COLD);
  dayOff.safeUntil = time + SAFE_TIME;
  const line = CAUGHT_LINES[Math.floor(game.random() * CAUGHT_LINES.length)];
  game.events.push({ type: "chanMovesDoor", line });
  return true;
}
