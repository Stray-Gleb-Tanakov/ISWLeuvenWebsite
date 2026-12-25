/* The style meter. ISW-Chan gets bored quickly: she wants to see something new every time. A high rank
   gives more score and a bit of health, and at the bottom she sends more robots. */

import { STYLE } from "./config";
import type { Game, HitMethod, Robot } from "./types";
import { sendWave } from "./waves";

interface Move {
  label: string;
  points: number;
}

export const MOVES = {
  blade: { label: "paperwork", points: 25 },
  backstab: { label: "it never knew", points: 60 },
  lunge: { label: "express delivery", points: 45 },
  thrown: { label: "boomerang", points: 45 },
  staple: { label: "stapled", points: 12 },
  shred: { label: "shredded", points: 22 },
  ping: { label: "geometry", points: 45 },
  reflect: { label: "return to sender", points: 70 },
  explosion: { label: "chain of command", points: 35 },
  sudo: { label: "rm -rf", points: 10 },
  void: { label: "gravity works", points: 90 },
  cable: { label: "shock therapy", points: 80 },
  fan: { label: "fan favourite", points: 90 },
  command: { label: "kill -9", points: 60 },
  dialup: { label: "let them fight", points: 50 },
  door: { label: "mind the gap", points: 85 },
  intern: { label: "employee of the month", points: 100 },
  dog: { label: "good boy", points: 40 },
  beam: { label: "rightful administrator", points: 60 },
  car: { label: "look both ways", points: 95 },
  caught: { label: "peekaboo", points: 40 },
  lightsOn: { label: "found the switch", points: 300 },
  hooked: { label: "come here", points: 35 },
  airborne: { label: "airborne", points: 25 },
  multiple: { label: "buy one get one", points: 30 },
  denied: { label: "denied", points: 20 },
  undressed: { label: "undressed a firewall", points: 40 },
  blinded: { label: "smile", points: 15 },
  yourself: { label: "killed yourself. well done", points: 200 },
} satisfies Record<string, Move>;
export type MoveId = keyof typeof MOVES;

/* From worst to best, with the points each one starts at. */
export const RANKS = [
  { name: "boring.", from: 0 },
  { name: "meh", from: 80 },
  { name: "okay?", from: 180 },
  { name: "nice", from: 310 },
  { name: "WAIT WHAT", from: 470 },
  { name: "LEGALLY DISTINCT", from: 650 },
];
const MAX_POINTS = 800;

export interface StyleEntry {
  label: string;
  points: number;
  time: number;
}

export interface Style {
  points: number;
  rank: number;
  /* The last moves. Doing the same thing again is worth less every time. */
  recentMoves: MoveId[];
  /* What the screen shows. */
  entries: StyleEntry[];
  lastKillAt: number;
  boredSince: number;
}

export function createStyle(): Style {
  return {
    points: 0,
    rank: 0,
    recentMoves: [],
    entries: [],
    lastKillAt: -Infinity,
    boredSince: 0,
  };
}

function rankFor(points: number): number {
  return RANKS.filter((rank) => points >= rank.from).length - 1;
}

function changePoints(game: Game, points: number) {
  const { style } = game;
  style.points = Math.max(0, Math.min(MAX_POINTS, points));
  const rank = rankFor(style.points);
  if (rank === style.rank) return;
  game.events.push({ type: "styleRank", rank, wentUp: rank > style.rank });
  style.rank = rank;
  if (rank === 0) style.boredSince = game.time;
}

export function addStyle(game: Game, id: MoveId) {
  const { style } = game;
  const move = MOVES[id];
  const repeats = style.recentMoves.filter((recent) => recent === id).length;
  const points = Math.round(move.points * STYLE.repeatMultiplier ** repeats);
  style.recentMoves = [...style.recentMoves, id].slice(-STYLE.remembersMoves);
  style.entries = [...style.entries, { label: move.label, points, time: game.time }].slice(-4);
  game.score += points * (1 + style.rank);
  changePoints(game, style.points + points);
}

/* A kill can be worth several moves at once. */
export function addKillStyle(game: Game, robot: Robot, method: HitMethod) {
  const { player, style } = game;
  addStyle(game, robot.kind === "echo" ? "yourself" : method);
  if (game.time - robot.hookedAt < STYLE.hookedTime) addStyle(game, "hooked");
  if (!player.isOnGround) addStyle(game, "airborne");
  if (game.time - style.lastKillAt < STYLE.multipleKillTime) addStyle(game, "multiple");
  style.lastKillAt = game.time;

  const isImpressed = style.rank >= STYLE.healingRank;
  if (isImpressed) player.health = Math.min(player.maxHealth, player.health + STYLE.healPerKill);
}

export function loseStyle(game: Game) {
  changePoints(game, game.style.points * STYLE.keptWhenHurt);
}

/* The better the rank, the faster it fades. */
export function updateStyle(game: Game, seconds: number) {
  const { style } = game;
  const fade = STYLE.fadePerSecond + style.rank * STYLE.extraFadePerRank;
  if (style.points > 0) changePoints(game, style.points - fade * seconds);

  const isBored = style.rank === 0 && game.time - style.boredSince > STYLE.boredAfter;
  if (!isBored || game.special !== null || game.wayUp) return;
  style.boredSince = game.time;
  game.events.push({ type: "chanBored" });
  sendWave(game, STYLE.boredWave);
}
