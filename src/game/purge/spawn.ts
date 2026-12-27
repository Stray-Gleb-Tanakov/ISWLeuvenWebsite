/* Creating robots and items. */

import {
  AWARENESS,
  FIREWALL_SHIELD,
  FLOOR_COUNT,
  OVERCLOCKED,
  ROBOTS,
  TURN,
  healthMultiplier,
} from "./config";
import { isInHouse } from "./indoors";
import { BOSS_HEALTH, NEEDED_ROBOTS } from "./dayOff";
import { floorAt, isVoid } from "./level";
import { isHole } from "./storeys";
import type { Awareness, Game, ItemKind, Point, Robot, RobotKind } from "./types";
import { HOUSE_SCALE } from "./specialConfig";

/* These don't get tougher on deeper floors. */
const FIXED_HEALTH: RobotKind[] = ["night", "ice", "nexus", "off", "roof", "heap"];
/* These always start switched off, looking like ordinary furniture. */
const ALWAYS_ASLEEP: RobotKind[] = ["printer", "walker", "vending", "radiator"];
/* These never come in a tougher version. */
const NEVER_OVERCLOCKED: RobotKind[] = [
  "dayshift",
  "lunch",
  "copy",
  "ice",
  "night",
  "nexus",
  "mouse",
  "courier",
  "dialup",
  "echo",
  "off",
  "roof",
  "heap",
  "plow",
  "radiator",
];

function startingAwareness(game: Game, kind: RobotKind): Awareness {
  if (ALWAYS_ASLEEP.includes(kind)) return "asleep";
  return game.random() < AWARENESS.asleepChance ? "asleep" : "patrol";
}

/* In tiles. Further than anybody can see. */
const FAR_AWAY = 99;

export function createRobot(
  game: Game,
  kind: RobotKind,
  position: Point,
  awareness = startingAwareness(game, kind),
): Robot {
  const canBeOverclocked = !NEVER_OVERCLOCKED.includes(kind) && !isArena(game);
  const isOverclocked =
    canBeOverclocked && game.random() < game.floor * OVERCLOCKED.chancePerFloor;
  let toughness = FIXED_HEALTH.includes(kind) ? 1 : healthMultiplier(game.floor);
  if (isOverclocked) toughness *= OVERCLOCKED.health;
  const isEasier = NEEDED_ROBOTS.includes(kind) || kind === "lunch" || kind === "ice";
  if (game.dayOff && isEasier) toughness *= BOSS_HEALTH;
  const health = Math.round(ROBOTS[kind].health * toughness);
  const size = isInHouse(game) ? HOUSE_SCALE : 1;
  return {
    id: game.nextId++,
    kind,
    size,
    x: position.x,
    y: position.y,
    z: floorAt(game.level, position.x, position.y) + ROBOTS[kind].floats * size,
    speedZ: 0,
    health,
    maxHealth: health,
    pushX: 0,
    pushY: 0,
    facing: game.random() * TURN - Math.PI,
    awareness,
    suspicion: 0,
    lostFor: 0,
    patrolGoal: null,
    restTime: game.random() * 3,
    cooldown: 0.6 + game.random(),
    windup: 0,
    shotsLeft: 0,
    stunTime: 0,
    hurtTime: 0,
    strafeSide: game.random() < 0.5 ? 1 : -1,
    isOverclocked,
    dodgesAt: 0,
    isBroken: false,
    risesUntil: 0,
    aimSlope: 0,
    shield: kind === "firewall" ? FIREWALL_SHIELD : 0,
    stuckTime: 0,
    age: game.random() * 10,
    walked: 0,
    look: game.nextId,
    screamTime: 0,
    timesDown: 0,
    knowsLocker: false,
    searchTime: 0,
    isLookingInside: false,
    isAtWindow: false,
    belly: null,
    mealTime: 0,
    jamsAgainAt: 0,
    frozen: false,
    closeTo: FAR_AWAY,
    action: "prowl",
    actionTime: 0,
    chargeAngle: 0,
    phase: 0,
  };
}

/* Things that are dropped over the void are gone. */
export function dropItem(game: Game, kind: ItemKind, position: Point) {
  const { level } = game;
  const { x, y } = position;
  if (isVoid(level, x, y)) return;
  /* Through a hole it lands on the storey below. */
  const fallsBy = level.storeys && isHole(level, x, y) ? level.storeys.pitch : 0;
  game.items.push({ id: game.nextId++, kind, x, y: y - fallsBy });
}

/* What a destroyed robot leaves behind. */
export function dropLoot(game: Game, robot: Robot) {
  const beside = (offsetX: number, offsetY: number) => ({
    x: robot.x + offsetX,
    y: robot.y + offsetY,
  });

  if (robot.kind === "courier") {
    dropItem(game, "heal", robot);
    dropItem(game, "staples", beside(0.2, 0));
    dropItem(game, "toner", beside(0, 0.2));
    dropItem(game, "plate", beside(-0.2, 0));
    return;
  }
  if (["mouse", "roof", "heap", "copy"].includes(robot.kind)) return;
  if (robot.kind === "dialup") {
    dropItem(game, "heal", robot);
    dropItem(game, "heal", beside(0.25, 0));
    dropItem(game, "battery", beside(-0.25, 0));
    dropItem(game, "pings", beside(0, 0.25));
    return;
  }
  if (robot.kind === "vending") {
    /* Some of its cans are still good. */
    dropItem(game, "heal", beside(0.3, 0.2));
    dropItem(game, "heal", beside(-0.2, 0.3));
    return;
  }
  if (robot.isOverclocked) dropItem(game, "battery", beside(0.15, -0.15));
  if (robot.kind === "plow") {
    dropItem(game, "plate", robot);
    dropItem(game, "heal", beside(0.3, 0));
    dropItem(game, "toner", beside(0, 0.3));
    return;
  }
  if (["walker", "firewall", "radiator"].includes(robot.kind)) {
    dropItem(game, "toner", robot);
    if (game.random() < 0.5) dropItem(game, "heal", beside(0.2, 0));
    return;
  }

  const roll = game.random();
  const healChance = game.player.health < 40 ? 0.28 : 0.1;
  if (roll < 0.3) dropItem(game, "staples", robot);
  else if (roll < 0.38 && game.player.weapons.includes("ping")) dropItem(game, "pings", robot);
  else if (roll < 0.46) dropItem(game, "battery", robot);
  else if (roll > 1 - healChance) dropItem(game, "heal", robot);
}

export const isArena = (game: Game) => game.floor >= FLOOR_COUNT;
