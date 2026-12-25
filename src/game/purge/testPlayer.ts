/* Plays the game by itself, for the tests. It collects fuses, opens lockers on the way, fights
   what has noticed it and stabs what hasn't. About as good as someone playing for the first time. */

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
import { surfaceAt } from "./level";
import { eyesOf, lockerInReach } from "./player";
import { robotCentre } from "./robotBody";
import { isArena } from "./spawn";
import type { Game, Input, Item, Point, Robot, WeaponId } from "./types";

const SIGHT_RANGE = 12;
const AMBUSH_RANGE = 5;
const REACTION_TIME = 0.25;
const TURN_SPEED = 7;
const LOOK_SPEED = 4;
const ROUTE_LIFETIME = 1;

interface Goal extends Point {
  id: string;
}

/* Where to walk and look, as angles on the map. */
interface Plan {
  walkAngle: number | null;
  lookAngle: number | null;
  /* What to aim at, up or down. */
  target?: Robot;
}

export class TestPlayer {
  goalId = "";
  private routeTo = "";
  private routeSteps = new Int16Array(0);
  private routeMadeAt = 0;
  private enemySeenAt: number | null = null;

  play(game: Game, seconds: number): Input {
    const input: Input = { ...NO_INPUT };
    if (game.status === "choosingUpgrade") {
      chooseUpgrade(game, game.upgradeChoices[0]);
      return input;
    }

    const plan = this.makePlan(game, input);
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
    const pitch = plan.target ? slopeTo(eyesOf(player), robotCentre(plan.target)) : 0;
    const maxLook = LOOK_SPEED * seconds;
    input.look = Math.max(-maxLook, Math.min(maxLook, pitch - player.pitch));
    if (plan.walkAngle !== null) {
      const relativeAngle = plan.walkAngle - player.angle;
      input.forward = Math.cos(relativeAngle);
      input.sideways = Math.sin(relativeAngle);
    }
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
    const isAtLocker = goal.id.startsWith("locker") && distanceBetween(goal, player) < 1.3;
    if (!isAtLocker) return { walkAngle, lookAngle: walkAngle };
    if (lockerInReach(game)) input.use = !game.heldButtons.use;
    return { walkAngle, lookAngle: angleTo(player, goal) };
  }

  /* Supplies first, then lockers, then fuses, then the lift. Sticks with its last choice. */
  private pickGoal(game: Game): Goal | null {
    const supplies = game.items.filter((item) => isWorthFetching(game, item)).map(itemGoal);
    const lockers = game.lockers
      .filter((locker) => !locker.open && stepsTo(game, locker) < 16)
      .map((locker) => ({ x: locker.x, y: locker.y, id: `locker ${locker.x},${locker.y}` }));
    const fuses = game.items
      .filter((item) => item.kind === "fuse" && stepsTo(game, item) < Infinity)
      .map(itemGoal);

    const current = [...supplies, ...lockers, ...fuses].find((goal) => goal.id === this.goalId);
    if (current) return current;

    for (const goals of [supplies, lockers, fuses]) {
      if (goals.length === 0) continue;
      return goals.sort((first, second) => stepsTo(game, first) - stepsTo(game, second))[0];
    }
    if (!game.liftPowered) return null;
    return { x: game.exit.x + 0.5, y: game.exit.y + 0.5, id: "lift" };
  }

  private walkTo(game: Game, target: Point): number | null {
    const { player } = game;
    const routeTo = `${game.floor}:${Math.floor(target.x)},${Math.floor(target.y)}`;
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

function visibleRobots(game: Game): Robot[] {
  const { player, level } = game;
  return game.robots
    .filter((robot) => robot.health > 0 && robot.kind !== "night")
    .filter((robot) => distanceBetween(player, robot) < SIGHT_RANGE)
    .filter((robot) => hasLineOfSight(level, eyesOf(player), robotCentre(robot)))
    .sort((first, second) => distanceBetween(player, first) - distanceBetween(player, second));
}

function pickWeapon(game: Game, distance: number): WeaponId {
  const { ammo } = game.player;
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
  if (surface !== "ground" && surface !== "step") return Infinity;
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
