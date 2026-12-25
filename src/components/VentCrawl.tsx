/* ====================================================
   Crawling through a vent (walls.ts / engine OPEN_VENT).
   Takes the 3D view's place for a couple of seconds: the
   duct's ribs slide past towards you, the light at the
   end grows, and you drop out into the next room.
   Slow, steady motion, nothing flashes.
   ==================================================== */

import { useEffect, useState } from "react";

export const CRAWL_MS = 2600;
const W = 64;
const LINES = ["You squeeze into the duct.", "Dust. Cables. Something that used to be a sandwich.", "Light ahead.", "You drop out the other side."];

/* one frame: nested duct ribs at their depths, the light at the end */
export function crawlFrame(t: number, H = 20): string[] {
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill(" "));
  const cx = (W - 1) / 2, cy = (H - 1) / 2;
  const put = (x: number, y: number, ch: string) => { const xi = Math.round(x), yi = Math.round(y); if (xi >= 0 && yi >= 0 && xi < W && yi < H) g[yi][xi] = ch; };
  // the light at the end: grows as you get there
  const glow = 1 + t * 9;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x - cx) / 2.2, dy = y - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < glow) g[y][x] = d < glow * 0.5 ? "█" : d < glow * 0.8 ? "▓" : "░";
  }
  // ribs: square rings coming towards you (the phase moves them along)
  const phase = (t * 6) % 1;
  for (let k = 0; k < 7; k++) {
    const z = 0.6 + k + (1 - phase);
    const hw = 30 / z, hh = (H / 2 - 0.5) / z;
    if (hw < glow / 1.5) continue; // hidden in the light
    const shade = z < 2 ? "█" : z < 4 ? "▓" : "▒";
    for (let x = cx - hw; x <= cx + hw; x += 1) { put(x, cy - hh, shade); put(x, cy + hh, shade); }
    for (let y = cy - hh; y <= cy + hh; y += 0.5) { put(cx - hw, y, shade); put(cx + hw, y, shade); }
  }
  // the duct's edges, running to the middle
  for (let i = 0; i < 1; i += 0.04) {
    put(i * cx, i * cy, "╲"); put(W - 1 - i * cx, i * cy, "╱");
    put(i * cx, H - 1 - i * cy, "╱"); put(W - 1 - i * cx, H - 1 - i * cy, "╲");
  }
  return g.map((r) => r.join(""));
}

export default function VentCrawl({ onDone, rows }: { onDone: () => void; rows?: number }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = window.setInterval(() => {
      const p = (Date.now() - start) / CRAWL_MS;
      if (p >= 1) { window.clearInterval(id); onDone(); return; }
      setT(p);
    }, 70);
    return () => window.clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const line = LINES[Math.min(LINES.length - 1, Math.floor(t * LINES.length))];
  return (
    <div className="flex flex-col items-center" role="status" aria-label="Crawling through the vent">
      <pre className="rc-view leading-none text-[11px] lg:text-[12px] select-none overflow-hidden text-primary/80" aria-hidden="true">
        {crawlFrame(t, rows).join("\n")}
      </pre>
      <div className="text-[11px] text-muted-foreground mt-1">{line}</div>
    </div>
  );
}
