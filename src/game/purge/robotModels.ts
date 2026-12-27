/* Which 3D model belongs to a robot right now: how it stands, which of its lamps are on, and what it's doing with its
   arms. */

import { copyModel, lunchModel } from "./canteenModels";
import { INTERN } from "./config";
import { dayShiftNow } from "./dayShiftLook";
import { dialUpNow } from "./dialUpLook";
import { heapScale } from "./heap";
import { howAwake, thicknessOf } from "./iceWall";
import { isInHouse } from "./indoors";
import { isFlying, robotCentre } from "./robotBody";
import { moved, turned, type Model } from "./model";
import * as bosses from "./modelsBosses";
import { iceWall } from "./modelsIce";
import * as robots from "./modelsRobots";
import * as snow from "./modelsSnow";
import type { Color } from "./screen";
import { colorOf, lampOf, ROBOT_COLORS } from "./robotLooks";
import { isUnderSnow } from "./snowRobots";
import { isLitByTorch } from "./torch";
import type { Game, Heap, Intern, Robot } from "./types";
import { callerModel } from "./helpdeskModels";
import { rootModel } from "./rootModel";
import { houndModel } from "./houndModel";
import { howFarUp } from "./wayUp";

/* ---------- everybody else ---------- */

const STEP: Partial<Record<Robot["kind"], number>> = {
  crawler: 0.12,
  walker: 0.34,
  echo: 0.42,
  courier: 0.15,
  nexus: 0.62,
  kettle: 0.12,
  radiator: 0.3,
};

function lookOf(robot: Robot): robots.RobotLook {
  const { kind, age, walked, awareness, windup, stunTime, restTime, cooldown } = robot;
  const isBusy = windup > 0 || stunTime > 0;
  const isAtRest = awareness === "patrol" ? restTime > 0 : kind === "walker" && cooldown > 1.9;
  return {
    color: colorOf(robot),
    lamp: lampOf(robot),
    step: walked / (STEP[kind] ?? 0.3),
    isWalking: awareness !== "asleep" && !isBusy && !isAtRest,
    age,
  };
}

/* It only has to be glued together once. */
const heaps = new WeakMap<Heap, ReturnType<typeof bosses.heapParts>>();
/* So it's as wide as it needs to be to fill the way between two shelves. */
const HEAP_SIZE = 1.2;

/* It breathes. When it has collapsed it's only half as high. */
function heapModel(game: Game, heap: Heap, robot: Robot): Model {
  let parts = heaps.get(heap);
  if (!parts) {
    parts = bosses.heapParts(game.broken, game.levelSeed);
    heaps.set(heap, parts);
  }
  const isLying = heap.phase === "collapsed";
  const flat = isLying ? 0.55 : 1 + Math.sin(robot.age * 2.6) * 0.03;
  const lamp = robot.windup > 0 ? 1.5 : 0.55;
  return bosses.heap(parts, heapScale(heap) * HEAP_SIZE, flat, isLying ? 0 : lamp);
}

function augerModel(robot: Robot, look: robots.RobotLook): Model {
  if (!isUnderSnow(robot)) return snow.auger(look);
  return snow.snowHeap(robot.windup > 0 ? 1 + Math.sin(robot.age * 38) * 0.35 : 0);
}

function offMood({ stunTime, windup, actionTime }: Robot): "calm" | "stunned" | "striking" {
  if (stunTime > 0) return "stunned";
  return windup > 0 || actionTime > 0 ? "striking" : "calm";
}

function standing(game: Game, robot: Robot): Model {
  const look = lookOf(robot);
  const { kind, age, windup, awareness } = robot;
  switch (kind) {
    case "dayshift":
      return dayShiftNow(game, robot);
    case "lunch":
      return lunchModel(game, robot);
    case "root":
      return rootModel(game, robot);
    case "onhold":
      return callerModel(game, robot);
    case "copy":
      return copyModel(game, robot);
    case "ice":
      return iceWall({
        thickness: thicknessOf(robot),
        hasPlayerInside: game.isInTheIce,
        awake: howAwake(game),
        time: age,
      });
    case "sweeper":
      return robots.sweeper(look);
    case "mouse":
      return robots.mouse(look);
    case "crawler":
      return robots.crawler(look);
    case "drone":
      return robots.drone(look);
    case "walker":
      return robots.walker(look);
    case "printer":
      return robots.printer(look, robot.shotsLeft > 0);
    case "courier":
      return robots.courier(look);
    case "vending":
      return robots.vending(look, robot.shotsLeft > 0);
    case "firewall":
      return robots.firewall(look, robot.shield > 0);
    case "projector":
      return robots.projector(look);
    case "night":
      return robots.nightShift(look.color, age, !robot.frozen, false);
    case "echo":
      return robots.echo(look, windup > 0);
    case "nexus":
      return houndModel(game, robot);
    case "dialup":
      return dialUpNow(robot, howFarUp(game, robot));
    case "off":
      return bosses.off(offMood(robot), look.lamp, age);
    case "roof":
      return bosses.technicianLeg(look.color, look.lamp);
    case "heap":
      return game.heap ? heapModel(game, game.heap, robot) : { parts: [] };
    case "auger":
      return augerModel(robot, look);
    case "plow":
      return snow.plow(look);
    case "caller":
      return snow.caller(look);
    case "kettle":
      return snow.kettle(look, windup > 0);
    case "radiator":
      return awareness === "asleep" ? snow.sleepingRadiator() : snow.walkingRadiator(look, windup > 0);
  }
}

/* Some of them can't be seen at the moment. */
export function isHidden(game: Game, robot: Robot): boolean {
  /* OFF isn't there when there is light on it. */
  if (robot.kind === "off") return isLitByTorch(game, robotCentre(robot));
  if (robot.kind === "roof") return robot.z > 0;
  /* As long as it's asleep it hangs on the wall, see wallFurniture.ts. */
  return robot.kind === "radiator" && robot.awareness === "asleep" && isInHouse(game);
}

/* Their pictures already show them on their way up. */
const GETS_UP_BY_ITSELF: Robot["kind"][] = ["dayshift", "dialup"];

export function robotModel(game: Game, robot: Robot): Model {
  const model = standing(game, robot);
  if (isFlying(robot)) return { ...model, parts: moved(model.parts, [0, 0, Math.sin(robot.age * 2.4) * 0.05]) };
  /* A wreck that gets up on the way back to the first floor. */
  const up = GETS_UP_BY_ITSELF.includes(robot.kind) ? 1 : howFarUp(game, robot);
  return up < 1 ? { ...model, parts: turned(model.parts, { roll: (1 - up) * 1.3 }) } : model;
}

export const technicianFace = ({ time }: Pick<Game, "time">): Model => bosses.technicianFace(time);

const INTERN_COLOR: Color = [92, 186, 196];

export function internModel(game: Game, { isMoving, swingTime, isDucking }: Intern): Model {
  const look = { color: INTERN_COLOR, lamp: 1, step: game.time * 7, isWalking: isMoving, age: game.time };
  return robots.intern(look, swingTime > 0, isDucking);
}

/* The one with the mug, when its shift is over. */
export function offDutyModel({ time }: Pick<Game, "time">): Model {
  return robots.nightShift(ROBOT_COLORS.night, time, false, true);
}

export const isInternHurt = (game: Game, { safeUntil, health }: Intern) => {
  return safeUntil - game.time > INTERN.safeTime - 0.15 && health < INTERN.health;
};
