/* What the building itself does to you: loose cables, ventilators and the void. Robots can die of
   all of it too. */

import { CABLE, FAN, VOID } from "./config";
import { damagePlayer, damageRobot, destroyRobot, pushPlayer, removeNightShift } from "./damage";
import { angleTo, distanceBetween, moveAtAngle } from "./geometry";
import { catchPlayer } from "./dayOff";
import { catchWithRope } from "./rope";
import { floorAt, isWalkingSurface, surfaceAt, type Fan, type SideFan, type UpFan } from "./level";
import { bodyOf } from "./player";
import { moveRobot } from "./robotBody";
import type { Cable, Game, Point, Robot, RobotKind } from "./types";

export function updateHazards(game: Game, seconds: number) {
  for (const cable of game.cables) updateCable(game, cable);
  for (const fan of game.fans) {
    if (fan.kind === "up") blowUp(game, fan, seconds);
    else updateVentilator(game, fan, seconds);
  }
  dropIntoVoid(game);
}

/* ---------- loose cables ---------- */

export type CableState = "off" | "warning" | "live";

function cableMoment(game: Game, cable: Cable): number {
  return (game.time + cable.phase) % CABLE.cycle;
}

/* The sparks are the warning. It only bites for a moment after that. */
export function cableState(game: Game, cable: Cable): CableState {
  if (game.time < game.cablesOffUntil) return "off";
  const moment = cableMoment(game, cable);
  if (moment < CABLE.liveTime) return "live";
  return moment > CABLE.cycle - CABLE.warningTime ? "warning" : "off";
}

function updateCable(game: Game, cable: Cable) {
  const state = cableState(game, cable);
  const { x, y } = cable;
  if (state !== cable.state) {
    cable.state = state;
    cable.alreadyHit = [];
    if (state === "warning") game.events.push({ type: "cableWarns", x, y });
    const z = floorAt(game.level, x, y);
    if (state === "live") game.events.push({ type: "cableSparks", x, y, z });
  }
  if (state === "live") shockEverythingNear(game, cable);
}

const PLAYER_ID = 0;
/* The Night Shift, and a wall of ice. */
const CANT_BE_HURT: RobotKind[] = ["night", "ice"];

function shockEverythingNear(game: Game, cable: Cable) {
  const { player, level } = game;
  const floor = floorAt(level, cable.x, cable.y);
  /* Jumping over it works. */
  const isTouching = (target: Point & { z: number }) =>
    distanceBetween(cable, target) < CABLE.radius && target.z < floor + CABLE.height;

  if (isTouching(player) && !cable.alreadyHit.includes(PLAYER_ID)) {
    cable.alreadyHit.push(PLAYER_ID);
    damagePlayer(game, CABLE.damage, cable, "a loose cable");
    pushPlayer(game, angleTo(cable, player), 5);
  }
  for (const robot of [...game.robots]) {
    /* Robots that take their time know where the cables are. Robots in a hurry forget. */
    const canBeShocked = robot.awareness === "hunting" && robot.health > 0;
    if (!canBeShocked || cable.alreadyHit.includes(robot.id) || !isTouching(robot)) continue;
    cable.alreadyHit.push(robot.id);
    damageRobot(game, robot, CABLE.robotDamage, "cable", cable, 3);
  }
}

/* ---------- ventilators ---------- */

function isInArea({ area }: Fan, { x, y }: Point): boolean {
  return x >= area.left && x < area.right && y >= area.back && y < area.front;
}

function blowUp(game: Game, fan: UpFan, seconds: number) {
  const { player } = game;
  if (!isInArea(fan, player) || player.z > fan.maxHeight || game.time < game.fansOffUntil) return;
  player.speedZ = Math.min(FAN.liftSpeed, player.speedZ + FAN.liftAcceleration * seconds);
  player.isOnGround = false;
}

export function isBlowing(game: Game, fan: SideFan): boolean {
  if (game.time < game.fansOffUntil) return false;
  return (game.time + fan.phase) % FAN.cycle < FAN.blowTime;
}

function updateVentilator(game: Game, fan: SideFan, seconds: number) {
  const { player, level } = game;
  const moment = (game.time + fan.phase) % FAN.cycle;
  const warnsAt = FAN.cycle - FAN.warningTime;
  const isWarning = moment >= warnsAt && moment - seconds < warnsAt;
  const { x, y } = fan.machine;
  if (isWarning && game.time >= game.fansOffUntil) game.events.push({ type: "windWarns", x, y });
  if (!isBlowing(game, fan)) return;

  if (isInArea(fan, player) && isAtHeightOf(fan, player.z)) {
    moveAtAngle(level, player, fan.angle, FAN.windSpeed * seconds, bodyOf(player));
  }
  for (const robot of game.robots) {
    const isAffected = isInArea(fan, robot) && isAtHeightOf(fan, robot.z);
    if (isAffected && !CANT_BE_HURT.includes(robot.kind)) {
      moveRobot(game, robot, fan.angle, FAN.robotWindSpeed * seconds);
    }
  }
  chopEverythingNear(game, fan);
}

function isAtHeightOf(fan: SideFan, z: number): boolean {
  return Math.abs(z - fan.machine.z) < 1.6;
}

/* The blades are real. */
function chopEverythingNear(game: Game, fan: SideFan) {
  const isTouching = (target: Point & { z: number }) =>
    distanceBetween(fan.machine, target) < FAN.bladeRadius && isAtHeightOf(fan, target.z);
  if (isTouching(game.player)) {
    damagePlayer(game, FAN.bladeDamage, fan.machine, "a ventilator");
    pushPlayer(game, angleTo(fan.machine, game.player), 12);
  }
  for (const robot of [...game.robots]) {
    if (robot.health > 0 && !CANT_BE_HURT.includes(robot.kind) && isTouching(robot)) {
      destroyRobot(game, robot, "fan");
    }
  }
}

/* ---------- the void ---------- */

/* More than anybody has. */
const FALL_DAMAGE = 100_000;

function dropIntoVoid(game: Game) {
  const { player } = game;
  /* Down there is something else than the end. */
  if (game.shaft) return;
  /* Not on top of a pillar in the middle of nowhere. */
  const isOnTheWay = isWalkingSurface(surfaceAt(game.level, player.x, player.y));
  if (player.isOnGround && isOnTheWay) {
    game.lastSafePlace = { x: player.x, y: player.y, z: player.z };
  }
  /* Walking down into a pit doesn't count. */
  const isOverVoid = floorAt(game.level, player.x, player.y) < VOID.deathHeight;
  const isFalling = isOverVoid && player.z < VOID.panicHeight && player.speedZ < 0;
  if (isFalling && !game.isFalling) game.events.push({ type: "playerFalls" });
  game.isFalling = isFalling && !catchWithRope(game);
  if (player.z < VOID.deathHeight) dropPlayer(game);

  for (const robot of [...game.robots]) {
    if (robot.z < VOID.deathHeight && robot.health > 0) dropRobot(game, robot);
  }
}

function dropPlayer(game: Game) {
  const { player } = game;
  if (catchPlayer(game)) return;
  damagePlayer(game, FALL_DAMAGE, player, "the void");
  if (game.status !== "playing") return;
  /* Only happens in tests, where the player can't die. */
  Object.assign(player, game.lastSafePlace, { speedX: 0, speedY: 0, speedZ: 0 });
}

function dropRobot(game: Game, robot: Robot) {
  if (robot.kind === "night") removeNightShift(game, robot, VOID.nightShiftReturns);
  else destroyRobot(game, robot, "void");
}
