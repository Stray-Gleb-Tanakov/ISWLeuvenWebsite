/* The lift between floors 1 and 2. It gets stuck, and then the technician lands on the roof.

   He can't be seen, only heard. He walks to where he last felt a noise, and stabs his leg through the
   ceiling. Sneaking and standing still make no noise. The rest is in makeNoise() in awareness.ts. The lift leans to the side where he stands: when the player stands there too, it slips. */

import { INTERN } from "./config";
import { damagePlayer } from "./damage";
import { distanceBetween } from "./geometry";
import { hurtInternNear } from "./intern";
import { createLevel, setTile, tileIndex, type Level } from "./level";
import { answerLiftPhone, ringLiftPhone } from "./liftPhone";
import { swingLift } from "./liftSway";
import { scaleDamage } from "./robotActions";
import { createRobot } from "./spawn";
import type { Game, Phone, Point, Robot, StuckLift, Technician } from "./types";
import { STUCK_LIFT as LIFT } from "./specialConfig";

/* The inside is three by three tiles. */
const SIZE = 5;
export const LIFT_CENTRE: Point = { x: SIZE / 2, y: SIZE / 2 };
export const LIFT_DOOR: Point = { x: SIZE - 1, y: Math.floor(SIZE / 2) };
const PHONE_PLACE: Point = { x: 3.62, y: 1.38 };
/* Where he is while his legs are on the roof: out of reach. */
const ON_THE_ROOF = 6;

export function setUpStuckLift(game: Game) {
  game.level = createLiftLevel();
  game.exit = { ...LIFT_DOOR };
  game.nextCallAt = Infinity;
  const phone: Phone = { ...PHONE_PLACE, ringsFor: 0, isDead: false };
  game.phones = [phone];
  game.props = [{ kind: "can", x: 1.6, y: 3.3 }];
  Object.assign(game.player, { x: 1.6, y: 2.5, angle: 0 });
  game.stuckLift = {
    phase: "riding",
    time: 0,
    travelled: 0,
    calls: 0,
    leanX: 0,
    leanY: 0,
    leanSpeedX: 0,
    leanSpeedY: 0,
    groansAt: 0,
    unbalancedFor: 0,
    slips: 0,
    technician: null,
  };
}

function createLiftLevel(): Level {
  const level = createLevel(SIZE + 1, SIZE);
  level.ceilings.fill(LIFT.ceiling);
  level.light.fill(LIFT.light);
  for (let y = 1; y < SIZE - 1; y++) {
    for (let x = 1; x < SIZE - 1; x++) setTile(level, x, y, ".");
  }
  return level;
}

function startPhase(lift: StuckLift, phase: StuckLift["phase"]) {
  lift.phase = phase;
  lift.time = 0;
}

export function updateStuckLift(game: Game, seconds: number) {
  const lift = game.stuckLift!;
  lift.time += seconds;
  swingLift(game, lift, seconds);
  switch (lift.phase) {
    case "riding":
      lift.travelled += LIFT.speed * seconds;
      if (lift.time > LIFT.rideTime) stopLift(game, lift);
      return;
    case "stuck":
      return waitForCall(game, lift, seconds);
    case "visited":
      return updateVisit(game, lift, seconds);
    case "lastCall":
      if (lift.calls === 2 || lift.time > LIFT.lastRingTime) releaseBrakes(game, lift);
      return;
    case "falling":
      return fall(game, lift, seconds);
    case "arrived":
      return;
  }
}

/* ---------- getting stuck ---------- */

function stopLift(game: Game, lift: StuckLift) {
  startPhase(lift, "stuck");
  game.level.light.fill(LIFT.emergencyLight);
  lift.leanSpeedX = LIFT.jolt;
  game.events.push({ type: "liftStops" });
}

function waitForCall(game: Game, lift: StuckLift, seconds: number) {
  const { firstCallAfter, ringTime, landsAfterCall } = LIFT;
  const isTimeToRing = lift.time >= firstCallAfter && lift.time - seconds < firstCallAfter;
  if (lift.calls === 0 && isTimeToRing) ringLiftPhone(game);
  /* He comes a moment after the call, or when nobody picks up. */
  const waitsUntil = lift.calls === 0 ? firstCallAfter + ringTime : landsAfterCall;
  if (lift.time > waitsUntil) landOnRoof(game, lift);
}

/* Called when the player picks up. */
export function pickUpInLift(game: Game) {
  const lift = game.stuckLift!;
  lift.calls++;
  if (lift.phase === "stuck") lift.time = 0;
  answerLiftPhone(game, findTechnician(game) !== null);
}

function landOnRoof(game: Game, lift: StuckLift) {
  startPhase(lift, "visited");
  game.phones[0].ringsFor = 0;
  const robot = createRobot(game, "roof", { x: 3.2, y: 1.8 }, "hunting");
  robot.z = ON_THE_ROOF;
  game.robots.push(robot);
  lift.technician = {
    action: "listening",
    actionTime: LIFT.firstPause,
    goal: { x: robot.x, y: robot.y },
    heardAt: -Infinity,
    heard: { x: robot.x, y: robot.y },
    strideLength: 0,
    lastHealth: robot.health,
    hasTorn: false,
  };
  lift.leanSpeedX += LIFT.jolt * 1.6;
  lift.travelled += 0.5;
  game.events.push({ type: "roofLands" });
}

/* ---------- the technician ---------- */

export function findTechnician({ robots }: Game): Robot | null {
  return robots.find((robot) => robot.kind === "roof" && robot.health > 0) ?? null;
}

function updateVisit(game: Game, lift: StuckLift, seconds: number) {
  const robot = findTechnician(game);
  if (!robot || lift.time > LIFT.visitTime) {
    endVisit(game, lift, robot);
    return;
  }
  const technician = lift.technician!;
  technician.actionTime -= seconds;
  switch (technician.action) {
    case "walking":
      walkOnRoof(game, robot, technician, seconds);
      break;
    case "listening":
      if (technician.actionTime <= 0) decide(game, robot, technician);
      break;
    case "aiming":
      if (technician.actionTime <= 0) stab(game, robot, technician);
      break;
    case "stabbing":
      if (technician.actionTime <= 0) pullLegBack(game, robot, technician);
      break;
  }
  bendCeiling(game, robot, technician);
  const isAngry = robot.health < robot.maxHealth * 0.5;
  const isOnRoof = technician.action === "listening";
  if (isAngry && isOnRoof && !technician.hasTorn) tearCeiling(game, robot, technician);
}

/* Between 1 and 2. He gets faster when he is hurt. */
const hurry = (robot: Robot) => 2 - robot.health / robot.maxHealth;

function decide(game: Game, robot: Robot, technician: Technician) {
  const hasFeltPlayer = game.time - technician.heardAt < LIFT.remembersFor;
  const isAbove = distanceBetween(robot, technician.heard) < LIFT.legReach;
  if (hasFeltPlayer && isAbove) {
    aim(game, robot, technician);
    return;
  }
  /* Without anything to go on he tries his luck now and then. */
  if (!hasFeltPlayer && game.random() < LIFT.guessChance) {
    aim(game, robot, technician);
    return;
  }
  technician.action = "walking";
  technician.goal = hasFeltPlayer ? technician.heard : randomPlace(game);
}

function randomPlace({ random }: Game): Point {
  return { x: 1.35 + random() * 2.3, y: 1.35 + random() * 2.3 };
}

function walkOnRoof(game: Game, robot: Robot, technician: Technician, seconds: number) {
  const { goal } = technician;
  const distance = distanceBetween(robot, goal);
  const step = Math.min(distance, LIFT.walkSpeed * hurry(robot) * seconds);
  if (distance > 0.02) {
    robot.x += ((goal.x - robot.x) / distance) * step;
    robot.y += ((goal.y - robot.y) / distance) * step;
  }
  technician.strideLength += step;
  if (technician.strideLength > LIFT.stride) {
    technician.strideLength = 0;
    putFootDown(game, robot);
  }
  if (distance > 0.1) return;
  putFootDown(game, robot);
  technician.action = "listening";
  technician.actionTime = LIFT.listenTime / hurry(robot);
  game.events.push({ type: "roofListens", x: robot.x, y: robot.y });
}

/* Every step pushes that side of the lift down a bit further. */
function putFootDown(game: Game, { x, y }: Robot) {
  const lift = game.stuckLift!;
  lift.leanSpeedX += (x - LIFT_CENTRE.x) * LIFT.stepPush;
  lift.leanSpeedY += (y - LIFT_CENTRE.y) * LIFT.stepPush;
  game.events.push({ type: "roofSteps", x, y });
}

function aim(game: Game, robot: Robot, technician: Technician) {
  technician.action = "aiming";
  technician.actionTime = LIFT.aimTime / Math.sqrt(hurry(robot));
  game.events.push({ type: "roofAims", x: robot.x, y: robot.y });
}

function stab(game: Game, robot: Robot, technician: Technician) {
  technician.action = "stabbing";
  technician.actionTime = LIFT.legStaysFor;
  robot.z = 0;
  const point = { x: robot.x, y: robot.y, z: 0.4 };
  game.events.push({ type: "roofStabs", x: robot.x, y: robot.y });
  hurtInternNear(game, point, LIFT.legReach, INTERN.hurtByBlast);
  if (distanceBetween(robot, game.player) > LIFT.legReach) return;
  damagePlayer(game, scaleDamage(game, LIFT.legDamage), robot, "the technician. very thorough");
}

function pullLegBack(game: Game, robot: Robot, technician: Technician) {
  robot.z = ON_THE_ROOF;
  technician.action = "listening";
  technician.actionTime = LIFT.listenTime / hurry(robot);
  /* Whoever hits his leg is easy to find. */
  if (robot.health < technician.lastHealth) {
    technician.heardAt = game.time;
    technician.heard = { x: game.player.x, y: game.player.y };
  }
  technician.lastHealth = robot.health;
}

/* ---------- the ceiling ---------- */

/* It bends under his weight, most of all just before he stabs. */
function bendCeiling({ level }: Game, robot: Robot, technician: Technician) {
  const pressure = technician.action === "aiming" ? 1 : 0.4;
  const under = tileIndex(level, robot.x, robot.y);
  for (let y = 1; y < SIZE - 1; y++) {
    for (let x = 1; x < SIZE - 1; x++) {
      const index = tileIndex(level, x, y);
      if (level.ceilings[index] > LIFT.ceiling + 0.5) continue;
      const wanted = index === under ? LIFT.ceiling - LIFT.dent * pressure : LIFT.ceiling;
      level.ceilings[index] += (wanted - level.ceilings[index]) * 0.12;
    }
  }
}

/* From now on his lamps can be seen through the hole. */
function tearCeiling(game: Game, robot: Robot, technician: Technician) {
  technician.hasTorn = true;
  const index = tileIndex(game.level, robot.x, robot.y);
  game.level.ceilings[index] = LIFT.holeHeight;
  game.level.light[index] = 0;
  game.events.push({ type: "roofTears", x: robot.x, y: robot.y });
}

/* ---------- getting out ---------- */

function endVisit(game: Game, lift: StuckLift, robot: Robot | null) {
  startPhase(lift, "lastCall");
  if (robot) robot.z = ON_THE_ROOF;
  else game.events.push({ type: "roofGone" });
  ringLiftPhone(game);
}

function releaseBrakes(game: Game, lift: StuckLift) {
  startPhase(lift, "falling");
  game.phones[0].ringsFor = 0;
  lift.leanSpeedY += LIFT.jolt * 1.5;
  game.events.push({ type: "brakesOff" });
}

/* Halfway down there is a beam. It isn't for him, but he's in the way. */
function fall(game: Game, lift: StuckLift, seconds: number) {
  const wasAbove = lift.time - seconds < LIFT.beamAfter;
  lift.travelled += LIFT.fallSpeed * Math.min(1, lift.time) * seconds;
  if (wasAbove && lift.time >= LIFT.beamAfter) hitBeam(game, lift);
  if (lift.time < LIFT.fallTime) return;
  startPhase(lift, "arrived");
  lift.leanSpeedX -= LIFT.jolt * 1.8;
  game.level.light.fill(LIFT.light);
  setTile(game.level, LIFT_DOOR.x, LIFT_DOOR.y, ".");
  game.level.light[tileIndex(game.level, LIFT_DOOR.x, LIFT_DOOR.y)] = 0.6;
  game.stepsUpdatedAt = -Infinity;
  game.liftPowered = true;
  game.events.push({ type: "liftArrives" });
}

function hitBeam(game: Game, lift: StuckLift) {
  const robot = findTechnician(game);
  if (!robot) return;
  game.robots = game.robots.filter((other) => other !== robot);
  lift.leanSpeedX += LIFT.jolt * 2;
  game.events.push({ type: "roofGone" });
}
