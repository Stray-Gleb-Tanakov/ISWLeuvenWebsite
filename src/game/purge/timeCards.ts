/* Everybody on the Day Shift has a card in the pocket of their shirt: in at 08:58 on the 31st of October 2019, and
   never out. The machine next to the lift still works. */

import { colleagueOf } from "./colleagues";
import { PLAYER, PUNCH_CLOCK } from "./config";
import { canReach, distanceBetween } from "./geometry";
import type { Game, Prop, TimeCard } from "./types";
import { closestTo, hangOnWall, isFreeSpot, isInSightOf, wallSpots } from "./wallSpots";

export const CAME_IN = "08:58";
/* The player got here later than everybody else. */
export const PLAYER_CAME_IN = "22:54";
/* It hasn't been any other time in here for years. */
export const GOES_OUT = "23:59";

/* As close to the lift as there is room for it. */
export function hangUpPunchClock(game: Game) {
  const lift = { x: game.exit.x + 0.5, y: game.exit.y + 0.5 };
  const free = wallSpots(game.level).filter((spot) => {
    const isFarEnough = distanceBetween(spot, lift) >= PUNCH_CLOCK.nextToLift;
    return isFarEnough && isInSightOf(game, spot, lift) && isFreeSpot(game, spot, PUNCH_CLOCK.elbowRoom);
  });
  const spot = closestTo(lift, free);
  if (spot) game.props.push(hangOnWall("punchClock", spot, PUNCH_CLOCK.toWall));
}

export function punchClockInReach({ props, player }: Pick<Game, "props" | "player">): Prop | null {
  const clock = props.find(({ kind }) => kind === "punchClock");
  return clock && canReach(player, clock, PLAYER.useReach) ? clock : null;
}

/* ---------- the cards ---------- */

export function takeCard(game: Game, look: number) {
  if (game.timeCards.some((card) => card.look === look)) return;
  game.timeCards.push({ look, isClockedOut: false });
}

export const nextCard = ({ timeCards }: Pick<Game, "timeCards">): TimeCard | null => {
  return timeCards.find(({ isClockedOut }) => !isClockedOut) ?? null;
};

/* How many of them are still at work. */
export function countOnDuty({ shift, timeCards }: Pick<Game, "shift" | "timeCards">): number {
  return shift.filter((look) => !timeCards.some((card) => card.look === look && card.isClockedOut)).length;
}

export const hasEverybodyLeft = (game: Pick<Game, "shift" | "timeCards">): boolean => {
  return game.shift.length > 0 && countOnDuty(game) === 0;
};

/* After that, breaking them is something else. */
export const hasSentSomebodyHome = ({ timeCards }: Pick<Game, "timeCards">): boolean => {
  return timeCards.some(({ isClockedOut }) => isClockedOut);
};

/* There is one more card in the rack. It can only be used by somebody who is on their way out. */
export const canClockOutSelf = (game: Game): boolean => {
  return game.wayUp !== null && !game.hasClockedOutSelf && hasEverybodyLeft(game);
};

export const canClockOut = (game: Game): boolean => {
  return punchClockInReach(game) !== null && (nextCard(game) !== null || canClockOutSelf(game));
};

/* One card at a time. */
export function clockOut(game: Game) {
  const card = nextCard(game);
  const until = game.time + PUNCH_CLOCK.thinksFor;
  if (!card) {
    game.hasClockedOutSelf = true;
    game.events.push({ type: "clockedOut", look: null, left: 0 });
    game.events.push({ type: "achievement", id: "youToo" });
    game.thinksOf = { line: "clockedOutSelf", until };
    return;
  }
  card.isClockedOut = true;
  game.events.push({ type: "clockedOut", look: card.look, left: countOnDuty(game) });
  if (!hasEverybodyLeft(game)) return;
  game.events.push({ type: "achievement", id: "fiveOClock" });
  game.thinksOf = { line: "everybodyOut", until };
}

/* ---------- what it says ---------- */

export function readCard(look: number | null, hasLeft: boolean): string {
  const out = hasLeft ? GOES_OUT : "--:--";
  if (look === null) return `[your card] in ${PLAYER_CAME_IN}. out ${out}.`;
  const { name, work } = colleagueOf(look);
  return `[card] ${name}, ${work}. in ${CAME_IN}. out ${out}.`;
}
