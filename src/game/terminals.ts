/* ====================================================
   Terminals that aren't ciphers. "Not hard, just kind
   of annoying" (a playtester, about the ciphers). These
   are clicked, not typed, and each floor has its own:
   - Server Room: find the overheating rack (a little logic)
   - Research Lab: repeat the blinking sequence (memory)
   - Executive Suite: spot the bug in a few lines of code
   - Biotech Lab: wire it up by the manual
   - Quantum Core: any of them
   A cipher still turns up now and then (one in four),
   for the people who like them.
   Each one is a normal Puzzle: plainText is the answer
   the screen submits, so the engine checks it the same way.
   ==================================================== */

import type { Puzzle } from "@/game/types";

export type TerminalKind = "logic" | "memory" | "bug" | "wires";
export const CLICK_KINDS: TerminalKind[] = ["logic", "memory", "bug", "wires"];
export const isClickPuzzle = (p: Puzzle | null | undefined): boolean => !!p && (CLICK_KINDS as string[]).includes(p.type);

const FLOOR_KIND: (TerminalKind | "any")[] = ["logic", "memory", "bug", "wires", "any"];
export const CIPHER_CHANCE = 0.25;

/* No ciphers (a setting on the class screen, kept in this browser): every terminal is a click puzzle, and a
   boss lockdown is the one cipher anyone can do (the word backwards). For players who aren't into crypto. */
const NO_CIPHERS_KEY = "mainframe_no_ciphers";
let noCiphers = (() => { try { return localStorage.getItem(NO_CIPHERS_KEY) === "1"; } catch { return false; } })();
export const ciphersOff = () => noCiphers;
export function setCiphersOff(on: boolean) {
  noCiphers = on;
  try { localStorage.setItem(NO_CIPHERS_KEY, on ? "1" : "0"); } catch { /* storage blocked: just for this visit */ }
}

/* Which kind of terminal stands at this spot (null: a cipher, the old way) */
export function terminalKind(floor: number, rng: () => number = Math.random): TerminalKind | null {
  const kind = FLOOR_KIND[floor] ?? (noCiphers ? "any" : undefined);
  if (!kind || (!noCiphers && rng() < CIPHER_CHANCE)) return null;
  return kind === "any" ? CLICK_KINDS[Math.floor(rng() * CLICK_KINDS.length)] : kind;
}

/* ----- the data each kind carries ----- */
export interface Rack { label: string; fan: "on" | "off"; led: "green" | "amber" | "red"; hum: "quiet" | "loud" }
export interface LogicData { racks: Rack[]; clues: string[] }
export interface MemoryData { seq: string[]; symbols: string[] }
export interface BugData { lang: string; lines: string[]; why: string }
export interface WiresData { wires: string[]; sockets: string[]; manual: Record<string, string> }
export type TerminalData = LogicData | MemoryData | BugData | WiresData;

const pick = <T,>(xs: T[], rng: () => number) => xs[Math.floor(rng() * xs.length)];
function shuffle<T>(xs: T[], rng: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/* Six racks and two or three clues that only one of them fits. Built so it always finishes: pick the
   hot rack, pick the clues, then nudge any other rack that would also fit (no "roll until it works"). */
function logic(rng: () => number): { data: LogicData; answer: string } {
  const racks: Rack[] = Array.from({ length: 6 }, (_, i) => ({
    label: `R${i + 1}`, fan: rng() < 0.5 ? "on" : "off", led: pick(["green", "amber", "red"] as const, rng), hum: rng() < 0.5 ? "quiet" : "loud",
  }));
  const target = pick(racks, rng);
  const tests: { clue: string; fits: (r: Rack) => boolean; nudge: (r: Rack) => void }[] = [
    { clue: `its fan is ${target.fan}`, fits: (r) => r.fan === target.fan, nudge: (r) => { r.fan = target.fan === "on" ? "off" : "on"; } },
    { clue: `its LED is ${target.led}`, fits: (r) => r.led === target.led, nudge: (r) => { r.led = target.led === "red" ? "amber" : "red"; } },
    { clue: `it sounds ${target.hum}`, fits: (r) => r.hum === target.hum, nudge: (r) => { r.hum = target.hum === "loud" ? "quiet" : "loud"; } },
  ];
  const chosen = shuffle(tests, rng).slice(0, rng() < 0.5 ? 2 : 3);
  racks.forEach((r, i) => {
    if (r !== target && chosen.every((t) => t.fits(r))) chosen[i % chosen.length].nudge(r);
  });
  return { data: { racks, clues: chosen.map((t) => t.clue) }, answer: target.label };
}

const SYMBOLS = ["▲", "●", "■", "◆", "★"];
function memory(floor: number, rng: () => number): { data: MemoryData; answer: string } {
  const seq = Array.from({ length: 4 + Math.min(2, Math.floor(floor / 2)) }, () => pick(SYMBOLS, rng));
  return { data: { seq, symbols: SYMBOLS }, answer: seq.map((s) => SYMBOLS.indexOf(s)).join("") };
}

/* Short, readable snippets with one wrong line (the answer is its number, from 1) */
const BUGS: { lang: string; lines: string[]; bad: number; why: string }[] = [
  { lang: "python", lines: ["def average(xs):", "    total = 0", "    for x in xs:", "        total += x", "    return total / len(x)"], bad: 5, why: "len(x) should be len(xs)" },
  { lang: "python", lines: ["def is_even(n):", "    if n % 2 = 0:", "        return True", "    return False"], bad: 2, why: "= assigns; comparing needs ==" },
  { lang: "javascript", lines: ["const names = ['ive', 'jonas', 'thomas'];", "for (let i = 0; i <= names.length; i++) {", "  console.log(names[i]);", "}"], bad: 2, why: "<= runs one past the end: it should be <" },
  { lang: "python", lines: ["def greet(name):", "    message = 'hi ' + name", "    print(message)", "", "greet()"], bad: 5, why: "greet() is called without the name it needs" },
  { lang: "javascript", lines: ["function double(n) {", "  const result = n * 2;", "}", "console.log(double(21));"], bad: 3, why: "it never returns result, so this logs undefined" },
  { lang: "python", lines: ["scores = [3, 9, 4]", "best = 0", "for s in scores:", "    if s < best:", "        best = s", "print(best)"], bad: 4, why: "to find the best it should be s > best" },
  { lang: "javascript", lines: ["let count = 0;", "function add() {", "  let count = count + 1;", "}", "add();"], bad: 3, why: "a new count shadows the outer one, and reads itself before it exists" },
  { lang: "python", lines: ["items = ['eclair', 'coffee']", "items.append('crisps')", "print(items[3])"], bad: 3, why: "three items: the last one is items[2]" },
];
function bug(rng: () => number): { data: BugData; answer: string } {
  const b = pick(BUGS, rng);
  return { data: { lang: b.lang, lines: b.lines, why: b.why }, answer: String(b.bad) };
}

/* Wire colours on the left, sockets marked with symbols on the right, and the manual says which goes where */
const COLOURS = ["red", "blue", "green", "yellow"];
function wires(rng: () => number): { data: WiresData; answer: string } {
  const marks = shuffle(SYMBOLS.slice(0, 4), rng);
  const manual: Record<string, string> = Object.fromEntries(COLOURS.map((c, i) => [c, marks[i]]));
  const wiresOrder = shuffle(COLOURS, rng);
  const sockets = shuffle(marks, rng);
  // the answer: for each wire, top to bottom, the number of the socket it goes into
  const answer = wiresOrder.map((c) => sockets.indexOf(manual[c])).join("");
  return { data: { wires: wiresOrder, sockets, manual }, answer };
}

const HINTS: Record<TerminalKind, string> = {
  logic: "One of these racks is overheating. Read the clues and pick it.",
  memory: "Watch the sequence, then click the symbols back in the same order.",
  bug: "One line of this code is wrong. Click it.",
  wires: "Connect each wire to the socket the manual says. Click a wire, then its socket.",
};

export function createTerminal(kind: TerminalKind, floor: number, x: number, y: number, id: string, rng: () => number = Math.random): Puzzle {
  const made = kind === "logic" ? logic(rng) : kind === "memory" ? memory(floor, rng) : kind === "bug" ? bug(rng) : wires(rng);
  return {
    id, x, y, floor, solved: false, type: kind, plainText: made.answer, cipherText: "", hint: HINTS[kind],
    // same rewards as a cipher terminal
    reward: [
      { id: `pr-${id}`, name: "Mana Cell", description: "Restores 30 MP", type: "mana" as const, value: 30 },
      { id: `pr-${id}`, name: "NanoMed Kit+", description: "Restores 35 HP", type: "heal" as const, value: 35 },
      { id: `pr-${id}`, name: "Antidote Patch", description: "Clears all status effects", type: "antidote" as const, value: 0 },
    ][Math.floor(rng() * 3)],
    rewardXp: 30 + floor * 35, data: made.data,
  } as Puzzle;
}

export const KIND_NAME: Record<TerminalKind, string> = { logic: "DIAGNOSTICS", memory: "MEMORY CHECK", bug: "CODE REVIEW", wires: "PATCH PANEL" };
