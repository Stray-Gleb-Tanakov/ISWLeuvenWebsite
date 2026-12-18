/* ====================================================
   Security cameras (generated floors, regular game).
   One to three per floor, up in a room's corner, sweeping
   between three directions (a new one every few steps).
   Walk into what one sees without sneaking (sneaking:
   unless you're right under it) and the floor's alarm
   goes off: every enemy knows where you are. Walk up to
   one and inspect it (E) to yank its cable.
   ==================================================== */

import type { GameState } from "@/game/types";
import { roomsOn, GEN_W, GEN_H } from "@/game/mapgen";
import { FLOOR_MAPS } from "@/game/data";

export interface Camera { id: string; floor: number; x: number; y: number; dirs: number[] }

export const CAMERA_RANGE = 7;
export const SWEEP_STEPS = 4;    // it turns to its next direction every this many steps
export const ALARM_STEPS = 20;
const HALF_ANGLE = (40 * Math.PI) / 180;
const STEPS8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

const mix = (n: number) => { let h = n >>> 0; h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0; return (h ^ (h >>> 16)) >>> 0; };

const cache = new Map<string, Camera[]>();
/* where the cameras are on this floor (the same every time for a run) */
export function camerasOn(state: GameState, floor: number): Camera[] {
  const map = state.maps[floor];
  if (state.talk || map?.length !== GEN_H || map[0]?.length !== GEN_W) return [];
  const id = `${state.seed}|${floor}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const rooms = roomsOn(floor, state.seed, FLOOR_MAPS[floor])
    .filter((r) => !map.slice(r.y, r.y + r.h).some((row) => row.slice(r.x, r.x + r.w).includes("@"))); // not where you start
  const want = 1 + (mix(state.seed ^ (floor * 0x9e3779b1)) % 3);
  const out: Camera[] = [];
  const order = rooms.map((r, i) => ({ r, k: mix(state.seed ^ Math.imul(i + 1, 0x85ebca77) ^ floor) })).sort((a, b) => a.k - b.k);
  for (const { r, k } of order) {
    if (out.length >= want) break;
    // a corner of the room that's floor, looking into the room
    const corners = [
      { x: r.x, y: r.y, dirs: [2, 3, 4] }, { x: r.x + r.w - 1, y: r.y, dirs: [4, 5, 6] },
      { x: r.x, y: r.y + r.h - 1, dirs: [0, 1, 2] }, { x: r.x + r.w - 1, y: r.y + r.h - 1, dirs: [6, 7, 0] },
    ].filter((c) => map[c.y]?.[c.x] === ".");
    if (!corners.length) continue;
    const c = corners[k % corners.length];
    out.push({ id: `${floor}:${c.x},${c.y}`, floor, ...c });
  }
  cache.set(id, out);
  if (cache.size > 30) cache.delete(cache.keys().next().value!);
  return out;
}

export const cameraFacing = (cam: Camera, turn: number) => cam.dirs[Math.floor(turn / SWEEP_STEPS) % cam.dirs.length];
export const cameraOff = (state: GameState, cam: Camera) => (state.camerasOff ?? []).includes(cam.id);

/* nothing solid between the camera and that tile */
function clear(map: string[], ax: number, ay: number, bx: number, by: number): boolean {
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  for (let i = 1; i < n; i++) {
    const x = Math.round(ax + ((bx - ax) * i) / n), y = Math.round(ay + ((by - ay) * i) / n);
    const c = map[y]?.[x];
    if (c === undefined || c === "#" || c === "D" || c === "▓") return false;
  }
  return true;
}

/* does this camera see that tile right now? */
export function cameraSees(state: GameState, cam: Camera, x: number, y: number, turn = state.turnCount): boolean {
  if (cameraOff(state, cam)) return false;
  const dx = x - cam.x, dy = y - cam.y;
  const d = Math.hypot(dx, dy);
  if (d === 0) return true;
  if (d > CAMERA_RANGE) return false;
  const [fx, fy] = STEPS8[cameraFacing(cam, turn)];
  const cos = (dx * fx + dy * fy) / (d * Math.hypot(fx, fy));
  if (cos < Math.cos(HALF_ANGLE)) return false;
  return clear(state.maps[cam.floor], cam.x, cam.y, x, y);
}

/* the camera that has you in view (sneaking: only from right under it), if any */
export function spottedBy(state: GameState): Camera | null {
  const p = state.player;
  if (!p) return null;
  for (const cam of camerasOn(state, p.floor)) {
    if (p.stealthMode && Math.max(Math.abs(p.x - cam.x), Math.abs(p.y - cam.y)) > 1) continue;
    if (cameraSees(state, cam, p.x, p.y)) return cam;
  }
  return null;
}

/* after a step: a camera saw you, and the alarm isn't already going: set it off */
export function checkCameras(state: GameState): GameState {
  if (state.mode !== "EXPLORE" || !state.player) return state;
  const steps = state.floorSteps ?? 0;
  const e = state.floorEvent;
  const alarmOn = !!e && e.kind === "alarm" && e.started && e.floor === state.player.floor && steps < e.until;
  if (alarmOn || !spottedBy(state)) return state;
  return {
    ...state,
    floorEvent: { floor: state.player.floor, kind: "alarm", at: steps, until: steps + ALARM_STEPS, started: true },
    log: [...state.log, "", "📹 A camera in the corner whirs and turns to you. A red light.", `🚨 ALARM. Every enemy on this floor knows where you are. (${ALARM_STEPS} steps)`, "(Sneak past them next time, or pull their cable: E.)", ""].slice(-60),
  };
}

/* the camera on that tile, if there's a working one */
export function cameraAt(state: GameState, floor: number, x: number, y: number): Camera | null {
  return camerasOn(state, floor).find((c) => c.x === x && c.y === y && !cameraOff(state, c)) ?? null;
}
