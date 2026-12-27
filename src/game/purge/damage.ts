/* Hurting robots, hurting the player, explosions and breaking doors. */

import { makeNoise, startHunting } from "./awareness";
import {
  damageMultiplier,
  DAY_SHIFT,
  INTERN,
  LOUDNESS,
  NIGHT_SHIFT,
  PLATE_ABSORBS,
  ROBOTS,
} from "./config";
import { LUNCH } from "./canteenConfig";
import { boilOver } from "./coldRobots";
import { pinDown } from "./copies";
import { fallDown } from "./dayShift";
import { angleTo, distanceBetween, hasLineOfSight, normalizeAngle } from "./geometry";
import { isVoid, setTile, tileAt } from "./level";
import { startDying } from "./dying";
import { hurtInternNear } from "./intern";
import { catchPlayer, damageOnDayOff } from "./dayOff";
import { heapDamageMultiplier } from "./heap";
import { leaveLocker } from "./hiding";
import { breakIce, damageToIce } from "./iceWall";
import { hurtTorch } from "./lessons";
import { jam, lunchFalls, throughArmour } from "./lunch";
import { noteKill } from "./notes";
import { hurtOff } from "./off";
import { isPeaceful } from "./peace";
import { chestOf } from "./player";
import { isBehindFirewall } from "./officeRobots";
import { FROM_BEHIND, HEAVY_HIT } from "./handlingConfig";
import { heightOf, robotCentre } from "./robotBody";
import { placeSeenFrom } from "./seam";
import { breakCamerasNear } from "./securityCameras";
import { damageToPlow, isBehindBlade, isUnderSnow } from "./snowRobots";
import { dropLoot } from "./spawn";
import { dropYesterdaysThings } from "./yesterday";
import { hangUp } from "./helpdesk";
import { hurtOnHold } from "./onHold";
import { damageToRoot, rootIsHit } from "./root";
import { nexusIsHit } from "./nexus";
import type { Game, HitMethod, Point, Point3, Robot, RobotKind } from "./types";

/* What a Firewall can stop. Explosions go through. */
const BLOCKABLE: HitMethod[] = ["blade", "shove", "staple", "shred", "ping", "reflect"];
/* Hits hardly move these. */
const HEAVY: RobotKind[] = ["walker", "radiator", "plow", "lunch", "onhold", "root"];
const NIGHT_SHIFT_STUNNERS: HitMethod[] = ["shred", "ping", "explosion", "beam"];

/* ---------- robots ---------- */

export function damageRobot(
  game: Game,
  robot: Robot,
  baseDamage: number,
  method: HitMethod,
  source: Point,
  push = 0,
) {
  if (robot.health <= 0 || robot.action === "down" || isPeaceful(game)) return;
  if (robot.kind === "night") {
    hitNightShift(game, robot, method);
    return;
  }

  if (robot.kind === "nexus") {
    nexusIsHit(game, robot, source);
    return;
  }

  if (robot.kind === "off") {
    hurtOff(game, robot, baseDamage);
    return;
  }

  const isCovered = isBehindBlade(robot, source) || isUnderSnow(robot);
  if (isCovered && BLOCKABLE.concat("backstab").includes(method)) {
    game.events.push({ type: "clang", ...robotCentre(robot) });
    if (robot.awareness !== "hunting") startHunting(game, robot);
    return;
  }

  if (BLOCKABLE.includes(method) && isBehindFirewall(robot, source)) {
    damageShield(game, robot, baseDamage);
    if (robot.awareness !== "hunting") startHunting(game, robot);
    return;
  }

  if (method === "staple" && robot.kind === "copy") {
    pinDown(game, robot);
    return;
  }
  const heapMultiplier = robot.kind === "heap" ? heapDamageMultiplier(game) : 1;
  if (heapMultiplier === 0) return;

  const caughtUnaware = robot.awareness !== "hunting";
  const isBackstab = caughtUnaware && method === "blade";
  let damage = baseDamage * heapMultiplier;
  if (isBackstab) damage *= FROM_BEHIND;
  if (robot.kind === "lunch") damage = throughArmour(robot, source, damage);
  if (robot.kind === "ice") damage = damageToIce(game, robot, damage);
  if (robot.kind === "plow") damage = damageToPlow(robot, damage);
  if (robot.kind === "onhold") hurtOnHold(game, robot, method);
  if (robot.kind === "root") {
    damage = damageToRoot(damage, method);
    rootIsHit(game, robot);
  }

  robot.health -= damage;
  robot.hurtTime = 0.12;
  game.events.push({
    type: "robotHit",
    x: robot.x,
    y: robot.y,
    height: middleHeight(robot),
    damage,
  });

  if (robot.health <= 0) {
    destroyRobot(game, robot, isBackstab ? "backstab" : method);
    return;
  }
  /* Nothing pushes something that heavy. */
  if (robot.kind === "ice") return;
  if (caughtUnaware) startHunting(game, robot);
  pushRobot(robot, placeSeenFrom(game.level, robot, source), push);
  staggerRobot(game, robot, damage, method);
}

/* The bricks take the damage instead, until the wall falls apart. */
function damageShield(game: Game, robot: Robot, damage: number) {
  robot.shield -= damage;
  game.events.push({ type: "clang", ...robotCentre(robot) });
  if (robot.shield > 0) return;
  robot.stunTime = 0.8;
  robot.windup = 0;
  game.events.push({ type: "firewallBreaks", ...robotCentre(robot) });
}

function middleHeight(robot: Robot): number {
  return robot.z + heightOf(robot) / 2;
}

function pushRobot(robot: Robot, source: Point, push: number) {
  if (ROBOTS[robot.kind].speed === 0 || robot.kind === "heap") return;
  const strength = HEAVY.includes(robot.kind) ? push * 0.25 : push;
  const angle = angleTo(source, robot);
  robot.pushX += Math.cos(angle) * strength;
  robot.pushY += Math.sin(angle) * strength;
}

/* Hard hits always interrupt a robot, light ones sometimes. A beeping sweeper can't be stopped, and
   neither can a whistling kettle. */
function staggerRobot(game: Game, robot: Robot, damage: number, method: HitMethod) {
  if (robot.kind === "dayshift") {
    /* Just hitting it doesn't stop it. */
    if (method !== "staple" && damage < HEAVY_HIT) return;
    robot.stunTime = DAY_SHIFT.flinch;
    robot.windup = 0;
    return;
  }
  if (robot.kind === "lunch") {
    if (method === "staple") jam(game, robot);
    else if (damage >= HEAVY_HIT) robot.stunTime = Math.max(robot.stunTime, LUNCH.finisherStun);
    return;
  }
  const isStaggered = damage >= 20 || game.random() < 0.25;
  if (!isStaggered || robot.kind === "plow") return;
  const stunTime = HEAVY.includes(robot.kind) ? 0.12 : 0.3;
  robot.stunTime = Math.max(robot.stunTime, stunTime);
  const willExplode = robot.kind === "sweeper" || robot.kind === "kettle";
  if (!willExplode) robot.windup = 0;
}

export function destroyRobot(game: Game, robot: Robot, method: HitMethod) {
  if (robot.kind === "dayshift") {
    fallDown(game, robot, method);
    return;
  }
  if (robot.kind === "lunch") {
    lunchFalls(game, robot, method);
    return;
  }
  if (robot.kind === "ice") {
    breakIce(game, robot);
    return;
  }
  if (robot.kind === "onhold") {
    hangUp(game, robot);
    return;
  }
  robot.health = 0;
  const isSilent = method === "backstab";
  game.kills++;
  if (isSilent) game.silentKills++;
  noteKill(game, method);
  /* Nothing is thrown away here. See archive.ts. */
  if (robot.kind !== "heap") game.broken[robot.kind] = (game.broken[robot.kind] ?? 0) + 1;
  const isOverVoid = isVoid(game.level, robot.x, robot.y);
  const withered = robot.kind === "root" ? { facing: robot.facing, isMirrored: robot.id % 2 === 1 } : undefined;
  if (withered) game.events.push({ type: "rootFalls", x: robot.x, y: robot.y });
  const look = robot.kind === "copy" ? robot.look : undefined;
  if (!isOverVoid) game.wrecks.push({ x: robot.x, y: robot.y, kind: robot.kind, look, withered });
  game.events.push({
    type: "robotKilled",
    x: robot.x,
    y: robot.y,
    height: middleHeight(robot),
    kind: robot.kind,
    method,
  });
  if (robot.kind === "echo") dropYesterdaysThings(game, robot);
  else dropLoot(game, robot);
  if (robot.kind === "sweeper" && !isSilent) explode(game, robotCentre(robot), 1.5, 24);
  if (robot.kind === "kettle" && !isSilent) boilOver(game, robot, false);
}

/* ---------- the Night Shift ---------- */

export function removeNightShift(game: Game, robot: Robot, secondsAway: number) {
  robot.health = 0;
  game.nightShiftArrivesAt = game.time + secondsAway;
}

/* It can't be broken. Heavy weapons hold it up for a moment, and sudo sends it away. */
function hitNightShift(game: Game, robot: Robot, method: HitMethod) {
  game.events.push({ type: "clang", ...robotCentre(robot) });
  if (method === "sudo") {
    removeNightShift(game, robot, NIGHT_SHIFT.backAfterSudo);
    game.events.push({ type: "nightShiftLeaves", x: robot.x, y: robot.y });
    return;
  }
  const stunTime = NIGHT_SHIFT_STUNNERS.includes(method) ? 2.5 : 0.8;
  robot.stunTime = Math.max(robot.stunTime, stunTime);
}

/* ---------- NEXUS ---------- */

/* At the end he lies down instead of dying, so the player can choose what happens to him. */
/* ---------- explosions and doors ---------- */

const EXPLOSION_TO_ROBOTS = 1.6;

const TO_EACH_OTHER = 1.2;

export function explode(
  game: Game,
  centre: Point3,
  radius: number,
  damage: number,
  hurtsPlayer = false,
  killer = "a robot vacuum with a knife taped to it",
) {
  const { x, y, z } = centre;
  game.events.push({ type: "explosion", x, y, z, radius });
  makeNoise(game, centre, LOUDNESS.explosion);

  const reach = radius + 0.2;
  const isInBlast = (target: Point3) => {
    const place = placeSeenFrom(game.level, centre, target);
    const distance = Math.hypot(distanceBetween(centre, place), target.z - centre.z);
    return distance < reach && hasLineOfSight(game.level, centre, target);
  };
  breakCamerasNear(game, centre, reach, "explosion");
  /* On the first floors the player gets more than everybody else. */
  const toRobots = hurtsPlayer ? (damage / damageMultiplier(game)) * TO_EACH_OTHER : damage;

  for (const robot of [...game.robots]) {
    if (robot.health > 0 && isInBlast(robotCentre(robot))) {
      damageRobot(game, robot, toRobots * EXPLOSION_TO_ROBOTS, "explosion", centre, 5);
    }
  }
  if (hurtsPlayer && isInBlast(chestOf(game.player))) {
    const place = placeSeenFrom(game.level, centre, game.player);
    const falloff = 1 - (distanceBetween(centre, place) / reach) * 0.5;
    damagePlayer(game, Math.round(damage * falloff), centre, killer);
  }
  hurtInternNear(game, centre, reach, INTERN.hurtByBlast);
  breakDoorsAround(game, centre, radius);
}

function breakDoorsAround(game: Game, centre: Point, radius: number) {
  for (let y = Math.floor(centre.y - radius); y <= centre.y + radius; y++) {
    for (let x = Math.floor(centre.x - radius); x <= centre.x + radius; x++) {
      const tileCentre = { x: x + 0.5, y: y + 0.5 };
      if (distanceBetween(centre, tileCentre) < radius + 0.6) breakDoor(game, x, y);
    }
  }
}

/* Does nothing if there is no door on that tile. */
export function breakDoor(game: Game, tileX: number, tileY: number) {
  if (tileAt(game.level, tileX, tileY) !== "D") return;
  setTile(game.level, tileX, tileY, ".");
  game.stepsUpdatedAt = -Infinity;

  const centre = { x: tileX + 0.5, y: tileY + 0.5 };
  game.events.push({ type: "doorBroken", ...centre });
  makeNoise(game, centre, LOUDNESS.door);
}

/* ---------- the player ---------- */

export function damagePlayer(game: Game, baseDamage: number, source: Point, killer: string) {
  const { player } = game;
  if (game.status !== "playing") return;

  const hasVest = player.upgrades.includes("vest");
  const damage = damageOnDayOff(game, hasVest ? Math.ceil(baseDamage * 0.8) : baseDamage);
  if (damage <= 0) return;
  const absorbed = Math.min(player.plate, Math.ceil(damage * PLATE_ABSORBS));
  player.plate -= absorbed;
  player.health -= damage - absorbed;
  game.damageTaken += damage;
  game.pulledFor = 0;
  leaveLocker(game);
  hurtTorch(game);
  const place = placeSeenFrom(game.level, player, source);
  game.events.push({
    type: "playerHurt",
    damage,
    fromAngle: normalizeAngle(angleTo(player, place) - player.angle),
    by: killer,
  });

  if (player.health <= 0) killPlayer(game, source, killer);
}

/* Whatever the player's health was. */
export function killPlayer(game: Game, source: Point, killer: string) {
  if (catchPlayer(game)) return;
  game.player.health = 0;
  game.status = "dead";
  game.killer = killer;
  startDying(game, source);
  game.events.push({ type: "playerDied", killer });
}

export function pushPlayer(game: Game, angle: number, strength: number) {
  game.player.speedX += Math.cos(angle) * strength;
  game.player.speedY += Math.sin(angle) * strength;
}
