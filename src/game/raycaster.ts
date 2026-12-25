/* ====================================================
   First-person ASCII view of a floor map, like the
   ASCII Doom ports.
   - camera-plane raycasting (no fish-eye, no warping)
   - walls drawn with half blocks (▀ ▄ █) for double
     vertical resolution; distance and wall side become
     brightness levels (CSS classes), panel seams and
     corners get darker edges
   - floor with distance shading, faint ceiling
   - billboard sprites (NPCs, terminals, items) with a
     depth buffer, so walls hide them correctly
   ==================================================== */

import { FULL_LIGHT, lightLevel, type LightLevel } from "@/game/darkness";

export interface Sprite {
  x: number;
  y: number;
  art: string[];   // ' ' is transparent
  mid?: string[];  // bigger drawing for when it's a couple of tiles away
  near?: string[]; // and bigger still right in front of you
  glows?: boolean; // you can see it in the dark
  hangs?: boolean; // hangs from the top of the wall instead of standing on the floor
  color: "pink" | "amber" | "cyan" | "red" | "green" | "ghost" | "bone";
}

/* Beyond this distance a sprite shrinks to a single marker; scaling ASCII art just mangles it */
const SPRITE_ART_RANGE = 7;

export interface Cell {
  ch: string;
  cls: string;     // rc-* class, see game.css
}

const MAX_DIST = 18;
const RACK_DIST = 1.3; // closer than this (a wall you're standing against): you see the server rack itself
/* A monospace column is ~0.6em wide and a half-block row ~0.5em high */
const CELL_ASPECT = 0.6 / 0.5;

function wallShade(dist: number, side: number, edge: boolean): number {
  const base = dist < 2.5 ? 0 : dist < 5 ? 1 : dist < 9 ? 2 : 3;
  return Math.min(4, base + side + (edge ? 1 : 0));
}

/* Optional life: `time` makes the ceiling lights twinkle, `bob` nudges the horizon (a step) */
export interface RaycastExtras {
  time?: number; bob?: number;
  chanLamps?: boolean;   // the lamps glow her pink
  racks?: boolean;       // walls up close are server racks: rack units, LEDs, vents, drive bays
  marks?: Set<number>;   // wall tiles (y*1000+x) with something scribbled on them
  amber?: number;        // the one rack whose LEDs are all amber (the secret lift)
  shaft?: number;        // inside the lift: lights slide up past the gap in the doors (it's going down)
  falling?: number;      // the NEXUS fight, floor broken: every wall is the shaft rushing past
  worn?: Set<number>;    // her shrine's worn panel (y*1000+x): a different texture, same colour
  dark?: boolean;        // the lights are out: you see a few tiles around you; past that, only eyes
  darkR?: number;        // ...how far (default DARK_R); a power cut is darker still
  beacon?: number;       // one wall (y * 1000 + x) shows a small amber light even in the dark (the breaker)
  cyan?: Set<number>;    // a side job's hung racks: a steady cyan light
  watched?: Map<number, "danger" | "safe">; // floor tiles (y * 1000 + x) in a security camera's view: red ("safe": dimmer, you're sneaking)
  pink?: Set<number>;    // floor tiles in her room: pink light
  flashlight?: number;   // in the dark: how far your flashlight shines, in tiles (0: it's off)
}
const DARK_R = 3.2;

/* One cell of a rack face, up close. v: how far down the wall (0 top, 1 bottom); frac: across it. */
function rackCell(v: number, frac: number, mx: number, my: number, side: number, col: number, r: number, shade: number, extras: RaycastExtras): Cell | null {
  const tile = my * 1000 + mx;
  if (extras.marks?.has(tile) && frac > 0.28 && frac < 0.78 && v > 0.36 && v < 0.64) {
    return { ch: "~/\\_-~,"[(col + r * 3) % 7], cls: "rc-scribble" }; // chalk
  }
  const units = 7;
  const u = Math.floor(v * units), within = v * units - u;
  if (within < 0.13) return { ch: "─", cls: "rc-wall-4" };                       // gap between rack units
  if (frac > 0.1 && frac < 0.19) {                                                 // status LEDs down the left
    // each LED its own colour (mixed properly, so no ordinary rack ends up all amber like the lift)
    const h = (Math.imul(u + 1, 0x9e3779b1) ^ Math.imul(mx + 1, 73856093) ^ Math.imul(my + 1, 19349663) ^ Math.imul(side + 1, 83492791)) >>> 0;
    const colour = extras.amber === tile ? "amber" : h % 9 === 0 ? "amber" : h % 13 === 0 ? "red" : "green";
    const on = extras.time === undefined || (extras.time + h) % 4 !== 0;
    return on ? { ch: "▪", cls: `rc-led-${colour}` } : { ch: "·", cls: "rc-wall-4" };
  }
  if (frac > 0.25 && frac < 0.86) {
    if (u % 3 === 0) return { ch: "░", cls: `rc-wall-${Math.min(4, shade + 1)}` };   // vent grille
    if (u % 3 === 1) return { ch: col % 2 ? "□" : "▓", cls: `rc-wall-${shade}` };    // drive bays
  }
  return null;
}

export function raycast(
  map: string[], px: number, py: number, angle: number,
  width: number, height: number, sprites: Sprite[] = [], fov = 1.15, extras: RaycastExtras = {},
): Cell[][] {
  const out: Cell[][] = Array.from({ length: height }, () => Array.from({ length: width }, () => ({ ch: " ", cls: "rc-ceil" })));
  const solid = (x: number, y: number) => {
    const c = map[y]?.[x];
    return c === undefined || c === "#" || c === "D";
  };

  const dirX = Math.cos(angle), dirY = Math.sin(angle);
  const planeLen = Math.tan(fov / 2);
  const planeX = -dirY * planeLen, planeY = dirX * planeLen;
  const zBuffer = new Array<number>(width).fill(MAX_DIST);
  const sub = height * 2;            // half-block rows
  const horizon = sub / 2 + (extras.bob ?? 0);
  // projection scale in half rows: a wall 1 tile away is as tall as it is wide on screen
  const proj = (width * CELL_ASPECT) / (2 * planeLen);
  const hits: { cellX: number; cellY: number; dist: number }[] = [];

  // in the dark: how much light a cell gets. Without a flashlight value (the talk run, tests) it's a plain circle.
  const lightAt = (col: number, row: number, distance: number): LightLevel => {
    if (!extras.dark) return FULL_LIGHT;
    if (extras.flashlight === undefined) return distance > (extras.darkR ?? DARK_R) ? 0 : FULL_LIGHT;
    return lightLevel(col / (width - 1), row / (height - 1), distance, extras.flashlight);
  };
  const applyLight = (cell: Cell, level: LightLevel): Cell => {
    if (level === FULL_LIGHT) return cell;
    return level === 0 ? { ch: " ", cls: "rc-ceil" } : { ch: cell.ch, cls: `${cell.cls} rc-light-${level}` };
  };

  // ----- walls -----
  for (let col = 0; col < width; col++) {
    const camX = (2 * col) / (width - 1) - 1;
    const rdx = dirX + planeX * camX, rdy = dirY + planeY * camX;
    let mx = Math.floor(px), my = Math.floor(py);
    const ddx = Math.abs(1 / (rdx || 1e-9)), ddy = Math.abs(1 / (rdy || 1e-9));
    const stepX = rdx < 0 ? -1 : 1, stepY = rdy < 0 ? -1 : 1;
    let sdx = (rdx < 0 ? px - mx : mx + 1 - px) * ddx;
    let sdy = (rdy < 0 ? py - my : my + 1 - py) * ddy;
    let side = 0, dist = MAX_DIST, hit = false;
    for (let i = 0; i < 80 && !hit; i++) {
      if (sdx < sdy) { sdx += ddx; mx += stepX; side = 0; } else { sdy += ddy; my += stepY; side = 1; }
      if (solid(mx, my)) hit = true;
    }
    if (hit) dist = side === 0 ? sdx - ddx : sdy - ddy;
    zBuffer[col] = dist;
    hits.push({ cellX: mx, cellY: my, dist });

    // where on the wall face the ray landed: seams at tile borders read as panels
    const wallX = side === 0 ? py + dist * rdy : px + dist * rdx;
    const frac = wallX - Math.floor(wallX);
    const seam = frac < 0.06 || frac > 0.94;
    const door = map[my]?.[mx] === "D";
    // With time: about one wall face in three has a lamp panel that slowly glows up and fades again,
    // each on its own beat (a couple of seconds lit out of every ~5). Not the seams, so the panel reads as a panel.
    const lampSeed = ((mx * 73856093) ^ (my * 19349663) ^ (side * 83492791)) >>> 0;
    // the rack detail only shows when you're standing right against the wall; everywhere else, the lamps
    const close = !!extras.racks && dist < RACK_DIST;
    const liftRack = extras.amber === my * 1000 + mx; // her lift: its panel hums amber, always
    const hungRack = !!extras.cyan?.has(my * 1000 + mx); // a side job: reboot me
    const lit = extras.time !== undefined && (!extras.dark || hungRack) && hit && !seam && dist < 14 && !close
      && (liftRack || hungRack || (lampSeed % 3 === 0 && (extras.time + (lampSeed >> 3)) % 7 < 3));

    // a camera is looking at the floor in front of this wall: its red light also falls on the wall
    const tileBeforeWall = side === 0 ? my * 1000 + mx - stepX : (my - stepY) * 1000 + mx;
    const wallIsWatched = hit && !door ? extras.watched?.get(tileBeforeWall) : undefined;
    const wallIsPink = hit && !door && !!extras.pink?.has(tileBeforeWall);

    // wall span in half rows
    const lineH = hit ? proj / Math.max(dist, 0.2) : 0;
    const top = horizon - lineH / 2, bottom = horizon + lineH / 2;

    for (let r = 0; r < height; r++) {
      const upper = r * 2 + 0.5, lower = r * 2 + 1.5; // centres of the two halves
      const upWall = upper >= top && upper < bottom;
      const lowWall = lower >= top && lower < bottom;
      if (upWall || lowWall) {
        const ch = upWall && lowWall ? "█" : upWall ? "▀" : "▄";
        const shade = wallShade(dist, side, seam);
        out[r][col] = { ch, cls: door ? "rc-door" : lit ? (liftRack ? "rc-wall-lamp-amber" : hungRack ? "rc-wall-lamp-cyan" : extras.chanLamps ? "rc-wall-lamp-chan" : "rc-wall-lamp") : `rc-wall-${shade}` };
        // the worn panel: smoothed by somebody pushing it, a lot (no lamp, no rack: just worn)
        if (extras.worn?.has(my * 1000 + mx) && hit && (upWall || lowWall)) {
          out[r][col] = { ch: (r + col) % 3 === 0 ? "▒" : "▓", cls: `rc-wall-worn` };
        }
        // falling down the shaft: the walls are bands of light rushing upward
        if (extras.falling !== undefined && hit) {
          out[r][col] = (r + Math.floor(extras.falling)) % 4 === 0 ? { ch: "▀", cls: "rc-led-amber" } : { ch: "█", cls: `rc-wall-${Math.min(4, shade + 2)}` };
        }
        // the lift doors: through the gap down the middle, the shaft's lights slide past
        if (door && extras.shaft !== undefined && frac > 0.44 && frac < 0.56) {
          out[r][col] = (r + Math.floor(extras.shaft)) % 4 === 0 ? { ch: "█", cls: "rc-led-amber" } : { ch: "█", cls: "rc-wall-edge" };
        }
        // up close, a wall is a server rack
        if (close && hit && !door && !seam && upWall && lowWall) {
          const detail = rackCell((r * 2 + 1 - top) / (bottom - top), frac, mx, my, side, col, r, shade, extras);
          if (detail) out[r][col] = detail;
        }
        const glowsItself = lit && hungRack;
        if (!glowsItself) out[r][col] = applyLight(out[r][col], lightAt(col, r, dist));
        const heightOnWall = (bottom - (r * 2 + 1)) / lineH; // 0 at the floor, 1 at the ceiling
        if (wallIsPink) out[r][col] = { ch, cls: seam ? "rc-pink-seam" : "rc-pink-wall" };
        if (wallIsWatched && heightOnWall < 0.3) out[r][col] = { ch, cls: wallIsWatched === "danger" ? "rc-watched-wall" : "rc-watched-safe" };
        // the breaker: a small amber light on its wall, seen through any dark
        if (extras.beacon === my * 1000 + mx && hit && Math.abs(r * 2 + 1 - horizon) < 2.5 && !seam) out[r][col] = { ch: "■", cls: "rc-wall-lamp-amber" };
      } else if (upper >= bottom) {
        // floor: closer = denser
        const rowDist = proj / (2 * (upper - horizon) + 1e-6);
        const floorTile = Math.floor(py + rdy * rowDist) * 1000 + Math.floor(px + rdx * rowDist);
        const watched = extras.watched?.get(floorTile);
        if (watched) { // also in the dark: it's the camera's own light
          const isClose = rowDist < 4;
          const cls = watched === "safe" ? "rc-watched-safe" : isClose ? "rc-watched-near" : "rc-watched-far";
          out[r][col] = { ch: isClose ? "░" : "▒", cls };
          continue;
        }
        if (extras.pink?.has(floorTile)) {
          out[r][col] = { ch: "░", cls: "rc-pink-floor" };
          continue;
        }
        const f = rowDist < 2 ? 0 : rowDist < 4 ? 1 : rowDist < 8 ? 2 : 3;
        out[r][col] = applyLight({ ch: ["=", "-", "·", "."][f], cls: `rc-floor-${f}` }, lightAt(col, r, rowDist));
      } else if (!extras.dark && (col * 7 + r * 13) % 23 === 0 && (extras.time === undefined || (col * 3 + r + extras.time) % 5 !== 0)) {
        out[r][col] = { ch: "·", cls: "rc-ceil" }; // a few dim ceiling lights (with time: some blink off now and then)
      }
    }
  }

  // ----- corners: where the hit wall jumps, draw a dark edge -----
  for (let col = 1; col < width; col++) {
    const a = hits[col - 1], b = hits[col];
    const jump = Math.abs(a.dist - b.dist) > 0.6 || (a.cellX !== b.cellX && a.cellY !== b.cellY);
    if (!jump) continue;
    const near = a.dist < b.dist ? col - 1 : col;
    for (let r = 0; r < height; r++) {
      if (out[r][near].cls.startsWith("rc-wall")) out[r][near] = { ch: out[r][near].ch, cls: "rc-wall-edge" };
    }
  }

  // ----- sprites, far to near -----
  const invDet = 1 / (planeX * dirY - dirX * planeY);
  const sorted = [...sprites].sort((s1, s2) => (s2.x - px) ** 2 + (s2.y - py) ** 2 - ((s1.x - px) ** 2 + (s1.y - py) ** 2));
  for (const s of sorted) {
    const relX = s.x - px, relY = s.y - py;
    const tx = invDet * (dirY * relX - dirX * relY);
    const depth = invDet * (-planeY * relX + planeX * relY);
    if (depth <= 0.2) continue; // behind the camera
    const screenX = Math.round(((width - 1) / 2) * (1 + tx / depth));
    const bottomRow = Math.min(height - 1, Math.floor((horizon + proj / depth / 2) / 2)); // stands on the floor
    // far: a dot; then the small drawing; closer: the bigger ones, if it has them
    // in the dark: what your light hits, what glows by itself, and otherwise only a pair of eyes
    const isVisibleAnyway = s.hangs || s.glows;
    const level = isVisibleAnyway ? FULL_LIGHT : lightAt(Math.max(0, Math.min(width - 1, screenX)), Math.min(height - 1, Math.round(horizon / 2)), depth);
    if (level === 0 && s.color !== "red") continue;
    const topOfWall = Math.max(0, Math.floor((horizon - proj / depth / 2) / 2));
    const art = level === 0 ? ["• •"]
      : depth > SPRITE_ART_RANGE && !s.hangs ? ["•"] : depth > 3.2 ? s.art : depth > 1.7 ? s.mid ?? s.art : s.near ?? s.mid ?? s.art;
    const artW = Math.max(...art.map((l) => [...l].length));
    const solidInside = art === s.mid || art === s.near; // big drawings: the wall doesn't show through their gaps
    art.forEach((line, dy) => {
      const r = s.hangs ? topOfWall + dy : bottomRow - art.length + 1 + dy;
      if (r < 0 || r >= height) return;
      const chars = [...line];
      const first = chars.findIndex((ch) => ch !== " ");
      const last = chars.length - 1 - [...chars].reverse().findIndex((ch) => ch !== " ");
      chars.forEach((ch, dx) => {
        const c = screenX - Math.floor(artW / 2) + dx;
        if (c < 0 || c >= width || depth >= zBuffer[c]) return;
        if (ch !== " ") out[r][c] = applyLight({ ch, cls: `rc-sprite-${s.color}` }, level === 0 ? FULL_LIGHT : level);
        else if (solidInside && first >= 0 && dx > first && dx < last) out[r][c] = { ch: " ", cls: "rc-sprite-bg" };
      });
    });
  }
  return out;
}

/* Plain text version (tests, debugging) */
export function raycastText(...args: Parameters<typeof raycast>): string[] {
  return raycast(...args).map((row) => row.map((c) => c.ch).join(""));
}
