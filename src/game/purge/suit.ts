/* The suit at the end of the second floor. The lift doesn't go down with anybody in normal clothes. It hangs in
   a locker next to the lift that only opens when there is power, and it closes at the back, so nobody gets into
   it alone. It keeps them warm in the snow, and there is a cable on its belt that holds one person, see
   rope.ts. */

import { PLAYER, SUIT, WEAPON_ORDER } from "./config";
import { angleTo, canReach, distanceBetween, normalizeAngle } from "./geometry";
import { tileIndex } from "./level";
import { shineOn } from "./ruins";
import type { Game, Player, Prop } from "./types";
import { closestTo, hangOnWall, isFreeSpot, isInSightOf, wallSpots } from "./wallSpots";

/* ---------- where it hangs ---------- */

export function findSuitLocker({ props }: Pick<Game, "props">): Prop | null {
  return props.find(({ kind }) => kind === "suitLocker") ?? null;
}

/* As close to the lift as possible, but not right in front of it, in sight of it, and with nothing else in the
   way. */
export function hangUpSuit(game: Game) {
  const { level, exit } = game;
  const lift = { x: exit.x + 0.5, y: exit.y + 0.5 };
  const free = wallSpots(level).filter((place) => {
    const isFarEnough = distanceBetween(place, lift) >= SUIT.nextToLift;
    return isFarEnough && isInSightOf(game, place, lift) && isFreeSpot(game, place, SUIT.elbowRoom);
  });
  const spot = closestTo(lift, free);
  if (!spot) return;
  game.props.push(hangOnWall("suitLocker", spot, SUIT.againstWall));

  const { wall } = spot;
  const [x, y] = [Math.floor(spot.x), Math.floor(spot.y)];
  if (!level.old) return;
  /* Somebody keeps the ice off this one. */
  const { signs, frost } = level.old;
  frost[tileIndex(level, x, y)] = 0;
  const isElsewhere = (sign: { openX: number; openY: number }) => sign.openX !== x || sign.openY !== y;
  level.old.signs = signs.filter(isElsewhere);
  level.old.signs.push({ kind: "workClothes", x: x + wall.x, y: y + wall.y, openX: x, openY: y });
}

/* With the last fuse. A small lamp comes on in there. */
export function openSuitLocker(game: Game) {
  const locker = findSuitLocker(game);
  if (!locker || game.player.hasSuit) return;
  shineOn(game.level, locker, SUIT.lamp);
  game.events.push({ type: "suitLockerOpens", x: locker.x, y: locker.y });
}

export type SuitLockerState = "locked" | "full" | "empty";

export function stateOfSuitLocker({ player, liftPowered, dressing }: Game): SuitLockerState {
  const isTaken = dressing !== null && dressing.time > SUIT.offTheHanger;
  if (player.hasSuit || isTaken) return "empty";
  return liftPowered ? "full" : "locked";
}

/* The door opens away from the lift, so it doesn't hide what's in there. */
export function hasHingeOnRight({ exit }: Game, locker: Prop): boolean {
  const toLift = angleTo(locker, { x: exit.x + 0.5, y: exit.y + 0.5 });
  return normalizeAngle(toLift - (locker.angle ?? 0)) > 0;
}

/* ---------- the lift ---------- */

export function needsSuit(game: Game): boolean {
  return !game.player.hasSuit && findSuitLocker(game) !== null;
}

/* Called for as long as somebody stands there without it. */
export function refuseLift(game: Game) {
  const { time, liftRefusedAt } = game;
  if (liftRefusedAt !== null && time < liftRefusedAt + SUIT.refusesEvery) return;
  game.liftRefusedAt = time;
  game.events.push({ type: "liftRefuses" });
}

/* ---------- putting it on ---------- */

export function suitInReach(game: Game): Prop | null {
  const locker = findSuitLocker(game);
  if (!locker || game.player.hasSuit) return null;
  return canReach(game.player, locker, PLAYER.useReach) ? locker : null;
}

export const canPutOnSuit = (game: Game) => game.liftPowered && suitInReach(game) !== null;

/* There was a stapler in the pocket. */
const IN_THE_POCKET = { weapon: "stapler", staples: 24 } as const;

export function wearSuit(player: Player) {
  if (player.hasSuit) return;
  const { weapon, staples } = IN_THE_POCKET;
  Object.assign(player, { hasSuit: true, breath: 1, isOutOfBreath: false });
  player.weapons = WEAPON_ORDER.filter((kind) => kind === weapon || player.weapons.includes(kind));
  player.ammo.staples = Math.max(player.ammo.staples, staples);
}

export function putOnSuit(game: Game) {
  const locker = suitInReach(game)!;
  game.dressing = { time: 0, locker: { x: locker.x, y: locker.y } };
  game.events.push({ type: "suitTaken" });
}

/* Everything else stands still in the meantime. Nobody should get hit with a jacket over their head. */
export function updateDressing(game: Game, seconds: number) {
  const { player, events } = game;
  const dressing = game.dressing!;
  const before = dressing.time;
  dressing.time += seconds;
  const isMoment = (moment: number) => before < moment && dressing.time >= moment;

  const turn = normalizeAngle(angleTo(player, dressing.locker) - player.angle);
  player.angle = normalizeAngle(player.angle + turn * Math.min(1, seconds * SUIT.turnSpeed));
  player.pitch *= Math.max(0, 1 - seconds * SUIT.turnSpeed);
  Object.assign(player, { speedX: 0, speedY: 0 });

  if (isMoment(SUIT.darkFrom)) wearSuit(player);
  if (isMoment(SUIT.saysAt)) events.push({ type: "suitCloses" });
  SUIT.buckles.forEach((moment, index) => {
    if (isMoment(moment)) events.push({ type: "buckle", isLast: index === SUIT.buckles.length - 1 });
  });
  if (dressing.time < SUIT.time) return;
  game.dressing = null;
  events.push({ type: "suitOn" });
}

/* ---------- what it looks like from the inside ---------- */

/* From 0 to 1 between two moments, slow at both ends. */
function shareBetween(time: number, from: number, to: number): number {
  const share = Math.max(0, Math.min(1, (time - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

/* How far the cloth has come down over the eyes, and how far it's gone again. */
export function clothOver({ dressing }: Pick<Game, "dressing">): { down: number; off: number } | null {
  if (!dressing) return null;
  const { clothFrom, darkFrom, lightFrom, time } = SUIT;
  return {
    down: shareBetween(dressing.time, clothFrom, darkFrom),
    off: shareBetween(dressing.time, lightFrom, time),
  };
}
