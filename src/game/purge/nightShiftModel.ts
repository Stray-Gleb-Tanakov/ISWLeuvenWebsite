/* What the Night Shift looks like at this moment: in which position somebody finds it, and how its stripes and its
   eyes shine in the dark. */

import { bodyModel, type Balance } from "./bodyPictureView";
import { clamp } from "./bodyShapes";
import { TORCH } from "./config";
import { angleDifference, angleTo, distanceBetween } from "./geometry";
import { ball, type Model, type Part } from "./model";
import { nightShift } from "./modelsRobots";
import { nightEyes, nightShiftAlbum, numberOffDuty, numberOnDuty, offDutyAlbum } from "./nightShiftBody";
import type { OffDutyPoseId, OnDutyPoseId } from "./nightShiftPoses";
import { hasRealBody } from "./realBodies";
import { ROBOT_COLORS } from "./robotLooks";
import type { Color } from "./screen";
import { isTorchWorking } from "./torch";
import type { Game, Point, Robot } from "./types";

const SIZE = 1;
const STRIPES: Color = [196, 200, 194];
const EYES: Color = [255, 186, 66];
/* Brighter than anything else that the flashlight finds, most of all from far away. */
const SHINES_BACK = { close: 1.05, perTile: 0.38, most: 2.6 };
/* Where its shift is over there is always some light. */
const SHINES_OFF_DUTY = 0.5;
/* From far away the eyes would be too small to see. */
const EYE = { radius: 0.0072, perTile: 0.0021, largest: 0.021 };

/* ---------- light ---------- */

/* The stripes throw the light back to where it came from, from every distance. */
function shineOf(game: Game, place: Point): number {
  const { player } = game;
  if (!isTorchWorking(game)) return 0;
  const beside = Math.abs(angleDifference(angleTo(player, place), player.angle));
  const { close, perTile, most } = SHINES_BACK;
  const brightness = Math.min(most, close + distanceBetween(player, place) * perTile);
  return clamp((1 - beside / TORCH.beamAngle) * 1.8, 0, 1) * brightness;
}

function eyesOf(id: OnDutyPoseId | OffDutyPoseId, away: number, glow: number): Part[] {
  const radius = Math.min(EYE.largest, EYE.radius + away * EYE.perTile);
  return nightEyes(id).map((eye) => ball(eye, radius, EYES, { glow }));
}

const isOffDuty = (id: OnDutyPoseId | OffDutyPoseId): id is OffDutyPoseId => numberOffDuty(id as OffDutyPoseId) >= 0;

function modelIn(game: Game, place: Point, id: OnDutyPoseId | OffDutyPoseId, balance: Balance): Model {
  const isResting = isOffDuty(id);
  const body = bodyModel({
    album: isResting ? offDutyAlbum : nightShiftAlbum,
    pose: isResting ? numberOffDuty(id) : numberOnDuty(id),
    size: SIZE,
    dyes: { lining: STRIPES },
    glows: { lining: Math.max(isResting ? SHINES_OFF_DUTY : 0, shineOf(game, place)) },
    balance,
  });
  const away = distanceBetween(game.player, place);
  return { ...body, parts: eyesOf(id, away, isResting ? 0.6 : 0.95) };
}

/* ---------- on duty ---------- */

/* Tiles per step, and what can be seen in between. */
const STEP = 0.36;
const WALKING: OnDutyPoseId[] = ["walksLeft", "stands", "walksRight", "stands"];
/* The closer it gets, the higher its hands are. */
const BENDS_WITHIN = 1.15;
const REACHES_WITHIN = 2.3;
const RAISES_WITHIN = 4.2;

/* closeTo and walked stay the same while somebody looks, and so does this. */
export function positionOnDuty({ closeTo, walked }: Pick<Robot, "closeTo" | "walked">): OnDutyPoseId {
  if (closeTo < BENDS_WITHIN) return "bends";
  if (closeTo < REACHES_WITHIN) return "reaches";
  if (closeTo < RAISES_WITHIN) return "raises";
  return WALKING[Math.floor((walked / STEP) * 2) % WALKING.length];
}

/* It never stands quite the same way twice. */
const leanAfter = (walked: number): number => Math.sin(Math.floor((walked / STEP) * 2) * 2.4) * 0.035;

export function nightShiftNow(game: Game, robot: Robot): Model {
  const { age, frozen, stunTime, walked } = robot;
  if (!hasRealBody("nightShift")) return nightShift(ROBOT_COLORS.night, age, !frozen);
  /* Whoever hits it only makes it sway, like a post. */
  if (game.grab?.robotId === robot.id) return modelIn(game, robot, "grabs", { down: 0, tilt: 0 });
  const sways = Math.sin(stunTime * 9) * 0.05 * Math.min(1, stunTime);
  return modelIn(game, robot, positionOnDuty(robot), { down: 0, tilt: leanAfter(walked) + sways });
}

/* ---------- off duty ---------- */

const NOTICES_WITHIN = 3.2;

/* It breathes. */
const breathing = (time: number): Balance => ({ down: 0, tilt: Math.sin(time * 0.9) * 0.007 });

/* With the mug, wherever its shift is over. */
export function offDutyNow(game: Game, place: Point): Model {
  const { time, player } = game;
  const isNoticing = distanceBetween(player, place) < NOTICES_WITHIN;
  return modelIn(game, place, isNoticing ? "looksUp" : "holds", breathing(time));
}

/* It looks at whoever said hello, and then down for a moment. That's the whole conversation. */
const GREETING = { looks: 1.5, nods: 2.1, looksAgain: 3.4 };

function positionInBus({ time, busRide }: Game): OffDutyPoseId {
  const since = time - (busRide?.greetedAt ?? -Infinity);
  const isNodding = since >= GREETING.looks && since < GREETING.nods;
  if (isNodding) return "sits";
  if (since < GREETING.looksAgain) return "sitsGreeting";
  return Math.sin(time * 0.23) > 0.3 ? "sitsLooking" : "sits";
}

export const inBusNow = (game: Game, seat: Point): Model => {
  return modelIn(game, seat, positionInBus(game), breathing(game.time));
};
