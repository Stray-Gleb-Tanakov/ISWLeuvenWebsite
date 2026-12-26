/* The weather in the snow. The wind always comes from where the pipe goes: whoever walks into it finds a way
   out. The cold creeps up on the player, and at the end it bites. Heaters help, and so does standing behind
   something, out of the wind. */

import { damagePlayer } from "./damage";
import { angleTo, castRay, distanceBetween, platformAt } from "./geometry";
import { isInBasement, isInHouse, isWarmHere } from "./indoors";
import { COLD } from "./iveMode";
import { isAtWarmPipe } from "./pipes";
import { chestOf } from "./player";
import type { Game, Point } from "./types";
import { PANELKI, SNOW_FLOOR, WIND } from "./specialConfig";
import { whiteoutOf } from "./whiteout";

const COLDEST = 100;

export function updateWeather(game: Game, seconds: number) {
  if (isInHouse(game)) hearWindOutside(game, seconds);
  else updateWind(game, seconds);
  updateCold(game, seconds);
  if (isInHouse(game)) return;
  const started = (value: (time: number) => number, threshold: number) =>
    value(game.time) > threshold && value(game.time - seconds) <= threshold;
  if (started(blizzardStrength, 0.05)) game.events.push({ type: "windRises" });
  if (started(eyeOpening, 0)) game.events.push({ type: "moonOpens" });
}

/* ---------- wind ---------- */

function updateWind(game: Game, seconds: number) {
  const { player, exit, time } = game;
  const snow = game.snow!;
  const { wind } = snow;
  const door = { x: exit.x + 0.5, y: exit.y + 0.5 };
  const sway = Math.sin(time * 0.13) * 0.28 + Math.sin(time * 0.31) * 0.12;
  wind.angle = angleTo(door, player) + sway;

  const distance = distanceBetween(door, player);
  const calm = clampShare((distance - WIND.calmFrom) / (WIND.calmUntil - WIND.calmFrom));
  const gust = blizzardStrength(time);
  wind.strength = (WIND.breeze + (1 - WIND.breeze) * gust) * calm;

  const speed = WIND.slowest + wind.strength * WIND.extraSpeed;
  wind.driftX += Math.cos(wind.angle) * speed * seconds;
  wind.driftY += Math.sin(wind.angle) * speed * seconds;

  const wantedShelter = isOutOfTheWind(game) ? 1 : 0;
  snow.shelter += (wantedShelter - snow.shelter) * Math.min(1, seconds * 3);
}

/* On the stairs the wind can only be heard. */
function hearWindOutside(game: Game, seconds: number) {
  const { wind } = game.snow!;
  wind.strength = WIND.breeze + (1 - WIND.breeze) * blizzardStrength(game.time);
  game.snow!.shelter = Math.min(1, game.snow!.shelter + seconds * 3);
}

const clampShare = (value: number) => Math.max(0, Math.min(1, value));

/* Is there a hill or a rack on the windy side? */
function isOutOfTheWind({ level, player, snow }: Game): boolean {
  const windward = snow!.wind.angle + Math.PI;
  const { surface } = castRay(level, chestOf(player), windward, 0.12, WIND.shelterRange);
  return surface !== "nothing";
}

/* How the wind moves the player, in tiles per second. */
export function windPush(game: Game): Point {
  const { snow, player } = game;
  /* On the pipe over the road it's hard enough already. */
  const isOnPipe = platformAt(game.level, player) !== null;
  if (!snow || isInHouse(game) || isOnPipe) return { x: 0, y: 0 };
  const { angle, strength } = snow.wind;
  const speed = WIND.push * strength * (1 - snow.shelter) * (player.crouching ? 0.4 : 1);
  return { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
}

/* Every now and then the wind picks up, and then nobody sees anything. From 0 to 1. */
export function blizzardStrength(time: number): number {
  const wave = Math.sin((time * Math.PI * 2) / SNOW_FLOOR.gustPause);
  return Math.max(0, wave) ** 5;
}

/* ---------- cold ---------- */

function updateCold(game: Game, seconds: number) {
  const snow = game.snow!;
  const kills = game.kills - snow.killsBefore;
  snow.killsBefore = game.kills;
  const wasFreezing = snow.cold > SNOW_FLOOR.warnsAt;
  const speed = changeOfCold(game);
  const change = game.iveMode && speed > 0 ? speed * COLD : speed;
  const cold = snow.cold + change * seconds - kills * SNOW_FLOOR.warmthPerKill;
  snow.cold = Math.max(0, Math.min(COLDEST, cold));
  if (!wasFreezing && snow.cold > SNOW_FLOOR.warnsAt) game.events.push({ type: "freezing" });
  if (snow.cold < COLDEST || game.time < snow.bitesAt) return;
  snow.bitesAt = game.time + 1;
  damagePlayer(game, SNOW_FLOOR.biteDamage, game.player, "the cold");
}

/* Per second. Next to a warm pipe nobody freezes, but it isn't a heater either. */
function changeOfCold(game: Game): number {
  if (isWarmHere(game)) return -SNOW_FLOOR.warmsUp;
  if (isInBasement(game)) return -PANELKI.basementWarmsUp;
  if (!isInHouse(game) && isAtWarmPipe(game)) return -SNOW_FLOOR.pipeWarmsUp;
  return coolingSpeed(game);
}

function coolingSpeed(game: Game): number {
  const { snow, time } = game;
  const { coolsDown, extraColdInGust, lessColdInShelter } = SNOW_FLOOR;
  if (isInHouse(game)) return coolsDown * PANELKI.coldOnStairs;
  const fromGust = 1 + blizzardStrength(time) * extraColdInGust;
  const inStorm = 1 + whiteoutOf(game) * SNOW_FLOOR.extraColdInStorm;
  return coolsDown * fromGust * inStorm * (1 - snow!.shelter * lessColdInShelter);
}

/* Something makes the player warmer or colder at once. */
export function changeCold({ snow }: Game, amount: number) {
  if (snow) snow.cold = Math.max(0, Math.min(COLDEST, snow.cold + amount));
}

/* ---------- the moon ---------- */

/* Most of the time the moon is only the moon. From 0, shut, to 1. */
export function eyeOpening(time: number): number {
  const { eyePause, eyeOpenTime } = SNOW_FLOOR;
  const moment = time % eyePause;
  const opensAt = eyePause - eyeOpenTime;
  if (moment < opensAt) return 0;
  const sinceOpening = moment - opensAt;
  const lidTime = 1.1;
  return Math.max(0, Math.min(1, sinceOpening / lidTime, (eyeOpenTime - sinceOpening) / lidTime));
}
