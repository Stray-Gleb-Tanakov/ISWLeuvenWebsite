/* How the stuck lift hangs in its cable. It leans to the heavy side, swings a bit too far, and comes
   back. When it leans too far for too long, the brakes slip. */

import { damagePlayer } from "./damage";
import type { Game, Point, Prop, StuckLift } from "./types";
import { STUCK_LIFT as LIFT } from "./specialConfig";

const CENTRE = 2.5;
/* The can on the floor rolls between these walls. */
const CAN_RANGE = { from: 1.12, to: 3.88 };

export function swingLift(game: Game, lift: StuckLift, seconds: number) {
  const wanted = wantedLean(game, lift);
  lift.leanSpeedX += (wanted.x - lift.leanX) * LIFT.springiness * seconds;
  lift.leanSpeedY += (wanted.y - lift.leanY) * LIFT.springiness * seconds;
  const slowdown = Math.exp(-LIFT.damping * seconds);
  lift.leanSpeedX *= slowdown;
  lift.leanSpeedY *= slowdown;
  lift.leanX = limitLean(lift.leanX + lift.leanSpeedX * seconds);
  lift.leanY = limitLean(lift.leanY + lift.leanSpeedY * seconds);

  groan(game, lift);
  if (lift.phase === "visited") watchBalance(game, lift, wanted, seconds);
  rollCan(game, lift, seconds);
  slideDownFloor(game, lift, seconds);
}

const limitLean = (lean: number) => Math.max(-LIFT.maxLean, Math.min(LIFT.maxLean, lean));

/* Everybody in and on the lift pulls it to their side. */
function wantedLean({ player, robots }: Game, lift: StuckLift): Point {
  if (lift.phase === "falling") return { x: Math.sin(lift.time * 5) * 0.09, y: 0.05 };
  const lean = {
    x: (player.x - CENTRE) * LIFT.playerWeight,
    y: (player.y - CENTRE) * LIFT.playerWeight,
  };
  for (const robot of robots) {
    if (robot.kind !== "roof" || robot.health <= 0) continue;
    lean.x += (robot.x - CENTRE) * LIFT.technicianWeight;
    lean.y += (robot.y - CENTRE) * LIFT.technicianWeight;
  }
  return lean;
}

/* The faster it swings, the louder the cable complains. */
function groan(game: Game, lift: StuckLift) {
  const swing = Math.hypot(lift.leanSpeedX, lift.leanSpeedY);
  if (swing < LIFT.groanSpeed || game.time < lift.groansAt) return;
  lift.groansAt = game.time + LIFT.groanPause;
  game.events.push({ type: "liftGroans", strength: Math.min(1, swing / (LIFT.groanSpeed * 5)) });
}

function watchBalance(game: Game, lift: StuckLift, wanted: Point, seconds: number) {
  const isUnbalanced = Math.hypot(wanted.x, wanted.y) > LIFT.slipsAt;
  const wasSafe = lift.unbalancedFor < LIFT.slipWarning;
  lift.unbalancedFor = isUnbalanced ? lift.unbalancedFor + seconds : 0;
  if (wasSafe && lift.unbalancedFor >= LIFT.slipWarning) game.events.push({ type: "liftStrains" });
  if (lift.unbalancedFor < LIFT.slipAfter) return;
  lift.unbalancedFor = 0;
  lift.slips++;
  lift.travelled += 1.2;
  lift.leanSpeedX -= Math.sign(wanted.x) * LIFT.jolt;
  lift.leanSpeedY -= Math.sign(wanted.y) * LIFT.jolt;
  game.events.push({ type: "liftSlips" });
  damagePlayer(game, LIFT.slipDamage, game.player, "a lift with bad brakes");
}

/* An empty can on the floor always shows which way is down. */
function rollCan(game: Game, lift: StuckLift, seconds: number) {
  const can = game.props.find((prop) => prop.kind === "can");
  if (!can) return;
  const hitsX = rollAlong(can, "x", lift.leanX, seconds);
  const hitsY = rollAlong(can, "y", lift.leanY, seconds);
  if (hitsX || hitsY) game.events.push({ type: "canHits", x: can.x, y: can.y });
}

/* Returns true at the moment it reaches a wall. */
function rollAlong(can: Prop, axis: "x" | "y", lean: number, seconds: number): boolean {
  const before = can[axis];
  const isRolling = Math.abs(lean) > 0.006;
  const wanted = isRolling ? before + lean * LIFT.canSpeed * seconds : before;
  can[axis] = Math.max(CAN_RANGE.from, Math.min(CAN_RANGE.to, wanted));
  const isAtWall = can[axis] === CAN_RANGE.from || can[axis] === CAN_RANGE.to;
  return isAtWall && before !== can[axis];
}

/* The player slides a little too. */
function slideDownFloor({ player }: Game, lift: StuckLift, seconds: number) {
  if (!player.isOnGround) return;
  player.speedX += lift.leanX * LIFT.slidePull * seconds;
  player.speedY += lift.leanY * LIFT.slidePull * seconds;
}
