/* Everything the player broke in this run, in one pile, and awake. The more they broke, the bigger it
   is. It fights with what they broke most. Whatever they break next to it gets eaten. */

import { MICE_PER_PACK, PLAYER, ROBOTS, TURN } from "./config";
import { damagePlayer, pushPlayer } from "./damage";
import { angleTo, distanceBetween, normalizeAngle } from "./geometry";
import { isSolid, setTile, type Level } from "./level";
import { addRobotShot, scaleDamage, shoot } from "./robotActions";
import { applyPush, moveRobot, robotCentre, updateRobotHeight } from "./robotBody";
import { createRobot, dropItem } from "./spawn";
import type { Game, Heap, HeapAttack, ItemKind, Point, Robot, RobotKind } from "./types";
import { HEAP } from "./specialConfig";

/* What the heap learned from every kind of robot. */
const ATTACK_OF: Partial<Record<RobotKind, HeapAttack>> = {
  sweeper: "sweepers",
  drone: "bolts",
  walker: "slabs",
  printer: "paper",
  courier: "paper",
  crawler: "leap",
  mouse: "mice",
  vending: "cans",
  firewall: "wall",
  projector: "bolts",
  dialup: "leap",
  auger: "leap",
  plow: "wall",
  caller: "bolts",
  kettle: "sweepers",
  radiator: "slabs",
  dayshift: "leap",
  lunch: "paper",
  copy: "paper",
  onhold: "slabs",
  root: "wall",
};
const ATTACKS_WITHOUT_KILLS: HeapAttack[] = ["paper"];
const MOST_ATTACKS = 3;

export function countBroken(game: Game): number {
  return Object.values(game.broken).reduce((total, amount) => total + amount, 0);
}

/* From what the player broke most to what they broke least. */
export function favouriteAttacks(broken: Game["broken"]): HeapAttack[] {
  const totals = new Map<HeapAttack, number>();
  for (const [kind, amount] of Object.entries(broken) as [RobotKind, number][]) {
    const attack = ATTACK_OF[kind];
    /* A whole pack of mice counts as one robot. */
    const weight = kind === "mouse" ? amount / MICE_PER_PACK : amount;
    if (attack) totals.set(attack, (totals.get(attack) ?? 0) + weight);
  }
  const sorted = [...totals].sort(([, first], [, second]) => second - first);
  const attacks = sorted.slice(0, MOST_ATTACKS).map(([attack]) => attack);
  return attacks.length > 0 ? attacks : ATTACKS_WITHOUT_KILLS;
}

export function createHeap(game: Game, place: Point) {
  const total = countBroken(game);
  const isTiny = total < HEAP.tinyBelow;
  const size = Math.min(1, total / HEAP.biggestFrom);
  const robot = createRobot(game, "heap", place, "hunting");
  robot.maxHealth = Math.round(isTiny ? HEAP.tinyHealth : HEAP.health + HEAP.extraHealth * size);
  robot.health = robot.maxHealth;
  game.robots.push(robot);
  game.heap = {
    phase: isTiny ? "crawling" : "assembling",
    time: 0,
    size,
    isTiny,
    total,
    attacks: favouriteAttacks(game.broken),
    current: null,
    volleysLeft: 0,
    eaten: 0,
  };
  /* Nobody has to fight three vacuums in a pile. */
  if (isTiny) game.liftPowered = true;
  else scatterParts(game, place);
}

/* The parts crawl to the middle at the start. */
function scatterParts(game: Game, centre: Point) {
  const kinds = Object.keys(game.broken) as RobotKind[];
  for (let part = 0; part < HEAP.parts; part++) {
    const angle = (part / HEAP.parts) * TURN;
    const distance = 4 + game.random() * 5;
    const x = centre.x + Math.cos(angle) * distance;
    const y = centre.y + Math.sin(angle) * distance * 0.6;
    const kind = kinds[part % kinds.length];
    if (!isSolid(game.level, x, y)) game.wrecks.push({ x, y, kind });
  }
}

export function findHeap({ robots }: Game): Robot | null {
  return robots.find((robot) => robot.kind === "heap" && robot.health > 0) ?? null;
}

/* How big it looks, as a share of the biggest one. It grows while it puts itself together. */
export function heapScale({ phase, time, size, isTiny }: Heap): number {
  if (isTiny) return HEAP.tinyScale;
  const scale = 0.5 + 0.5 * size;
  if (phase !== "assembling") return scale;
  return scale * (0.25 + 0.75 * Math.min(1, time / HEAP.assembleTime));
}

/* ---------- every step ---------- */

export function updateHeap(game: Game, seconds: number) {
  const { heap } = game;
  if (!heap) return;
  if (heap.phase === "gone") {
    heap.time += seconds;
    return;
  }
  const robot = findHeap(game);
  if (!robot) {
    fallApart(game, heap);
    return;
  }
  heap.time += seconds;
  dragWrecks(game, heap, robot, seconds);
  switch (heap.phase) {
    case "assembling":
      if (heap.time > HEAP.assembleTime) finishAssembling(game, heap);
      return;
    case "crawling":
      return crawl(game, heap, robot, seconds);
    case "winding":
      robot.windup = Math.max(0.01, HEAP.windupTime - heap.time);
      if (heap.time > HEAP.windupTime) startAttack(game, heap, robot);
      return;
    case "attacking":
      return continueAttack(game, heap, robot);
    case "collapsed":
      if (heap.time > HEAP.collapsedTime) startPhase(heap, "crawling");
      return;
  }
}

/* updateRobot() in robots.ts calls this, for being pushed and falling. */
export function updateHeapBody(game: Game, robot: Robot, seconds: number) {
  applyPush(game, robot, seconds);
  updateRobotHeight(game, robot, seconds);
  robot.facing = angleTo(robot, game.player);
  robot.cooldown -= seconds;
}

function startPhase(heap: Heap, phase: Heap["phase"]) {
  heap.phase = phase;
  heap.time = 0;
}

function finishAssembling(game: Game, heap: Heap) {
  startPhase(heap, "crawling");
  game.events.push({ type: "heapWakes" });
}

function crawl(game: Game, heap: Heap, robot: Robot, seconds: number) {
  const { player } = game;
  robot.windup = 0;
  const distance = distanceBetween(robot, player);
  const reach = 0.5 + heapScale(heap);
  if (distance > reach * 0.8) {
    const angle = angleTo(robot, player);
    const isBlocked = moveRobot(game, robot, angle, ROBOTS.heap.speed * seconds);
    robot.stuckTime = isBlocked ? robot.stuckTime + seconds : 0;
    if (robot.stuckTime > HEAP.patience && !heap.isTiny) smashShelf(game, robot, angle);
  }
  if (heap.isTiny) return;
  const isSameHeight = Math.abs(robot.z - player.z) < 1;
  if (distance < reach && isSameHeight && robot.cooldown <= 0) {
    damagePlayer(game, scaleDamage(game, HEAP.crushDamage), robot, "everything you broke");
    pushPlayer(game, angleTo(robot, player), 12);
    robot.cooldown = 1.3;
  }
  if (heap.time < HEAP.crawlTime) return;
  heap.current = pickAttack(game, heap);
  startPhase(heap, "winding");
  game.events.push({ type: "heapWindsUp", x: robot.x, y: robot.y });
}

/* It doesn't walk around things. The walls of the room and of the vault are too strong for it. */
function smashShelf(game: Game, robot: Robot, angle: number) {
  const { level } = game;
  robot.stuckTime = 0;
  for (const turn of [0, 0.6, -0.6]) {
    const x = Math.floor(robot.x + Math.cos(angle + turn) * HEAP.armLength);
    const y = Math.floor(robot.y + Math.sin(angle + turn) * HEAP.armLength);
    if (!isShelf(level, x, y)) continue;
    setTile(level, x, y, ".");
    game.stepsUpdatedAt = -Infinity;
    game.events.push({ type: "wallBursts", x: x + 0.5, y: y + 0.5, z: 1 });
  }
}

/* Everybody in the room is on this side of the vault. */
const ROOM_STARTS_AT = 5;

function isShelf(level: Level, x: number, y: number): boolean {
  const isInRoom = x > 0 && x < level.width - 1 && y >= ROOM_STARTS_AT && y < level.height - 1;
  return isInRoom && level.tiles[y][x] === "#";
}

/* Never the same one twice in a row, if there is another one. */
function pickAttack({ random }: Game, { attacks, current }: Heap): HeapAttack {
  const others = attacks.filter((attack) => attack !== current);
  const choices = others.length > 0 ? others : attacks;
  return choices[Math.floor(random() * choices.length)];
}

/* ---------- attacks ---------- */

const VOLLEYS: Record<HeapAttack, number> = {
  bolts: 5,
  slabs: 2,
  paper: 22,
  cans: 5,
  sweepers: 1,
  mice: 1,
  leap: 1,
  wall: 1,
};
/* Seconds between two volleys. */
const PAUSES: Record<HeapAttack, number> = {
  bolts: 0.34,
  slabs: 0.9,
  paper: 0.085,
  cans: 0.26,
  sweepers: 0.6,
  mice: 0.6,
  leap: 0.9,
  wall: 0.4,
};

function startAttack(game: Game, heap: Heap, robot: Robot) {
  startPhase(heap, "attacking");
  robot.windup = 0;
  heap.volleysLeft = VOLLEYS[heap.current!];
}

function continueAttack(game: Game, heap: Heap, robot: Robot) {
  const attack = heap.current!;
  if (heap.time < PAUSES[attack]) return;
  heap.time = 0;
  if (heap.volleysLeft > 0) {
    heap.volleysLeft--;
    ATTACKS[attack](game, robot, heap);
    game.events.push({ type: "robotShoots", kind: "heap", x: robot.x, y: robot.y });
    return;
  }
  startPhase(heap, "collapsed");
  game.events.push({ type: "heapCollapses", x: robot.x, y: robot.y });
}

const ATTACKS: Record<HeapAttack, (game: Game, robot: Robot, heap: Heap) => void> = {
  bolts: (game, robot) => {
    const angle = angleTo(robot, game.player);
    for (const spread of [-0.32, -0.12, 0.12, 0.32]) {
      shoot(game, robot, "bolt", angle + spread, { speed: 8, damage: 9, radius: 0.11 });
    }
  },
  /* Low, in every direction. Jump. */
  slabs: (game, robot) => {
    const count = 16;
    for (let index = 0; index < count; index++) {
      const angle = (index / count) * TURN + robot.age;
      addRobotShot(game, robot, angle, {
        kind: "slab",
        x: robot.x,
        y: robot.y,
        z: robot.z + 0.28,
        speedX: Math.cos(angle) * 5.6,
        speedY: Math.sin(angle) * 5.6,
        speedZ: 0,
        damage: scaleDamage(game, 13),
        radius: 0.16,
      });
    }
  },
  /* A stream that sweeps past the player from one side to the other. */
  paper: (game, robot, heap) => {
    const sweep = (heap.volleysLeft / VOLLEYS.paper - 0.5) * 1.5;
    const angle = angleTo(robot, game.player) + sweep;
    shoot(game, robot, "paper", angle, { speed: 9, damage: 6, radius: 0.1 });
  },
  cans: (game, robot) => throwCan(game, robot),
  sweepers: (game, robot) => throwOut(game, robot, "sweeper", 3),
  mice: (game, robot) => throwOut(game, robot, "mouse", 7),
  leap: (game, robot) => {
    robot.speedZ = HEAP.leapSpeedUp;
    const angle = angleTo(robot, game.player);
    robot.pushX = Math.cos(angle) * HEAP.leapSpeed;
    robot.pushY = Math.sin(angle) * HEAP.leapSpeed;
  },
  /* Bricks in front, until they are broken. */
  wall: (_game, robot) => {
    robot.shield = HEAP.wallShield;
  },
};

function throwCan(game: Game, robot: Robot) {
  const { player, random } = game;
  const target = { x: player.x + (random() - 0.5) * 2.5, y: player.y + (random() - 0.5) * 2.5 };
  const flightTime = 1.1;
  const speed = distanceBetween(robot, target) / flightTime;
  const angle = angleTo(robot, target);
  const rise = player.z - robotCentre(robot).z;
  addRobotShot(game, robot, angle, {
    kind: "can",
    speedX: Math.cos(angle) * speed,
    speedY: Math.sin(angle) * speed,
    speedZ: rise / flightTime + (PLAYER.gravity * flightTime) / 2,
    damage: scaleDamage(game, 14),
    radius: 0.12,
    gravity: PLAYER.gravity,
    blast: 1.25,
  });
}

/* Robots that still work, more or less. */
function throwOut(game: Game, robot: Robot, kind: RobotKind, amount: number) {
  const towardsPlayer = angleTo(robot, game.player);
  for (let count = 0; count < amount; count++) {
    if (game.robots.length > HEAP.mostRobots) return;
    const angle = towardsPlayer + (count - (amount - 1) / 2) * 0.5;
    const thrown = createRobot(game, kind, robot, "hunting");
    thrown.isBroken = true;
    thrown.maxHealth = Math.round(thrown.maxHealth * 0.6);
    thrown.health = thrown.maxHealth;
    thrown.pushX = Math.cos(angle) * 14;
    thrown.pushY = Math.sin(angle) * 14;
    thrown.speedZ = 3;
    thrown.stunTime = 0.7;
    game.robots.push(thrown);
  }
}

/* ---------- eating ---------- */

/* Wrecks crawl back to it. Every one of them makes it healthier. */
function dragWrecks(game: Game, heap: Heap, robot: Robot, seconds: number) {
  if (heap.isTiny) return;
  const isAssembling = heap.phase === "assembling";
  const speed = isAssembling ? HEAP.wreckSpeed * 1.4 : HEAP.wreckSpeed;
  game.wrecks = game.wrecks.filter((wreck) => {
    const angle = angleTo(wreck, robot);
    wreck.x += Math.cos(angle) * speed * seconds;
    wreck.y += Math.sin(angle) * speed * seconds;
    if (distanceBetween(wreck, robot) > 0.7) return true;
    if (!isAssembling) digest(heap, robot);
    game.events.push({ type: "heapEats", x: robot.x, y: robot.y, isMeal: !isAssembling });
    return false;
  });
}

/* At some point it's full, otherwise a bad fight would never end. */
function digest(heap: Heap, robot: Robot) {
  const appetite = robot.maxHealth * HEAP.mostEaten - heap.eaten;
  const healed = Math.min(HEAP.healPerWreck, appetite, robot.maxHealth - robot.health);
  if (healed <= 0) return;
  heap.eaten += healed;
  robot.health += healed;
}

/* ---------- getting hurt ---------- */

/* It can't be hurt while it puts itself together, and it's helpless when it has fallen over. */
export function heapDamageMultiplier({ heap }: Game): number {
  if (heap?.phase === "assembling") return 0;
  return heap?.phase === "collapsed" ? HEAP.collapsedMultiplier : 1;
}

const LEFT_OVER: ItemKind[] = ["heal", "heal", "heal", "plate", "toner", "staples", "pings"];

function fallApart(game: Game, heap: Heap) {
  startPhase(heap, "gone");
  const place = game.wrecks.at(-1) ?? game.player;
  for (const robot of game.robots) robot.health = 0;
  game.shots = game.shots.filter((shot) => shot.fromPlayer);
  game.events.push({ type: "heapFalls", x: place.x, y: place.y, wasTiny: heap.isTiny });
  if (heap.isTiny) return;
  game.liftPowered = true;
  const kinds = Object.keys(game.broken) as RobotKind[];
  for (let part = 0; part < HEAP.parts; part++) {
    const angle = normalizeAngle(part * 2.4);
    const distance = 0.5 + part * 0.16;
    const x = place.x + Math.cos(angle) * distance;
    const y = place.y + Math.sin(angle) * distance;
    const kind = kinds[part % kinds.length];
    if (!isSolid(game.level, x, y)) game.wrecks.push({ x, y, kind, isStill: true });
  }
  LEFT_OVER.forEach((kind, index) => {
    const angle = (index / LEFT_OVER.length) * TURN;
    dropItem(game, kind, { x: place.x + Math.cos(angle), y: place.y + Math.sin(angle) });
  });
}

/* The label on the box. */
export function heapName(game: Game): string {
  return `${ROBOTS.heap.name} (${game.heap?.total ?? 0})`;
}

