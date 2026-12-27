/* Plays the game by itself, for the tests. It collects fuses, opens lockers on the way, fights
   what has noticed it and stabs what hasn't. About as good as someone playing for the first time. */

import { entranceAt, stairDoor } from "./basement";
import { AMMO, FAN, PLAYER } from "./config";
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
import { floorAt, isVoid, isWalkingSurface, surfaceAt, type SideFan } from "./level";
import { findFlat, flatsOfStairwell, houseOf, stairwellOf } from "./flats";
import { canKnock } from "./knocking";
import { closedDoors } from "./metalDoors";
import { canGoHome, HOME } from "./morning";
import { closeIntercom } from "./intercom";
import {
  canGoDownstairs,
  canGoOutside,
  canTakeKey,
  entranceUpstairs,
  frontDoorOf,
  stairwellInReach,
} from "./panelki";
import { eyesOf, lockerInReach } from "./player";
import { robotCentre } from "./robotBody";
import { findGenerator, isAtGenerator, isPlaceFound } from "./snowPlaces";
import { BASEMENT_DOOR, doorFront, FRONT_DOOR_INSIDE } from "./stairwell";
import { distanceToRoad } from "./streets";
import { canPutOnSuit, findSuitLocker, needsSuit } from "./suit";
import { fallenInReach } from "./dayShift";
import { whoHasFuses } from "./canteen";
import { fightLunch, findMouth, isAtMouth, isWorthFighting, struggle } from "./testPlayerLunch";
import { crossStoreys, placeForRider, rideToRider, stepsFromPlayer } from "./testPlayerStoreys";
import { fuseBoxInReach, leverInReach, wingGoal } from "./wings";
import { fightOff } from "./testPlayerDuel";
import { dodgeIce } from "./testPlayerIce";
import { canPullSword } from "./vault";
import { isInBasement, isInYard } from "./indoors";
import { placeSeenFrom } from "./seam";
import { hasRoomToRun, hideFromDialUp, stepAside } from "./testPlayerSneaks";
import { loadGuns, pickWeapon, useWeaponOn } from "./testPlayerHands";
import { crossDesk, isInAHurry } from "./testPlayerHelpdesk";
import { buttonInReach } from "./helpdesk";
import { IN_FRONT, NEXT_BUTTON } from "./helpdeskPlan";
import { canRingCounter } from "./pickUp";
import { isYourTurn } from "./yourTurn";
import { breakerInReach } from "./nexus";
import { elbowRoomOf } from "./makingRoom";
import { crowdedTiles, isAmongThings, wayAround, wayFrom } from "./solidThings";
import { canBePushed } from "./robots";
import type { Flat, Game, Input, Item, Panelki, Point, Point3, Robot, RobotKind, Wreck } from "./types";

const SIGHT_RANGE = 12;
const AMBUSH_RANGE = 5;
const REACTION_TIME = 0.25;
/* Goals that somebody has to press [E] at. */
const HAS_TO_BE_USED =
  /^(next|suit|wing|locker|terminal|generator|house|flat|front|key|basement|upstairs)/;
const TURN_SPEED = 7;
const LOOK_SPEED = 4;
/* It runs past these. */
const IGNORED: RobotKind[] = ["night", "ice", "dialup"];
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
  /* It's jumping over a hole on purpose. */
  isJumping?: boolean;
}

export class TestPlayer {
  goalId = "";
  private routeTo = "";
  private routeSteps = new Int16Array(0);
  private routeMadeAt = 0;
  private enemySeenAt: number | null = null;
  /* Where it last got anywhere, and the way it insists on for a moment when it doesn't. */
  private lastPlace: Point = { x: 0, y: 0 };
  private movedAt = 0;
  private insistsUntil = 0;
  private insistsOn = 0;
  private timesStuck = -1;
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

    if (game.rope.hanging) return { ...input, forward: 1 };
    if (game.grab || game.wrapped || game.stuckToIce) {
      struggle(game, input);
      return input;
    }
    /* It has nothing to say to anybody. */
    if (game.panelki?.intercom) closeIntercom(game);
    if (canGoHome(game)) input.use = !game.heldButtons.use;
    if (canPullSword(game)) input.use = !game.heldButtons.use;
    const { player, level } = game;
    const isOverVoid = !player.isOnGround && isVoid(level, player.x, player.y);
    const isFalling = isOverVoid && !game.shaft;
    const storeyStep = crossStoreys(game, input, this.routeSteps) ?? crossDesk(game, input, this.routeSteps);
    const plan = storeyStep ?? (isFalling ? steerBack(game) : this.makePlan(game, input));
    this.applyPlan(game, input, plan, seconds);
    return input;
  }

  private makePlan(game: Game, input: Input): Plan {
    const { player } = game;
    const nexus = game.robots.find((robot) => robot.kind === "nexus");
    if (nexus?.action === "down") return this.patNexus(game, input, nexus);
    if (nexus) return this.sneakToBreaker(game, input, nexus);

    const visible = visibleRobots(game).filter((robot) => isWorthFighting(game, robot));
    const enemy = visible.find((robot) => robot.awareness === "hunting");
    const victim = visible.find((robot) => {
      /* Those are under the snow, where nobody can hit them. */
      if (robot.kind === "auger" || robot.kind === "lunch") return false;
      return distanceBetween(robot, player) < AMBUSH_RANGE && stepsTo(game, robot) < Infinity;
    });
    if (!enemy) this.enemySeenAt = null;

    const aside = stepAside(game, input) ?? fightOff(game, input);
    if (aside) return aside;
    /* Whoever has their teeth in it comes first. */
    const isUrgent = enemy && distanceBetween(enemy, player) < 1.6;
    const dodge = isUrgent ? null : dodgeIce(game, input, this.routeSteps) ?? hideFromDialUp(game, input);
    if (dodge) return dodge;
    if (enemy) return this.fight(game, input, enemy);
    if (victim) return this.ambush(game, input, victim);
    loadGuns(game, input);
    return this.explore(game, input);
  }

  private applyPlan(game: Game, input: Input, plan: Plan, seconds: number) {
    const { player } = game;
    if (plan.lookAngle !== null) {
      const turn = normalizeAngle(plan.lookAngle - player.angle);
      const maxTurn = TURN_SPEED * seconds;
      input.turn = Math.max(-maxTurn, Math.min(maxTurn, turn));
    }
    const targetPitch = plan.target ? slopeTo(eyesOf(player), centreSeenBy(game, plan.target)) : 0;
    const pitch = plan.pitch ?? targetPitch;
    const maxLook = LOOK_SPEED * seconds;
    input.look = Math.max(-maxLook, Math.min(maxLook, pitch - player.pitch));
    if (plan.walkAngle === null) return;

    if (plan.isJumping) {
      input.forward = 1;
      return;
    }
    const decided = this.makeUpMind(game, plan.walkAngle);
    /* Once it insists on something, nobody talks it out of that again. */
    const isInsisting = game.time < this.insistsUntil;
    const wanted = isInsisting ? decided : wayAround(game, player, aroundRobots(game, decided));
    const walkAngle = avoidRoad(game, avoidVoid(game, leanAgainstWind(game, wanted)));
    if (surfaceAt(game.level, player.x, player.y) === "ice") input.crouch = true;
    if (isInAHurry(game) || hasRoomToRun(game)) input.run = true;
    hideLight(game, input);
    /* It can't see anybody. */
    const isListening = ({ kind, x, y }: Robot) => kind === "dialup" && distanceBetween(player, { x, y }) < 7;
    if (!input.run && game.robots.some(isListening)) input.crouch = true;
    if (isWindAhead(game, walkAngle)) return;
    const relativeAngle = walkAngle - player.angle;
    input.forward = Math.cos(relativeAngle);
    input.sideways = Math.sin(relativeAngle);
  }

  /* Exactly between two routes that are just as long, it would turn back and forth forever. */
  private makeUpMind({ player, time }: Game, angle: number): number {
    if (time < this.insistsUntil) return this.insistsOn;
    if (distanceBetween(player, this.lastPlace) > 0.6) {
      this.lastPlace = { x: player.x, y: player.y };
      this.movedAt = time;
    }
    if (time - this.movedAt < 2.5) return angle;
    this.movedAt = time;
    this.insistsUntil = time + 0.8;
    this.timesStuck++;
    /* First straight on, then around whatever it is, from both sides. */
    this.insistsOn = angle + [0, 1.2, -1.2, 1.9, -1.9][this.timesStuck % 5];
    return this.insistsOn;
  }

  /* Never faster than it can be quiet, and out of the way as soon as he growls. */
  private sneakToBreaker(game: Game, input: Input, nexus: Robot): Plan {
    const { player } = game;
    const breakers = game.props.filter(({ kind, openedAt }) => kind === "breaker" && openedAt === undefined);
    const inFront = breakers.map(({ x, y, angle = 0 }) => ({
      x: x + Math.cos(angle) * 0.6,
      y: y + Math.sin(angle) * 0.6,
    }));
    const goal = inFront.sort((first, second) => stepsTo(game, first) - stepsTo(game, second))[0];
    const isComing = nexus.action === "crouch" || nexus.action === "charge";
    const distance = distanceBetween(player, nexus);
    if (isComing && distance < 9) {
      input.run = true;
      if (player.sitCooldown <= 0 && nexus.action === "crouch") input.sit = !game.heldButtons.sit;
      const aside = angleTo(nexus, player) + Math.PI / 2;
      return { walkAngle: aside, lookAngle: aside };
    }
    input.crouch = true;
    if (!goal) return { walkAngle: null, lookAngle: null };
    if (breakerInReach(game)) input.use = !game.heldButtons.use;
    const isThere = distanceBetween(goal, player) < 0.5;
    const wall = breakers.find(({ x, y }) => distanceBetween({ x, y }, goal) < 0.7)!;
    return {
      walkAngle: isThere ? null : this.walkTo(game, goal),
      lookAngle: isThere ? angleTo(player, wall) : angleTo(player, goal),
    };
  }

  private patNexus(game: Game, input: Input, nexus: Robot): Plan {
    /* There is no route when he's lying on a desk, but he can be patted there too. */
    const angle = this.walkTo(game, nexus) ?? angleTo(game.player, nexus);
    if (distanceBetween(nexus, game.player) < 2.2) input.use = !game.heldButtons.use;
    return { walkAngle: angle, lookAngle: angle };
  }

  private fight(game: Game, input: Input, enemy: Robot): Plan {
    const { player } = game;
    this.enemySeenAt ??= game.time;
    const place = placeSeenFrom(game.level, player, enemy);
    const distance = distanceBetween(player, place);
    const angle = angleTo(player, place);
    if (enemy.kind === "lunch") {
      if (player.health < 40 && player.sudoReady) input.sudo = true;
      return { walkAngle: fightLunch(game, input, enemy), lookAngle: angle, target: enemy };
    }
    const weapon = enemy.kind === "copy" ? "cutter" : pickWeapon(game, distance);
    const isMelee = weapon === "cutter";
    const hasReacted = game.time - this.enemySeenAt > REACTION_TIME;
    const isAiming = angleDifference(angle, player.angle) < (isMelee ? 0.4 : 0.09);
    useWeaponOn(game, input, weapon, distance, hasReacted && isAiming);

    if (player.health < 35 && player.sudoReady) input.sudo = true;

    const isCharging = enemy.action === "charge";
    const isAboutToExplode = enemy.kind === "sweeper" && enemy.windup > 0;
    if ((isCharging || isAboutToExplode) && distance < 4) {
      return { walkAngle: angle + Math.PI / 2, lookAngle: angle, target: enemy };
    }
    /* Nobody hits anything while they walk around. */
    const isAtItsFeet = (enemy.kind === "crawler" || enemy.kind === "mouse") && distance < 1.2;
    const isStandingStill = isAtItsFeet || (!isMelee && distance > 1.4);
    const walkAngle = isStandingStill ? null : combatAngle(game, enemy, angle, isMelee);
    return { walkAngle, lookAngle: angle, target: enemy };
  }

  private ambush(game: Game, input: Input, victim: Robot): Plan {
    const { player } = game;
    const angle = angleTo(player, placeSeenFrom(game.level, player, victim));
    const isAiming = angleDifference(angle, player.angle) < 0.5;
    input.crouch = true;
    useWeaponOn(game, input, "cutter", distanceBetween(player, victim), isAiming);
    return { walkAngle: this.walkTo(game, victim), lookAngle: angle, target: victim };
  }

  private explore(game: Game, input: Input): Plan {
    const { player } = game;
    const overTheRoad = nextStepOverTheRoad(game);
    if (overTheRoad) {
      const angle = angleTo(player, overTheRoad);
      return { walkAngle: angle, lookAngle: angle };
    }
    const mouth = findMouth(game, (point) => stepsTo(game, point));
    if (mouth) {
      const isThere = isAtMouth(game);
      input.use = isThere;
      const walkAngle = isThere ? null : this.walkTo(game, mouth);
      return { walkAngle, lookAngle: angleTo(player, mouth) };
    }
    const body = this.findBody(game);
    if (body) {
      const isThere = fallenInReach(game) !== null;
      input.use = isThere;
      const walkAngle = isThere ? null : this.walkTo(game, body);
      return { walkAngle, lookAngle: angleTo(player, body) };
    }
    const goal = this.pickGoal(game);
    if (!goal) return { walkAngle: null, lookAngle: null };

    this.goalId = goal.id;
    const isAtShaft = goal.id === "rider" && distanceBetween(goal, player) < 0.7;
    if (isAtShaft) return rideToRider(game);
    const walkAngle = this.walkTo(game, goal);
    if (walkAngle === null && goal.id.startsWith("item")) this.outOfReach.add(goal.id);
    const island = walkAngle === null ? jumpFromIsland(game, input) : null;
    if (island) return island;
    const isFurniture = HAS_TO_BE_USED.test(goal.id);
    const isThere = isFurniture && distanceBetween(goal, player) < 1.3;
    if (!isThere) return { walkAngle, lookAngle: walkAngle };
    const canUseIt =
      canPutOnSuit(game) ||
      leverInReach(game) ||
      fuseBoxInReach(game) ||
      lockerInReach(game) ||
      terminalInReach(game) ||
      isAtGenerator(game) ||
      buttonInReach(game) ||
      canRingCounter(game) ||
      canUseInPanelki(game, goal.id);
    if (canUseIt) input.use = !game.heldButtons.use;
    return { walkAngle, lookAngle: angleTo(player, goal) };
  }

  /* One of the Day Shift that would get up again, and isn't far away. */
  private findBody(game: Game): Wreck | null {
    const isWorthIt = (wreck: Wreck) => {
      const isOnTable = surfaceAt(game.level, wreck.x, wreck.y) === "table";
      return wreck.fallen && !wreck.isStill && !isOnTable && stepsTo(game, wreck) < 9;
    };
    return game.wrecks.find(isWorthIt) ?? null;
  }

  /* Supplies first, then lockers, then fuses, then a terminal if a fuse is behind a metal door, then
     the lift. Sticks with its last choice. */
  private pickGoal(game: Game): Goal | null {
    if (game.morning) return { ...HOME, id: "home" };
    if (game.helpdesk?.answer && !game.helpdesk.answer.isDone) return { ...IN_FRONT, id: "next counter" };
    if (isYourTurn(game)) return { ...NEXT_BUTTON, id: "next" };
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
    const wiredGoal = wingGoal(game);
    const wing = wiredGoal ? [{ ...wiredGoal.place, id: `wing ${wiredGoal.text}` }] : [];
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

    if (game.panelki && !isInBasement(game)) return pickDoor(game, game.panelki);

    const generator = game.snow?.poweredAt === null ? findGenerator(game) : null;
    const engines = generator ? [{ x: generator.x, y: generator.y, id: "generator" }] : [];

    /* ISW-Chan may have shut a door on the way to the lift. */
    const lift = { x: game.exit.x + 0.5, y: game.exit.y + 0.5 };
    const canGetToLift = game.liftPowered && stepsTo(game, lift) < Infinity;
    const reachable = whoHasFuses(game).filter((guest) => stepsTo(game, guest) < Infinity);
    const guests = reachable.map(({ x, y }) => ({ x, y, id: "somebody with a fuse" }));
    const rider = placeForRider(game);
    if (rider) guests.push({ ...rider, id: "rider" });
    const goalLists = [supplies, lockers, fuses, wing, guests, canGetToLift ? [] : switches, engines];
    const current = goalLists.flat().find((goal) => goal.id === this.goalId);
    if (current && !current.id.startsWith("terminal")) return current;

    for (const goals of goalLists) {
      if (goals.length === 0) continue;
      return goals.sort((first, second) => stepsTo(game, first) - stepsTo(game, second))[0];
    }
    /* The wrong basement. It happens. */
    const isBelowWrongHouse = game.panelki !== null && stepsTo(game, lift) === Infinity;
    if (isBelowWrongHouse) return { ...stairDoor(entranceAt(game.player.x)), id: "upstairs" };
    if (!game.liftPowered && game.special !== "quiet") return null;
    /* Into the storm, along the pipe. */
    const suitLocker = needsSuit(game) ? findSuitLocker(game) : null;
    if (suitLocker) return { x: suitLocker.x, y: suitLocker.y, id: "suit" };
    if (game.special === "snow") return { x: game.exit.x + 9.5, y: game.exit.y + 1.5, id: "lift" };
    return { ...lift, id: "lift" };
  }

  private walkTo(game: Game, target: Point): number | null {
    const { player } = game;
    /* With its toes over the edge: one step back first. */
    const isOnEdge = isVoid(game.level, player.x, player.y);
    if (isOnEdge) return angleTo(player, game.lastSafePlace);

    const place = `${game.floor}:${game.panelki?.stairwell}:${game.panelki?.basement}`;
    const routeTo = `${place}:${Math.floor(target.x)},${Math.floor(target.y)}`;
    const isOld = game.time - this.routeMadeAt > ROUTE_LIFETIME;
    if (routeTo !== this.routeTo || isOld) {
      const crowded = crowdedTiles(game);
      blockTilesAt(game, crowded);
      /* It has to get away from there first. */
      crowded[Math.floor(player.y) * game.level.width + Math.floor(player.x)] = 0;
      const around = countStepsTo(game.level, target, crowded);
      const isThere = stepsAt(game.level, around, player) >= 0;
      this.routeSteps = isThere ? around : countStepsTo(game.level, target);
      this.routeTo = routeTo;
      this.routeMadeAt = game.time;
    }
    const isOnSameTile = stepsAt(game.level, this.routeSteps, player) === 0;
    if (isOnSameTile) return angleTo(player, target);
    return stepBetweenThings(game, this.routeSteps) ?? followSteps(game.level, this.routeSteps, player, "closer");
  }
}

/* Whoever doesn't make room, like NEXUS, is in the way as well. */
function blockTilesAt({ robots, level }: Game, crowded: Uint8Array) {
  for (const robot of robots.filter((candidate) => !canBePushed(candidate))) {
    const room = elbowRoomOf(robot);
    const [tileX, tileY] = [Math.floor(robot.x), Math.floor(robot.y)];
    for (let y = tileY - 1; y <= tileY + 1; y++) {
      for (let x = tileX - 1; x <= tileX + 1; x++) {
        if (distanceBetween(robot, { x: x + 0.5, y: y + 0.5 }) < room) crowded[y * level.width + x] = 1;
      }
    }
  }
}

/* Routes only know tiles, and a desk stands on half a tile. So close to furniture it looks where exactly it can walk,
   to any place that's two tiles further along the route. */
function stepBetweenThings(game: Game, steps: Int16Array): number | null {
  const { player, level } = game;
  if (!isAmongThings(game, player, 0.7)) return null;
  const now = stepsAt(level, steps, player);
  if (now < 0) return null;
  const isFurther = (place: Point) => {
    const left = stepsAt(level, steps, place);
    return left >= 0 && left <= Math.max(0, now - 2);
  };
  const way = wayFrom(game, isFurther);
  return way && way.length > 1 ? angleTo(player, way[Math.min(2, way.length - 1)]) : null;
}

/* Somebody who doesn't make room, like NEXUS. On along his side, on the one where the way goes anyway. */
function aroundRobots({ robots, player }: Game, angle: number): number {
  const inTheWay = robots.find((robot) => {
    const isClose = distanceBetween(robot, player) < elbowRoomOf(robot) + 0.12;
    return isClose && Math.abs(robot.z - player.z) < 0.6 && !canBePushed(robot);
  });
  if (!inTheWay) return angle;
  const towards = angleTo(player, inTheWay);
  const beside = normalizeAngle(angle - towards);
  if (Math.abs(beside) > 1.4) return angle;
  return towards + (beside < 0 ? -1.5 : 1.5);
}

/* On the half landing a robot can be right in front of the player, and far away on the map. */
function centreSeenBy({ level, player }: Game, robot: Robot): Point3 {
  const centre = robotCentre(robot);
  return { ...centre, ...placeSeenFrom(level, player, centre) };
}

/* From the storm to the courtyard: up the heap of snow, over the pipe, and down on the other side. Null when
   that's done. Whoever falls off runs. */
function nextStepOverTheRoad(game: Game): Point | null {
  const { player, level } = game;
  const isOnTheWay = isInYard(game) && !isPlaceFound(game, "courtyard");
  if (!isOnTheWay || player.x > 16.6) return null;
  const isOnTheRoad = distanceToRoad(player) === 0 && player.z < floorAt(level, player.x, player.y) + 0.5;
  if (isOnTheRoad) return { x: 17.2, y: 32 };
  if (player.x < 8.2) return { x: 8.5, y: 39 };
  const isOnThePipe = Math.abs(player.y - 38) < 0.25;
  return isOnThePipe ? { x: 17, y: 38 } : { x: 9, y: 38 };
}

/* In a fight it's easy to forget where the street is. Whoever stands on it goes back to the yard. */
function avoidRoad(game: Game, angle: number): number {
  const { player } = game;
  if (!isInYard(game) || nextStepOverTheRoad(game)) return angle;
  if (distanceToRoad(player) === 0) return angleTo(player, MIDDLE_OF_THE_YARD);
  const isSafe = (candidate: number) => {
    const ahead = { x: player.x + Math.cos(candidate) * 1.1, y: player.y + Math.sin(candidate) * 1.1 };
    return distanceToRoad(ahead) > 0;
  };
  const turn = [0, 0.6, -0.6, 1.3, -1.3, 2.2, -2.2, Math.PI].find((candidate) => isSafe(angle + candidate));
  return angle + (turn ?? 0);
}

const MIDDLE_OF_THE_YARD: Point = { x: 62, y: 43 };

/* It was told to never cross the road. */
const isAcrossTheRoad = (game: Game, item: Item) => isInYard(game) && distanceToRoad(item) < 6;

/* ---------- finding the key ---------- */

/* Knocks wherever there is light, from the bottom to the top, one house after the other. */
function pickDoor(game: Game, panelki: Panelki): Goal {
  const { player } = game;
  const caretaker = findFlat(panelki, "caretaker");
  if (panelki.stairwell === null) {
    if (panelki.hasKey) {
      const { house, entrance } = caretaker;
      const stairwell = stairwellOf({ house, entrance });
      return { ...frontDoorOf(game, stairwell), id: `house ${stairwell}` };
    }
    const stairwells = panelki.houses
      .flatMap(({ entrances }) => entrances)
      .map((_, stairwell) => ({ ...frontDoorOf(game, stairwell), stairwell, id: `house ${stairwell}` }))
      .filter(({ stairwell }) => doorsToTry(panelki, stairwell).length > 0);
    const byDistance = (first: Point, second: Point) =>
      distanceBetween(player, first) - distanceBetween(player, second);
    return stairwells.sort(byDistance)[0];
  }
  const key = game.props.find((prop) => prop.kind === "key");
  if (key && stepsTo(game, key) < Infinity) return { x: key.x, y: key.y, id: "key" };
  const isRightHouse = houseOf(panelki.stairwell) === caretaker.house;
  if (panelki.hasKey && isRightHouse) return { ...BASEMENT_DOOR, id: "basement door" };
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
  if (goalId.startsWith("basement")) return canGoDownstairs(game);
  if (goalId === "upstairs") return entranceUpstairs(game) !== null;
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
  if (time < game.fansOffUntil || ventilatorsAt(game, player.x, player.y).length > 0) return false;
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

/* ROOT only finds whoever has a light. */
function hideLight({ player, robots, special, heldButtons }: Game, input: Input) {
  if (special !== null) return;
  const isComing = robots.some((robot) => {
    return robot.growth && robot.growth.state !== "basking" && distanceBetween(player, robot) < 11;
  });
  if (isComing === player.torchOn) input.torch = !heldButtons.torch;
}

/* As long as it's still above the edge it fell from. */
function steerBack({ player, lastSafePlace }: Game): Plan {
  const angle = angleTo(player, lastSafePlace);
  return { walkAngle: angle, lookAngle: angle };
}

function visibleRobots(game: Game): Robot[] {
  const { player, level } = game;
  return game.robots
    .filter((robot) => robot.health > 0 && !IGNORED.includes(robot.kind))
    .filter((robot) => distanceBetween(player, robot) < SIGHT_RANGE)
    .filter((robot) => hasLineOfSight(level, eyesOf(player), robotCentre(robot)))
    /* On top of a cliff, or right under the floor. */
    .filter((robot) => Math.abs(slopeTo(eyesOf(player), robotCentre(robot))) < PLAYER.maxPitch * 0.9)
    .sort((first, second) => distanceBetween(player, first) - distanceBetween(player, second));
}

/* Keeps the right distance for the weapon, and changes sides now and then. */
function combatAngle(game: Game, enemy: Robot, angle: number, isMelee: boolean): number {
  const side = Math.floor(game.time / 1.4) % 2 === 0 ? -1 : 1;
  const distance = distanceBetween(game.player, enemy);
  const wantedDistance = isMelee ? 1.2 : 4;
  const slack = isMelee ? 0.4 : 3;
  if (distance < wantedDistance) return angle + Math.PI + side * 0.9;
  if (distance > wantedDistance + slack) return angle + side * 0.4;
  return angle + (side * Math.PI) / 2;
}

function itemGoal(item: Item): Goal {
  return { x: item.x, y: item.y, id: `item ${item.id}` };
}

/* The test player never jumps, so anything on a table or a crate is out of reach. */
/* On top of a pillar over the void, where no route leads away from. It runs and jumps to the closest floor. */
function jumpFromIsland(game: Game, input: Input): Plan | null {
  const { level, player } = game;
  if (surfaceAt(level, player.x, player.y) !== "platform") return null;
  let closest: Point | null = null;
  for (let y = Math.floor(player.y) - 3; y <= player.y + 3; y++) {
    for (let x = Math.floor(player.x) - 3; x <= player.x + 3; x++) {
      const place = { x: x + 0.5, y: y + 0.5 };
      if (!isWalkingSurface(surfaceAt(level, x, y))) continue;
      if (!closest || distanceBetween(place, player) < distanceBetween(closest, player)) closest = place;
    }
  }
  if (!closest) return null;
  const angle = angleTo(player, closest);
  const isLookingThere = angleDifference(angle, player.angle) < 0.15;
  input.run = isLookingThere;
  input.jump = isLookingThere && !game.heldButtons.jump;
  return { walkAngle: angle, lookAngle: angle, isJumping: isLookingThere };
}

function stepsTo(game: Game, target: Point): number {
  const surface = surfaceAt(game.level, target.x, target.y);
  if (!isWalkingSurface(surface)) return Infinity;
  const route = game.level.links.length > 0 ? stepsFromPlayer(game) : game.stepsToPlayer;
  const steps = stepsAt(game.level, route, target);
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
      return player.ammo[item.kind] < AMMO[item.kind].max && steps < 12;
  }
}
