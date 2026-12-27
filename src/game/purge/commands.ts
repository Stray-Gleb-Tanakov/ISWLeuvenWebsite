/* The terminals on the walls. The player walks up to one, presses the use key and types, while
   everything around them keeps moving. */

import { makeNoise } from "./awareness";
import { LOUDNESS, PLAYER, ROBOTS, TERMINAL } from "./config";
import { breakDoor, damageRobot } from "./damage";
import { acceptDeal, maybeOfferDeal } from "./deals";
import { angleTo, canReach, distanceBetween, normalizeAngle } from "./geometry";
import { tileIndex } from "./level";
import { closedDoors, doorCentre, isDoorShut, moveMetalDoor } from "./metalDoors";
import type { Game, Robot, RobotKind, Terminal } from "./types";

/* What the player may call each kind of robot. */
const PROCESS_NAMES: Record<RobotKind, string[]> = {
  dayshift: ["dayshift", "colleague"],
  lunch: ["lunch", "canteen"],
  onhold: ["caller", "ticket"],
  root: ["root", "admin"],
  copy: ["copy", "paper"],
  ice: ["ice"],
  sweeper: ["vacuum", "sweeper"],
  drone: ["drone"],
  walker: ["rack", "walker"],
  printer: ["printer"],
  courier: ["courier"],
  crawler: ["crawler"],
  mouse: ["mouse", "mice"],
  vending: ["vending", "cola"],
  firewall: ["firewall"],
  projector: ["projector"],
  dialup: ["dialup", "dial-up", "modem"],
  echo: ["you", "me", "yesterday"],
  night: ["nightshift"],
  nexus: ["nexus"],
  off: ["off"],
  roof: ["technician"],
  heap: ["heap"],
  auger: ["auger", "drill"],
  plow: ["plow", "snowplow"],
  caller: ["caller"],
  kettle: ["kettle"],
  radiator: ["radiator"],
};
const HELP = [
  "ls            what is running nearby",
  "kill <name>   for example: kill drone",
  "doors         the metal ones, with their numbers",
  "open 3        or: close 3. closing one ON something works too",
  "open all      also the wooden ones",
  "lights on     for a while. or: lights off",
  "cables off    for a while. also: fans off, cameras off",
  "scan          the whole map",
  "notes         what they wrote about you",
  "charge        your flashlight",
  "exit          run",
];

type Command = (game: Game, argument: string) => Result;
interface Result {
  lines: string[];
  /* Only commands that did something use up the terminal. */
  costsUse: boolean;
}
const answer = (...lines: string[]): Result => ({ lines, costsUse: false });
const success = (...lines: string[]): Result => ({ lines, costsUse: true });

const COMMANDS: Record<string, Command> = {
  help: () => answer(...HELP),
  ls: listRobots,
  ps: listRobots,
  kill: killProcess,
  doors: listDoors,
  open: (game, argument) => useDoors(game, argument, true),
  close: (game, argument) => useDoors(game, argument, false),
  deal: takeDeal,
  no: refuseDeal,
  lights: switchLights,
  cables: switchOff("cables"),
  fans: switchOff("fans"),
  cameras: switchOff("cameras"),
  scan: scanFloor,
  charge: chargeTorch,
  notes: showNotes,
  whoami: () => answer("intruder"),
  pwd: () => answer("/basement/further/down/than/you/think"),
  cat: () => answer("meow. (firewall is asleep. don't.)"),
  rm: () => answer("rm: nice try. [Q] is right there."),
  sudo: () => answer("you are not in the sudoers file. ISW-Chan has been told. she laughed."),
  vim: () => answer("no. you'd never get out."),
  please: () => answer("...that's not a command. but thank you."),
};

export function terminalInReach(game: Game): Terminal | null {
  const terminal = game.terminals.find((candidate) => {
    return isTerminalUseful(game, candidate) && canReach(game.player, candidate, PLAYER.useReach);
  });
  return terminal ?? null;
}

/* An empty terminal can still move metal doors, so nobody ever gets stuck. */
export function isTerminalUseful(game: Game, terminal: Terminal): boolean {
  return terminal.usesLeft > 0 || closedDoors(game.level).length > 0;
}
const WORKS_WHEN_EMPTY = ["help", "doors", "open", "close", "deal", "no"];

export function openTerminal(game: Game, terminal: Terminal) {
  game.openTerminal = terminal;
  maybeOfferDeal(game, terminal);
  game.events.push({ type: "terminalOpens" });
}

export function closeTerminal(game: Game) {
  game.openTerminal = null;
}

/* Runs what the player typed and returns the terminal's answer. */
export function runCommand(game: Game, text: string): string[] {
  const terminal = game.openTerminal;
  if (!terminal) return [];
  /* Mechanical keyboard. */
  makeNoise(game, terminal, LOUDNESS.typing);

  const [name = "", ...rest] = text.trim().toLowerCase().split(/\s+/);
  if (name === "") return [];
  if (name === "exit" || name === "quit") {
    closeTerminal(game);
    return [];
  }
  const command = Object.keys(COMMANDS).includes(name) ? COMMANDS[name] : null;
  if (!command) return [`${name}: command not found. try: help`];
  const argument = rest.join(" ");
  const isEmpty = terminal.usesLeft <= 0;
  if (isEmpty && (!WORKS_WHEN_EMPTY.includes(name) || argument === "all")) {
    return ["not enough power left. it can only do single doors now."];
  }

  const { lines, costsUse } = command(game, argument);
  if (!costsUse) return lines;
  terminal.usesLeft--;
  game.events.push({ type: "commandWorks", name });
  if (terminal.usesLeft > 0) return [...lines, `(${terminal.usesLeft} left before this one dies)`];
  if (!isTerminalUseful(game, terminal)) closeTerminal(game);
  return lines;
}

/* ---------- commands ---------- */

function robotsNearby(game: Game): Robot[] {
  return game.robots
    .filter((robot) => robot.health > 0 && distanceBetween(robot, game.player) < TERMINAL.range)
    .sort((first, second) => {
      return distanceBetween(first, game.player) - distanceBetween(second, game.player);
    });
}

function listRobots(game: Game): Result {
  const counts = new Map<string, number>();
  for (const robot of robotsNearby(game)) {
    const [name] = PROCESS_NAMES[robot.kind];
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  if (counts.size === 0) return answer("nothing. suspicious.");
  const list = [...counts].map(([name, count]) => `${name}${count > 1 ? ` x${count}` : ""}`);
  return answer(list.join("   "));
}

function killProcess(game: Game, argument: string): Result {
  const name = argument.replace(/^-9\s+/, "");
  if (name === "") return answer("kill what? try: ls");
  const kinds = Object.keys(PROCESS_NAMES) as RobotKind[];
  const kind = kinds.find((candidate) => {
    return PROCESS_NAMES[candidate].some((word) => name === word || name === `${word}s`);
  });
  if (!kind) return answer(`kill: ${name}: no such process`);
  if (kind === "night") return answer("kill: nightshift: operation not permitted. ever.");
  if (kind === "nexus") return answer("kill: nexus: he's a good boy. no.");
  if (kind === "echo") return answer("kill: you: do it yourself.");

  const victims = robotsNearby(game)
    .filter((robot) => robot.kind === kind)
    .slice(0, TERMINAL.maxKills);
  if (victims.length === 0) return answer(`kill: ${name}: not running nearby`);
  for (const robot of victims) {
    damageRobot(game, robot, TERMINAL.killDamage, "command", game.player);
  }
  return success(`killed ${victims.length} x ${ROBOTS[kind].name}`);
}

/* Clockwise, starting straight ahead. */
const DIRECTIONS = ["ahead", "right", "behind you", "left"];

function listDoors(game: Game): Result {
  const { player, level } = game;
  if (level.metalDoors.length === 0) return answer("no metal doors on this floor.");
  const lines = level.metalDoors.map((door) => {
    const centre = doorCentre(door);
    const angle = normalizeAngle(angleTo(player, centre) - player.angle);
    const direction = DIRECTIONS[(Math.round(angle / (Math.PI / 2)) + 4) % 4];
    const state = isDoorShut(door) ? "SHUT" : "open";
    const distance = Math.round(distanceBetween(player, centre));
    return `door ${door.number}  ${state}  ${distance}m, ${direction}`;
  });
  return answer(...lines);
}

/* A single metal door is free, but everybody hears it. */
function useDoors(game: Game, argument: string, shouldOpen: boolean): Result {
  const { metalDoors } = game.level;
  const verb = shouldOpen ? "open" : "close";
  if (argument === "all" || argument === "doors") {
    for (const door of metalDoors) moveMetalDoor(game, door, shouldOpen);
    if (shouldOpen) breakWoodenDoors(game);
    return success("click. click. click.");
  }
  const door = metalDoors.find(({ number }) => number === Number(argument.replace("door ", "")));
  if (!door) return answer(`${verb} which one? try: doors`);
  if (isDoorShut(door) !== shouldOpen) return answer(`door ${door.number} already is.`);
  moveMetalDoor(game, door, shouldOpen);
  return answer(`door ${door.number}: ${shouldOpen ? "opening. they heard that." : "closing."}`);
}

function breakWoodenDoors(game: Game) {
  game.level.tiles.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (tile === "D") breakDoor(game, x, y);
    });
  });
}

function takeDeal(game: Game): Result {
  if (!game.deal) return answer("nobody offered you anything.");
  return answer(acceptDeal(game));
}

function refuseDeal(game: Game): Result {
  if (!game.deal) return answer("no what?");
  game.deal = null;
  return answer("[ISW-Chan] fine. be like that.");
}

function switchLights(game: Game, argument: string): Result {
  if (argument !== "on" && argument !== "off") return answer("lights: on or off?");
  const isOn = argument === "on";
  game.lightsUntil = game.time + TERMINAL.effectTime;
  game.lightsAreOn = isOn;
  return success(isOn ? "let there be light. briefly." : "good. they hate this.");
}

type Device = "cables" | "fans" | "cameras";

function switchOff(device: Device): Command {
  return (game, argument) => {
    if (argument !== "off") return answer(`${device}: you can only turn them off.`);
    const until = game.time + TERMINAL.effectTime;
    if (device === "cables") game.cablesOffUntil = until;
    if (device === "fans") game.fansOffUntil = Math.max(game.fansOffUntil, until);
    if (device === "cameras") {
      for (const camera of game.cameras) camera.cooldown = TERMINAL.effectTime;
    }
    return success(`${device} off for ${TERMINAL.effectTime} seconds`);
  };
}

function scanFloor(game: Game): Result {
  const { level, seenTiles } = game;
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const isVoid = level.surfaces[tileIndex(level, x, y)] === "void";
      if (!isVoid) seenTiles.add(y * 1000 + x);
    }
  }
  return success("floor plan downloaded. hold [tab].");
}

function showNotes({ notes }: Game): Result {
  if (notes.board.length === 0) return answer("robots/notes.txt is empty. they don't know you yet.");
  return answer(...notes.board);
}

function chargeTorch(game: Game): Result {
  game.player.battery = PLAYER.maxBattery;
  return success("battery full. use it.");
}
