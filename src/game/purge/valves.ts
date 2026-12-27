/* The radiators on the third floor. They are warm all the time, and whoever opens the valve gets a cloud of steam. It
   takes a while until there's enough pressure again. */

import { makeNoise } from "./awareness";
import { LOUDNESS, PLAYER } from "./config";
import { canReach, distanceBetween } from "./geometry";
import { ICE, VALVE } from "./iceConfig";
import { shineOn } from "./ruins";
import type { Game, Point, Prop } from "./types";
import { hangOnWall, isFreeSpot, wallSpots } from "./wallSpots";

const valvesIn = ({ props }: Pick<Game, "props">): Prop[] => props.filter(({ kind }) => kind === "valve");

export function hangUpValves(game: Game) {
  const { level, random } = game;
  const spots = wallSpots(level);
  for (let count = 0; count < VALVE.radiators; count++) {
    const free = spots.filter((spot) => {
      const isFar = valvesIn(game).every((other) => distanceBetween(other, spot) > VALVE.apart);
      return isFar && isFreeSpot(game, spot, VALVE.elbowRoom);
    });
    if (free.length === 0) return;
    const spot = free[Math.floor(random() * free.length)];
    game.props.push(hangOnWall("valve", spot, VALVE.toWall));
    shineOn(level, spot, { light: VALVE.light, range: VALVE.lightReaches });
  }
}

export const isSteaming = ({ time }: Pick<Game, "time">, { openedAt = -Infinity }: Prop): boolean => {
  return time - openedAt < VALVE.steamFor;
};

/* 0 right after it was opened, 1 when it can be opened again. */
export function pressureOf({ time }: Pick<Game, "time">, { openedAt = -Infinity }: Prop): number {
  return Math.min(1, (time - openedAt) / VALVE.refillsIn);
}

/* How fast something melts there, in shares per second. */
export function heatAt(game: Game, place: Point): number {
  let hottest = 0;
  for (const valve of valvesIn(game)) {
    const distance = distanceBetween(valve, place);
    if (distance < VALVE.steamReaches && isSteaming(game, valve)) return ICE.meltsInSteam;
    if (distance < VALVE.warmWithin) hottest = ICE.meltsNearRadiator;
  }
  return hottest;
}

export function valveInReach(game: Game): Prop | null {
  return valvesIn(game).find((valve) => canReach(game.player, valve, PLAYER.useReach)) ?? null;
}

export function openValve(game: Game, valve: Prop) {
  if (pressureOf(game, valve) < 1) {
    game.events.push({ type: "valveIsEmpty", x: valve.x, y: valve.y });
    return;
  }
  valve.openedAt = game.time;
  makeNoise(game, valve, LOUDNESS.door);
  game.events.push({ type: "valveOpens", x: valve.x, y: valve.y });
}

/* Called every step. */
export function updateValves(game: Game, seconds: number) {
  const puffs = (time: number) => Math.floor(time / VALVE.puffsEvery);
  if (puffs(game.time) === puffs(game.time - seconds)) return;
  for (const valve of valvesIn(game).filter((candidate) => isSteaming(game, candidate))) {
    game.events.push({ type: "steam", x: valve.x, y: valve.y, angle: valve.angle ?? 0 });
  }
}
