/* Easy Mode, for people who want to see the story and not the inside of a vacuum cleaner. Whoever types the word
   in the intro or on the title screen gets it. Almost nobody is there, and falling isn't the end. They can also
   choose that everybody dies, which leads to the ending of somebody who has nobody left. */

import type { Game, IveMode, Robot, RobotKind } from "./types";

const WORD = "ivemode";

/* What has been typed of the word so far, after one more key. */
export function typeSecretWord(typed: string, key: string): string {
  const letter = key.toLowerCase();
  if (WORD.startsWith(typed + letter)) return typed + letter;
  return WORD.startsWith(letter) ? letter : "";
}
export const isSecretWord = (typed: string) => typed === WORD;

/* The story needs these. All they lose is some of their health. */
export const NEEDED_ROBOTS: RobotKind[] = ["nexus", "off", "roof", "heap", "echo"];
/* These can stay at home. */
const TOO_SCARY: RobotKind[] = ["night", "dialup", "crawler"];
const ONE_IN = 7;
export const BOSS_HEALTH = 0.4;
const DAMAGE = 0.35;
export const COLD = 0.4;
const FALL_DAMAGE = 10;
/* Seconds in which nothing can happen to somebody who has just been saved. */
const SAFE_TIME = 1.5;
const CAUGHT_LINES = [
  "got you. watch your feet.",
  "nope. not today. back up you go.",
  "i put you back. you're welcome. again.",
];

export function startIveMode(game: Game, everybodyDies: boolean) {
  game.iveMode = { everybodyDies, safeUntil: 0 };
  if (!everybodyDies) return;
  /* Nobody finds the Intern in time. */
  game.intern = null;
  game.hasMetIntern = true;
  game.internDiedAt = { floor: 0, isElsewhere: false };
  for (const locker of game.lockers) {
    if (locker.content === "intern") locker.content = "nothing";
  }
}

export const greetIve = ({ everybodyDies }: Pick<IveMode, "everybodyDies">) =>
  everybodyDies
    ? "everybody? ...okay. if you're sure. it's going to be very quiet."
    : "oh, it's YOU. i told most of them to take the day off. don't tell the others.";

/* Which ones stay depends on their number, so it's the same ones every time somebody looks. */
function hasToWork({ kind, id }: Robot): boolean {
  if (NEEDED_ROBOTS.includes(kind)) return true;
  return !TOO_SCARY.includes(kind) && id % ONE_IN === 0;
}

/* Called every step, because they come from everywhere: waves, vents, doors, and out of the snow. */
export function sendRobotsHome(game: Game) {
  if (game.iveMode) game.robots = game.robots.filter(hasToWork);
}

export function damageInIveMode({ iveMode, time }: Game, damage: number): number {
  if (!iveMode) return damage;
  return time < iveMode.safeUntil ? 0 : Math.ceil(damage * DAMAGE);
}

/* Instead of dying in the void. False in the normal game. */
export function catchPlayer(game: Game): boolean {
  const { iveMode, player, lastSafePlace, time } = game;
  if (!iveMode) return false;
  Object.assign(player, lastSafePlace, { speedX: 0, speedY: 0, speedZ: 0, dashTime: 0, hook: null });
  player.health = Math.max(1, player.health - FALL_DAMAGE);
  iveMode.safeUntil = time + SAFE_TIME;
  const line = CAUGHT_LINES[Math.floor(game.random() * CAUGHT_LINES.length)];
  game.events.push({ type: "chanMovesDoor", line });
  return true;
}
