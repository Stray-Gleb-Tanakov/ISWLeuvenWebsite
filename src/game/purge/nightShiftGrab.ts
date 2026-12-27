/* The rules for whoever the Night Shift gets its hands on. The first time it lets go by itself. After that somebody has
   to tear themselves loose, and the longer that takes, the more it hurts. Either way it's gone afterwards. */

import { NIGHT_SHIFT, ROBOTS } from "./config";
import { damagePlayer, removeNightShift } from "./damage";
import { angleTo } from "./geometry";
import { grabberOf } from "./lunch";
import { staysAway } from "./nightShiftVisits";
import { HOLDS_AT, SHAKING } from "./shaking";
import type { Game, Grab, Input, Robot } from "./types";

export function nightShiftGrabs(game: Game, robot: Robot) {
  const { player } = game;
  const isFirst = !game.timesShaken;
  game.timesShaken = (game.timesShaken ?? 0) + 1;
  game.grab = { by: "night", robotId: robot.id, time: 0, tornFor: 0, isMeal: false, isFirst, letsGoAt: null };
  Object.assign(player, { speedX: 0, speedY: 0 });
  game.openTerminal = null;
  game.events.push({ type: "nightShiftGrabs", x: robot.x, y: robot.y });
}

/* How long somebody has to pull. */
export const tearTimeOf = ({ isFirst }: Grab): number => (isFirst ? NIGHT_SHIFT.tearTime : NIGHT_SHIFT.tearTimeAgain);

/* It hurts most in the moment when it pulls them close. */
const lengthOfShake = SHAKING.loop / SHAKING.shakesPerLoop;
const shakesUntil = (time: number): number => Math.floor((time - SHAKING.turnsFor) / lengthOfShake + 0.25);
/* So often, before it lets go by itself. */
const SHAKES = 4;
const LETS_GO_AT = SHAKING.turnsFor + SHAKES * lengthOfShake;

/* Called every step. */
export function updateShaking(game: Game, input: Input, seconds: number) {
  const { grab } = game;
  if (grab?.by !== "night") return;
  const robot = grabberOf(game);
  if (!robot) {
    game.grab = null;
    return;
  }
  const before = grab.time;
  grab.time += seconds;
  standInFront(game, robot);
  if (grab.letsGoAt !== null) {
    if (grab.time > grab.letsGoAt + SHAKING.eyesShutIn + 0.04) vanish(game, robot);
    return;
  }
  if (shakesUntil(grab.time) > Math.max(0, shakesUntil(before))) shake(game, robot);
  if (game.status === "dead") {
    game.grab = null;
    return;
  }
  grab.tornFor = input.use ? grab.tornFor + seconds : Math.max(0, grab.tornFor - seconds);
  /* Or somebody has said sudo. */
  const isFree = grab.tornFor >= tearTimeOf(grab) || robot.stunTime > 0;
  if (isFree) {
    /* No goodbyes. */
    Object.assign(grab, { letsGoAt: grab.time, isFirst: false });
    game.events.push({ type: "tornLoose" });
  } else if (grab.isFirst && grab.time >= LETS_GO_AT) {
    grab.letsGoAt = grab.time + SHAKING.looksFor;
  }
}

function standInFront({ player }: Game, robot: Robot) {
  const angle = angleTo(player, robot);
  robot.x = player.x + Math.cos(angle) * HOLDS_AT;
  robot.y = player.y + Math.sin(angle) * HOLDS_AT;
  robot.facing = angle + Math.PI;
}

function shake(game: Game, robot: Robot) {
  game.events.push({ type: "nightShiftShakes", x: robot.x, y: robot.y });
  damagePlayer(game, Math.round(NIGHT_SHIFT.damage / SHAKES), robot, ROBOTS.night.name);
}

/* Their eyes are shut now. */
function vanish(game: Game, robot: Robot) {
  const { player } = game;
  player.angle = angleTo(player, robot);
  player.pitch = 0;
  game.grab = null;
  removeNightShift(game, robot, staysAway(game) ? Infinity : NIGHT_SHIFT.backAfterTouch);
  game.events.push({ type: "nightShiftTouches", x: robot.x, y: robot.y });
}
