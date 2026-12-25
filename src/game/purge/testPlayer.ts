/* Plays the game by itself, for the tests. It collects fuses, opens lockers on the way, fights
   what has noticed it and stabs what hasn't. About as good as someone playing for the first time. */

import { FAN } from "./config";
import { runCommand, terminalInReach } from "./commands";
import { chooseUpgrade, NO_INPUT } from "./game";
import {
  angleDifference,
  angleTo,
  countStepsTo,
  distanceBetween,
  followSteps,
  hasLineOfSight,
  normalizeAngle,
  slopeTo,
  stepsAt,
} from "./geometry";
import { isBlowing } from "./hazards";
import { isVoid, isWalkingSurface, surfaceAt, type SideFan } from "./level";
import { findFlat, flatsOfStairwell } from "./flats";
import { canKnock } from "./knocking";
import { closedDoors } from "./metalDoors";
import { canGoHome, HOME } from "./morning";
import { canGoOutside, canTakeKey, stairwellInReach } from "./panelki";
import { eyesOf, lockerInReach } from "./player";
import { robotCentre } from "./robotBody";
import { findGenerator, isAtGenerator } from "./snowPlaces";
import { isArena } from "./spawn";
import { doorFront, FRONT_DOOR_INSIDE } from "./stairwell";
import { distanceToRoad } from "./streets";
import { canPullSword } from "./vault";
import type { Flat, Game, Input, Item, Panelki, Point, Robot, RobotKind, WeaponId } from "./types";

const SIGHT_RANGE = 12;
const AMBUSH_RANGE = 5;
const REACTION_TIME = 0.25;
const TURN_SPEED = 7;
const LOOK_SPEED = 4;
/* It runs past these. */
const IGNORED: RobotKind[] = ["night", "dialup"];
const ROUTE_LIFETIME = 1;

interface Goal extends Point {
  id: string;
}

/* Where to walk and look, as angles on the map. */
interface Plan {
  walkAngle: number | null;
  lookAngle: number | null;
  /* How far to look up or down. */
  pitch?: number;
  /* What to aim at, up or down. */
  target?: Robot;
}

export class TestPlayer {
  goalId = "";
  private routeTo = "";
  private routeSteps = new Int16Array(0);
  private routeMadeAt = 0;
  private enemySeenAt: number | null = null;
  /* Supplies on a ridge that it can only come down from. */
  private readonly outOfReach = new Set<string>();

  play(game: Game, seconds: number): Input {
    const input: Input = { ...NO_INPUT };
    if (game.status === "choosingUpgrade") {
      chooseUpgrade(game, game.upgradeChoices[0]);
      return input;
    }

    if (game.openTerminal) {
      for (const door of closedDoors(game.level)) runCommand(game, `open ${door.number}`);
      runCommand(game, "exit");
      return input;
    }

    if (canGoHome(game)) input.use = !game.heldButtons.use;
    if (canPullSword(game)) input.use = !game.heldButtons.use;
    const { player, level } = game;
    /* Against OFF the flashlight only gets in the way. */
    if (game.special === "duel" && player.torchOn) input.torch = !game.heldButtons.torch;
    const isOverVoid = !player.isOnGround && isVoid(level, player.x, player.y);
    const isFalling = isOverVoid && !game.shaft;
    const plan = isFalling ? climbOut(game, input) : this.makePlan(game, input);
    this.applyPlan(game, input, plan, seconds);
    return input;
  }

  private makePlan(game: Game, input: Input): Plan {
    const { player } = game;
    const nexus = game.robots.find((robot) => robot.kind === "nexus");
    if (nexus?.action === "down") return this.patNexus(game, input, nexus);

    const visible = visibleRobots(game);
    const enemy = visible.find((robot) => robot.awareness === "hunting");
    const victim = visible.find((robot) => {
      return distanceBetween(robot, player) < AMBUSH_RANGE && stepsTo(game, robot) < Infinity;
    });
    if (!enemy) this.enemySeenAt = null;

    const needsRest = isArena(game) && player.health < 50;
    if (enemy) {
      const plan = this.fight(game, input, enemy);
      const supplies = needsRest ? this.explore(game, input, nexus) : null;
      if (supplies?.walkAngle != null) plan.walkAngle = supplies.walkAngle;
      return plan;
    }
    if (victim) return this.ambush(game, input, victim);
    return this.explore(game, input, nexus);
  }

  private applyPlan(game: Game, input: Input, plan: Plan, seconds: number) {
    const { player } = game;
    if (plan.lookAngle !== null) {
      const turn = normalizeAngle(plan.lookAngle - player.angle);
      const maxTurn = TURN_SPEED * seconds;
      input.turn = Math.max(-maxTurn, Math.min(maxTurn, turn));
    }
    const targetPitch = plan.target ? slopeTo(eyesOf(player), robotCentre(plan.target)) : 0;
    const pitch = plan.pitch ?? targetPitch;
    const maxLook = LOOK_SPEED * seconds;
    input.look = Math.max(-maxLook, Math.min(maxLook, pitch - player.pitch));
    if (plan.walkAngle === null) return;

    const walkAngle = avoidVoid(game, leanAgainstWind(game, plan.walkAngle));
    if (surfaceAt(game.level, player.x, player.y) === "ice") input.crouch = true;
    if (!canDash(game, walkAngle)) input.dash = false;
    if (isWindAhead(game, walkAngle)) return;
    const relativeAngle = walkAngle - player.angle;
    input.forward = Math.cos(relativeAngle);
    input.sideways = Math.sin(relativeAngle);
  }

  private patNexus(game: Game, input: Input, nexus: Robot): Plan {
    const angle = this.walkTo(game, nexus);
    if (distanceBetween(nexus, game.player) < 2.2) input.use = !game.heldButtons.use;
    return { walkAngle: angle, lookAngle: angle };
  }

  private fight(game: Game, input: Input, enemy: Robot): Plan {
    const { player } = game;
    this.enemySeenAt ??= game.time;
    const distance = distanceBetween(player, enemy);
    const angle = angleTo(player, enemy);
    const weapon = pickWeapon(game, distance);
    const isMelee = weapon === "cutter";
    input.weapon = weapon;

    const hasReacted = game.time - this.enemySeenAt > REACTION_TIME;
    const isAiming = angleDifference(angle, player.angle) < (isMelee ? 0.4 : 0.12);
    const isInRange = !isMelee || distance < 2.1;
    input.attack = hasReacted && isAiming && isInRange;

    if (player.health < 35 && player.sudoReady) input.sudo = true;
    if (isArena(game) && player.sitCooldown <= 0 && player.health < 60) input.sit = true;

    const isCharging = enemy.action === "charge";
    const isAboutToExplode = enemy.kind === "sweeper" && enemy.windup > 0;
    if ((isCharging || isAboutToExplode) && distance < 4) {
      input.dash = !game.heldButtons.dash;
      return { walkAngle: angle + Math.PI / 2, lookAngle: angle, target: enemy };
    }
    /* A dash into a Firewall goes through its wall. */
    const isBlocked = enemy.shield > 0 && distance < 2.4;
    if (isBlocked) {
      input.weapon = "cutter";
      input.dash = !game.heldButtons.dash;
      return { walkAngle: angle, lookAngle: angle, target: enemy };
    }
    const walkAngle = combatAngle(game, enemy, angle, isMelee);
    return { walkAngle, lookAngle: angle, target: enemy };
  }

  private ambush(game: Game, input: Input, victim: Robot): Plan {
    const { player } = game;
    const angle = angleTo(player, victim);
    const isAiming = angleDifference(angle, player.angle) < 0.5;
    input.weapon = "cutter";
    input.crouch = true;
    input.attack = isAiming && distanceBetween(player, victim) < 1.7;
    return { walkAngle: this.walkTo(game, victim), lookAngle: angle, target: victim };
  }

  private explore(game: Game, input: Input, nexus: Robot | undefined): Plan {
    const { player } = game;
    const goal = this.pickGoal(game);
    if (!goal) {
      const angle = nexus ? this.walkTo(game, nexus) : null;
      return { walkAngle: angle, lookAngle: angle };
    }

    this.goalId = goal.id;
    const walkAngle = this.walkTo(game, goal);
    if (walkAngle === null && goal.id.startsWith("item")) this.outOfReach.add(goal.id);
    const isFurniture = /^(locker|terminal|generator|house|flat|front|key)/.test(goal.id);
    const isThere = isFurniture && distanceBetween(goal, player) < 1.3;
    if (!isThere) return { walkAngle, lookAngle: walkAngle };
    const canUseIt =
      lockerInReach(game) || terminalInReach(game) || isAtGenerator(game) || canUseInPanelki(game, goal.id);
    if (canUseIt) input.use = !game.heldButtons.use;
    return { walkAngle, lookAngle: angleTo(player, goal) };
  }

  /* Supplies first, then lockers, then fuses, then a terminal if a fuse is behind a metal door, then
     the lift. Sticks with its last choice. */
  private pickGoal(game: Game): Goal | null {
    if (game.morning) return { ...HOME, id: "home" };
    const { vault } = game;
    if (vault?.state === "open" && vault.hasSword) return { ...vault.sword, id: "sword" };

    const supplies = game.items
      .filter((item) => isWorthFetching(game, item) && !isAcrossTheRoad(game, item))
      .map(itemGoal)
      .filter(({ id }) => !this.outOfReach.has(id));
    const lockers = game.lockers
      .filter((locker) => !locker.open && stepsTo(game, locker) < 16)
      .map((locker) => ({ x: locker.x, y: locker.y, id: `locker ${locker.x},${locker.y}` }));
    const fuses = game.items
      .filter((item) => item.kind === "fuse" && stepsTo(game, item) < Infinity)
      .map(itemGoal);

    const terminals = closedDoors(game.level).length > 0 ? game.terminals : [];
    const switches = terminals
      .filter((terminal) => stepsTo(game, terminal) < Infinity)
      .map(({ x, y }) => ({ x, y, id: `terminal ${x},${y}` }));

    const isFreezing = (game.snow?.cold ?? 0) > (this.goalId.startsWith("heater") ? 5 : 70);
    const heaters = game.props
      .filter((prop) => isFreezing && ["heater", "radiator"].includes(prop.kind))
      .filter((prop) => stepsTo(game, prop) < Infinity)
      .map(({ x, y }) => ({ x, y, id: `heater ${x},${y}` }));
    if (heaters.length > 0) {
      return heaters.sort((first, second) => stepsTo(game, first) - stepsTo(game, second))[0];
    }

    if (game.panelki && !game.liftPowered) return pickDoor(game, game.panelki);

    const generator = game.snow?.poweredAt === null ? findGenerator(game) : null;
    const engines = generator ? [{ x: generator.x, y: generator.y, id: "generator" }] : [];

    const goalLists = [supplies, lockers, fuses, game.liftPowered ? [] : switches, engines];
    const current = goalLists.flat().find((goal) => goal.id === this.goalId);
    if (current && !current.id.startsWith("terminal")) return current;

    for (const goals of goalLists) {
      if (goals.length === 0) continue;
      return goals.sort((first, second) => stepsTo(game, first) - stepsTo(game, second))[0];
    }
    if (!game.liftPowered && game.special !== "quiet") return null;
    return { x: game.exit.x + 0.5, y: game.exit.y + 0.5, id: "lift" };
  }

  private walkTo(game: Game, target: Point): number | null {
    const { player } = game;
    /* With its toes over the edge: one step back first. */
    const isOnEdge = isVoid(game.level, player.x, player.y);
    if (isOnEdge) return angleTo(player, game.lastSafePlace);

    const routeTo = `${game.floor}:${game.panelki?.stairwell}:${Math.floor(target.x)},${Math.floor(target.y)}`;
    const isOld = game.time - this.routeMadeAt > ROUTE_LIFETIME;
    if (routeTo !== this.routeTo || isOld) {
      this.routeSteps = countStepsTo(game.level, target);
      this.routeTo = routeTo;
      this.routeMadeAt = game.time;
    }
    const isOnSameTile = stepsAt(game.level, this.routeSteps, player) === 0;
    if (isOnSameTile) return angleTo(player, target);
    return followSteps(game.level, this.routeSteps, player, "closer");
  }
}

/* It was told to never cross the road. */
function isAcrossTheRoad({ panelki }: Game, item: Item): boolean {
  return panelki !== null && panelki.stairwell === null && distanceToRoad(item) < 6;
}

/* ---------- finding the key ---------- */

/* Knocks wherever there is light, from the bottom to the top, one house after the other. */
function pickDoor(game: Game, panelki: Panelki): Goal {
  const { player } = game;
  if (panelki.stairwell === null) {
    const stairwells = panelki.houses
      .flatMap(({ entrances }) => entrances)
      .map((entrance, stairwell) => ({ ...entrance, stairwell, id: `house ${stairwell}` }))
      .filter(({ stairwell }) => doorsToTry(panelki, stairwell).length > 0);
    const byDistance = (first: Point, second: Point) =>
      distanceBetween(player, first) - distanceBetween(player, second);
    return stairwells.sort(byDistance)[0];
  }
  const key = game.props.find((prop) => prop.kind === "key");
  if (key && stepsTo(game, key) < Infinity) return { x: key.x, y: key.y, id: "key" };
  const [flat] = panelki.hasKey ? [] : doorsToTry(panelki, panelki.stairwell);
  if (!flat) return { ...FRONT_DOOR_INSIDE, id: "front door" };
  return { ...doorFront(flat), id: `flat ${flat.storey} ${flat.side}` };
}

/* As soon as it knows a part of the address, it only goes there. */
function doorsToTry(panelki: Panelki, stairwell: number): Flat[] {
  const caretaker = findFlat(panelki, "caretaker");
  return flatsOfStairwell(panelki, stairwell).filter((flat) => {
    const isWrongHouse = panelki.clues > 0 && flat.house !== caretaker.house;
    const isWrongEntrance = panelki.clues > 1 && flat.entrance !== caretaker.entrance;
    if (isWrongHouse || isWrongEntrance) return false;
    const hasMoreToSay = flat.nextStep < flat.script.length;
    return flat.isLit && flat.kind !== "home" && flat.door === "shut" && hasMoreToSay;
  });
}

function canUseInPanelki(game: Game, goalId: string): boolean {
  if (goalId.startsWith("house")) return stairwellInReach(game) !== null;
  if (goalId.startsWith("flat")) return canKnock(game);
  if (goalId.startsWith("front")) return canGoOutside(game);
  return canTakeKey(game);
}

/* ---------- staying out of the void ---------- */

function isVoidAhead({ player, level }: Game, angle: number, distance: number): boolean {
  const x = player.x + Math.cos(angle) * distance;
  const y = player.y + Math.sin(angle) * distance;
  return isVoid(level, x, y);
}

/* Turns around at the edge. */
function avoidVoid(game: Game, angle: number): number {
  const isSafe = (candidate: number) => !isVoidAhead(game, candidate, 0.8);
  const turns = [0, 0.6, -0.6, 1.3, -1.3, 2.2, -2.2, Math.PI];
  const turn = turns.find((candidate) => isSafe(angle + candidate));
  return angle + (turn ?? 0);
}

function canDash(game: Game, angle: number): boolean {
  return [1, 2, 3, 4].every((distance) => !isVoidAhead(game, angle, distance));
}

/* Crossing takes about this long. */
const CROSSING_TIME = 1.6;

function ventilatorsAt(game: Game, x: number, y: number): SideFan[] {
  return game.fans.filter((fan): fan is SideFan => {
    const { left, right, back, front } = fan.area;
    return fan.kind === "side" && x >= left && x < right && y >= back && y < front;
  });
}

/* Waits in front of a ventilator until it has blown. Once it's on the way it keeps going. */
function isWindAhead(game: Game, angle: number): boolean {
  const { player, time } = game;
  if (ventilatorsAt(game, player.x, player.y).length > 0) return false;
  const aheadX = player.x + Math.cos(angle) * 0.9;
  const aheadY = player.y + Math.sin(angle) * 0.9;
  const [fan] = ventilatorsAt(game, aheadX, aheadY);
  if (!fan) return false;
  const moment = (time + fan.phase) % FAN.cycle;
  return moment < FAN.blowTime || moment > FAN.cycle - CROSSING_TIME;
}

/* Walks a bit against the wind, so it isn't blown off. */
function leanAgainstWind(game: Game, angle: number): number {
  const { player } = game;
  const fan = ventilatorsAt(game, player.x, player.y).find((candidate) => {
    return isBlowing(game, candidate);
  });
  if (!fan) return angle;
  const x = Math.cos(angle) - Math.cos(fan.angle) * 0.9;
  const y = Math.sin(angle) - Math.sin(fan.angle) * 0.9;
  return Math.atan2(y, x);
}

/* Hooks the edge it fell from. When it is still above that edge, steering back is enough. */
function climbOut(game: Game, input: Input): Plan {
  const { player, lastSafePlace } = game;
  const eyes = eyesOf(player);
  const angle = angleTo(player, lastSafePlace);
  if (player.z > lastSafePlace.z) return { walkAngle: angle, lookAngle: angle };

  const pitch = slopeTo(eyes, { ...lastSafePlace, z: lastSafePlace.z - 0.15 });
  const isTurned = angleDifference(angle, player.angle) < 0.1;
  const isAiming = isTurned && Math.abs(pitch - player.pitch) < 0.1;
  input.hook = player.hook !== null || (isAiming && player.hookCooldown <= 0);
  return { walkAngle: null, lookAngle: angle, pitch };
}

function visibleRobots(game: Game): Robot[] {
  const { player, level } = game;
  return game.robots
    .filter((robot) => robot.health > 0 && !IGNORED.includes(robot.kind))
    .filter((robot) => distanceBetween(player, robot) < SIGHT_RANGE)
    .filter((robot) => hasLineOfSight(level, eyesOf(player), robotCentre(robot)))
    .sort((first, second) => distanceBetween(player, first) - distanceBetween(player, second));
}

function pickWeapon(game: Game, distance: number): WeaponId {
  const { ammo, weapons } = game.player;
  if (weapons.includes("iswlibur")) return "iswlibur";
  if (ammo.toner > 0 && distance < 5) return "shredder";
  if (ammo.pings > 0 && distance > 3) return "ping";
  if (ammo.staples > 0 && distance > 1.7) return "stapler";
  return "cutter";
}

/* Keeps the right distance for the weapon, and changes sides now and then. */
function combatAngle(game: Game, enemy: Robot, angle: number, isMelee: boolean): number {
  const side = Math.floor(game.time / 1.4) % 2 === 0 ? -1 : 1;
  const distance = distanceBetween(game.player, enemy);
  const gunDistance = enemy.kind === "nexus" ? 6 : 4;
  const wantedDistance = isMelee ? 1.2 : gunDistance;
  const slack = isMelee ? 0.4 : 3;
  if (distance < wantedDistance) return angle + Math.PI + side * 0.9;
  if (distance > wantedDistance + slack) return angle + side * 0.4;
  return angle + (side * Math.PI) / 2;
}

function itemGoal(item: Item): Goal {
  return { x: item.x, y: item.y, id: `item ${item.id}` };
}

/* The test player never jumps, so anything on a table or a crate is out of reach. */
function stepsTo(game: Game, target: Point): number {
  const surface = surfaceAt(game.level, target.x, target.y);
  if (!isWalkingSurface(surface)) return Infinity;
  const steps = stepsAt(game.level, game.stepsToPlayer, target);
  return steps < 0 ? Infinity : steps;
}

function isWorthFetching(game: Game, item: Item): boolean {
  const { player } = game;
  const steps = stepsTo(game, item);
  switch (item.kind) {
    case "fuse":
    case "battery":
      return false;
    case "heal":
      return player.health < player.maxHealth - 20 && steps < (player.health < 50 ? 60 : 12);
    case "plate":
      return player.plate < 60 && steps < 12;
    default:
      return player.ammo[item.kind] < 12 && steps < 12;
  }
}
