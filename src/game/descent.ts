/* ====================================================
   Going down a floor in the talk run: a few seconds of
   ASCII in the first-person view instead of a hard cut.
   The hatch on floor 1 is a ladder, floor 4's stairwell
   is stairs, everything else is a lift. Pure functions:
   give it a time, get a frame.
   ==================================================== */

export type DescentWay = "ladder" | "lift" | "stairs";

export const TITLE_AT = 2350;   // the climb itself
export const DESCENT_MS = 4300; // then the new floor's name, typed out and left up for a good while

/* How you get down TO each floor */
export const WAY_DOWN: Record<number, DescentWay> = { 1: "ladder", 2: "lift", 3: "lift", 4: "stairs", 5: "lift" };

const blank = (w: number, h: number) => Array.from({ length: h }, () => Array<string>(w).fill(" "));
const put = (g: string[][], x: number, y: number, s: string) => {
  [...s].forEach((c, i) => { if (g[y] && x + i >= 0 && x + i < g[y].length) g[y][x + i] = c; });
};
const center = (g: string[][], y: number, s: string) => put(g, Math.floor((g[0].length - s.length) / 2), y, s);

/* Hand over hand down a shaft: the rungs move up, you move down */
function ladder(g: string[][], t: number, from: number, to: number) {
  const w = g[0].length, h = g.length;
  const half = Math.min(9, Math.floor(w / 4));
  const left = Math.floor(w / 2) - half, right = Math.floor(w / 2) + half;
  const scroll = Math.floor(t / 90);
  for (let y = 0; y < h; y++) {
    put(g, left - 2, y, "▓▒"); put(g, right + 1, y, "▒▓");
    put(g, left, y, "║"); put(g, right, y, "║");
    if ((y + scroll) % 3 === 0) put(g, left + 1, y, "═".repeat(right - left - 1));
  }
  // frost creeps in on the way to the lab
  if (to === 1) for (let y = 0; y < h; y++) if ((y * 7 + scroll) % 5 === 0) put(g, left - 4, y, "*");
  const depth = Math.min(1, t / TITLE_AT);
  center(g, h - 1, ` B${from + 1} ${"▼".repeat(1 + Math.floor(depth * 4))} B${to + 1} `);
}

/* Doors close, the car shudders, the number ticks over, doors open on dark */
function lift(g: string[][], t: number, from: number, to: number) {
  const w = g[0].length, h = g.length;
  const mid = Math.floor(w / 2);
  const close = Math.min(1, t / 500), open = Math.max(0, (t - 1800) / 450);
  const shut = Math.round((1 - Math.min(1, open)) * close * mid);
  const shake = t > 500 && t < 1800 ? (Math.floor(t / 70) % 2 ? 1 : 0) : 0;
  for (let y = 1; y < h; y++) {
    for (let x = 0; x < shut; x++) { put(g, x + shake, y, x === shut - 1 ? "▌" : "░"); put(g, w - 1 - x + shake, y, x === shut - 1 ? "▐" : "░"); }
  }
  const floor = t < 1150 ? from : to;
  put(g, 0, 0, "─".repeat(w));
  center(g, 0, `[ ${t > 500 && t < 1800 ? "▼" : " "} ${floor + 1} ]`);
}

/* Down the staff stairwell: steps scroll past diagonally */
function stairs(g: string[][], t: number, from: number, to: number) {
  const w = g[0].length, h = g.length;
  const scroll = Math.floor(t / 110);
  for (let y = 0; y < h - 1; y++) {
    const x = ((y * 4 - scroll * 4) % (w + 8) + (w + 8)) % (w + 8) - 4;
    put(g, x, y, "____|");
    if (y % 3 === 1) put(g, x + 6, y, ":)"); // a poster on every landing
  }
  center(g, h - 1, ` B${from + 1} → B${to + 1}  (almost there! :) `);
}

/* One frame of the trip down, `t` ms in. `title` is the new floor's name */
export function descentFrame(way: DescentWay, t: number, w: number, h: number, from: number, to: number, title: string): string[] {
  const g = blank(w, h);
  if (t >= TITLE_AT) {
    const line = "─".repeat(Math.min(w - 4, title.length + 4));
    const top = Math.floor(h / 2) - 1;
    center(g, top, line);
    center(g, top + 1, title.slice(0, Math.max(0, Math.floor((t - TITLE_AT) / 18))));
    center(g, top + 2, line);
    return g.map((r) => r.join(""));
  }
  (way === "ladder" ? ladder : way === "lift" ? lift : stairs)(g, t, from, to);
  return g.map((r) => r.join(""));
}
