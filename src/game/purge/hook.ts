/* The ethernet hook: a cable with a plug on the end. It pulls the player to walls and ledges, and
   light robots to the player. */

import { findRobotOnLine, pointAhead } from "./aiming";
import { makeNoise } from "./awareness";
import { HOOK, LOUDNESS, ROBOTS } from "./config";
import { angleTo, applyGravity, castRay, distanceBetween, moveWithCollision } from "./geometry";
import { floorAt, isSolid } from "./level";
import { bodyOf, chestOf, eyesOf } from "./player";
import { robotCentre } from "./robotBody";
import { placeSeenFrom } from "./seam";
import { addStyle } from "./style";
import type { Game, Input, Point3, Robot } from "./types";

/* Everything about the hook for one step. Returns true while it is pulling the player. */
export function updateHook(game: Game, input: Input, seconds: number): boolean {
  const { player } = game;
  player.hookCooldown = Math.max(0, player.hookCooldown - seconds);
  const pressed = input.hook && !game.heldButtons.hook;
  if (pressed && !player.hook && player.hookCooldown <= 0) fireHook(game);
  if (!player.hook) return false;

  const pressedJump = input.jump && !game.heldButtons.jump;
  player.hook.age += seconds;
  if (pressedJump) {
    releaseHook(game);
    player.speedZ = Math.max(player.speedZ, HOOK.jumpSpeed);
    return false;
  }
  if (!input.hook || player.hook.age > HOOK.maxTime) {
    releaseHook(game);
    return false;
  }
  pullPlayer(game, input, seconds);
  return true;
}

/* What the hook would hit right now. */
function aimHook(game: Game) {
  const { player, level } = game;
  const { angle, pitch } = player;
  const wall = castRay(level, eyesOf(player), angle, pitch, HOOK.range);
  const robot = findRobotOnLine(game, angle, pitch, wall.distance, HOOK.extraWidth);
  const canGrab = robot !== null && robot.kind !== "night" && robot.kind !== "off";
  return { wall, robot: canGrab ? robot : null };
}

/* For the crosshair: is the hook ready, and is there anything in range? */
export function canHook(game: Game): boolean {
  const { hook, hookCooldown } = game.player;
  if (hook || hookCooldown > 0) return false;
  const { wall, robot } = aimHook(game);
  return robot !== null || (wall.surface !== "nothing" && !isShaftBroken(game));
}

function isShaftBroken({ shaft }: Game): boolean {
  return shaft !== null && shaft.brokenAt !== null;
}

function fireHook(game: Game) {
  const { player, level } = game;
  player.hookCooldown = HOOK.cooldown;
  makeNoise(game, player, LOUDNESS.hook);

  const { wall, robot } = aimHook(game);
  if (robot) {
    hookRobot(game, robot);
    return;
  }
  const end = pointAhead(game, wall.distance);
  /* The walls go by too fast to hold on to. */
  if (wall.surface === "nothing" || isShaftBroken(game)) {
    game.events.push({ type: "hookMisses", ...end });
    return;
  }

  /* The front of a ledge: go for the top of it instead. */
  const isLedge = wall.surface === "wall" && !isSolid(level, wall.tileX, wall.tileY);
  const ledgeTop = floorAt(level, wall.tileX, wall.tileY);
  const isBelowTop = isLedge && end.z < ledgeTop;
  const anchor = isBelowTop
    ? { x: wall.tileX + 0.5, y: wall.tileY + 0.5, z: ledgeTop + HOOK.aboveLedge }
    : end;
  attachHook(game, anchor);
}

function attachHook(game: Game, anchor: Point3) {
  game.player.hook = { ...anchor, age: 0 };
  game.events.push({ type: "hookAttaches", ...anchor });
}

export function releaseHook(game: Game) {
  game.player.hook = null;
  game.events.push({ type: "hookReleases" });
}

/* ---------- robots ---------- */

function hookRobot(game: Game, robot: Robot) {
  const { player } = game;
  const centre = robotCentre(robot);
  if (robot.shield > 0) {
    robot.shield = 0;
    robot.stunTime = 1.2;
    robot.windup = 0;
    game.events.push({ type: "firewallBreaks", ...centre });
    addStyle(game, "undressed");
    return;
  }
  const { speed, radius } = ROBOTS[robot.kind];
  const isLight = speed > 0 && radius < HOOK.maxPulledRadius;
  if (!isLight) {
    attachHook(game, centre);
    return;
  }

  /* A push fades out quickly: it moves something a seventh of its speed. */
  const place = placeSeenFrom(game.level.seam, robot, player);
  const distance = Math.max(0, distanceBetween(robot, place) - HOOK.pullsUpTo);
  const angle = angleTo(robot, place);
  robot.pushX = Math.cos(angle) * distance * 7;
  robot.pushY = Math.sin(angle) * distance * 7;
  robot.speedZ = 2;
  robot.stunTime = Math.max(robot.stunTime, HOOK.stunTime);
  robot.windup = 0;
  robot.hookedAt = game.time;
  game.events.push({ type: "hookYanks", ...centre });
}

/* ---------- the player ---------- */

function pullPlayer(game: Game, input: Input, seconds: number) {
  const { player, level } = game;
  const hook = player.hook!;
  const chest = chestOf(player);
  const offset = { x: hook.x - chest.x, y: hook.y - chest.y, z: hook.z - chest.z };
  const distance = Math.hypot(offset.x, offset.y, offset.z);
  if (distance < HOOK.arrivalDistance) {
    releaseHook(game);
    player.speedZ = Math.max(player.speedZ, HOOK.arrivalHop);
    return;
  }

  /* Walking keys swing the player to the sides. */
  const sideAngle = player.angle + Math.PI / 2;
  const swing = input.sideways * HOOK.swingSpeed;
  const wantedX = (offset.x / distance) * HOOK.speed + Math.cos(sideAngle) * swing;
  const wantedY = (offset.y / distance) * HOOK.speed + Math.sin(sideAngle) * swing;
  const wantedZ = (offset.z / distance) * HOOK.speed;
  const change = Math.min(1, seconds * HOOK.acceleration);
  player.speedX += (wantedX - player.speedX) * change;
  player.speedY += (wantedY - player.speedY) * change;
  player.speedZ += (wantedZ - player.speedZ) * change;

  const body = bodyOf(player);
  moveWithCollision(level, player, player.speedX * seconds, player.speedY * seconds, body);
  const fall = applyGravity(level, player, body, 0, seconds);
  player.isOnGround = fall.isOnGround;
  player.airTime = Infinity;
}
