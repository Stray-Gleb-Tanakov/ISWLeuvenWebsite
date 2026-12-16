/* ====================================================
   The 'stay' ending of the Social Engineer run. It is not
   the good ending. The page goes fullscreen, her face
   grows until it is all you can see, then cuts to a
   beating heart: yours. Red at first, then pink and
   green creep through it until there is nothing left
   that isn't her. Any key at the very end lets you go.
   ==================================================== */

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PORTRAITS } from "@/game/portraits";
import { HEART, HEART_RAMP } from "@/game/heart";

const FACE_MS = 6500;   // her face grows
const CUT_MS = 400;     // black
const RED_MS = 3000;    // a few beats of your own heart first
const SPREAD_MS = 15000; // how long the takeover takes
const HEART_AT = FACE_MS + CUT_MS;
const SPREAD_AT = HEART_AT + RED_MS;
const DONE_AT = SPREAD_AT + SPREAD_MS;

const FACE_CAPTIONS: [number, string][] = [[1500, "stay."], [3000, "stay."], [4500, "you said you'd stay."], [5800, "so stay."]];
const END_LINES: [number, string][] = [[0, "there."], [1500, "now you can't leave."], [3000, "...you're welcome. :)"]];

const RED = ["#7f1d1d", "#991b1b", "#b91c1c", "#dc2626", "#ef4444"];
const PINK = ["#f9a8d4", "#f472b6", "#ec4899"];
const GREEN = ["#86efac", "#4ade80", "#22c55e"];

/* Stable per-cell noise */
const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/* When each cell gets taken over: spreads from where the vessels come in, with some randomness */
function spreadDelays(): number[][] {
  const seeds = [[31, 1], [47, 3], [20, 3], [8, 17]];
  const far = Math.hypot(32, 48);
  return HEART.map((row, y) => [...row].map((_, x) => {
    const d = Math.min(...seeds.map(([sx, sy]) => Math.hypot((x - sx) * 0.55, y - sy)));
    return (d / far) * SPREAD_MS * 0.85 + hash(x, y) * SPREAD_MS * 0.15;
  }));
}

interface Cell { ch: string; color: string }

function heartFrame(spread: number, delays: number[][]): Cell[][] {
  return HEART.map((row, y) => [...row].map((ch, x) => {
    const level = HEART_RAMP.indexOf(ch);
    if (level <= 0) return { ch, color: "transparent" };
    if (spread < delays[y][x]) return { ch, color: RED[Math.min(RED.length - 1, Math.floor(level / 2))] };
    const h = hash(y, x);
    if (h < 0.5) return { ch: h < 0.2 ? (h < 0.1 ? "0" : "1") : ch, color: GREEN[Math.floor(h * 6) % GREEN.length] };
    return { ch, color: PINK[Math.floor(h * 6) % PINK.length] };
  }));
}

/* Neighbouring cells with the same colour become one span */
function runs(row: Cell[]) {
  const out: Cell[] = [];
  for (const c of row) {
    const last = out[out.length - 1];
    if (last && last.color === c.color) last.ch += c.ch;
    else out.push({ ...c });
  }
  return out;
}

const StayEnding = ({ onDone }: { onDone: () => void }) => {
  const [t, setT] = useState(0);
  const start = useRef(performance.now());
  const root = useRef<HTMLDivElement>(null);
  const delays = useMemo(spreadDelays, []);
  const calm = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);

  // Fullscreen (allowed: the player just pressed Enter), and the clock
  useEffect(() => {
    document.documentElement.requestFullscreen?.().catch(() => { /* the overlay covers the window anyway */ });
    root.current?.focus();
    const id = window.setInterval(() => setT(performance.now() - start.current), 80);
    return () => window.clearInterval(id);
  }, []);

  const finished = t >= DONE_AT + 4500;
  const finish = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    onDone();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (finished || e.key === "Escape") finish();
  };

  const phase = t < FACE_MS ? "face" : t < HEART_AT ? "cut" : "heart";
  const spread = Math.max(0, t - SPREAD_AT);
  const frame = phase === "heart" ? heartFrame(spread, delays) : null;
  const taken = Math.min(1, spread / SPREAD_MS);
  // Her face: slow at first, then all at once
  // (she holds still for a moment, so you see it's her, then she comes closer, faster and faster)
  const grow = 1 + (calm ? 0 : Math.pow(Math.max(0, Math.min(1, (t - 1200) / (FACE_MS - 1200))), 3) * 12);
  const shake = !calm && t > 3500 && phase === "face" ? `translate(${(hash(t, 1) - 0.5) * 6}px, ${(hash(1, t) - 0.5) * 6}px)` : "";
  // Your heart beats faster as she takes it
  const beat = (1.1 - taken * 0.5).toFixed(2);
  const captionAt = phase === "face" ? FACE_CAPTIONS.filter(([at]) => t >= at).length - 1 : -1;
  const caption = captionAt >= 0 ? FACE_CAPTIONS[captionAt][1] : null;

  return createPortal(
    <div
      ref={root}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onClick={() => finished && finish()}
      className="fixed inset-0 z-[200] bg-black overflow-hidden flex items-center justify-center outline-none select-none font-mono"
      role="dialog"
      aria-label="ISW-Chan"
    >
      <style>{`
        @keyframes stay-beat { 0%,100% { transform: scale(1) } 12% { transform: scale(1.07) } 24% { transform: scale(1) } 36% { transform: scale(1.04) } }
        @keyframes stay-in { from { opacity: 0 } to { opacity: 1 } }
      `}</style>

      {phase === "face" && (
        <pre
          className="text-pink-300 leading-none"
          style={{ fontSize: "min(calc(100vh / 46), calc(100vw / 44))", transform: `${shake} scale(${grow})`, transformOrigin: "50% 42%" }}
        >
          {PORTRAITS.isw_chan.join("\n")}
        </pre>
      )}

      {frame && (
        <pre
          className="leading-none"
          style={{
            fontSize: "min(calc(100vh / 52), calc(100vw / 40))",
            animation: calm ? undefined : `stay-beat ${beat}s ease-in-out infinite`,
          }}
        >
          {frame.map((row, y) => (
            <div key={y}>{runs(row).map((r, i) => <span key={i} style={{ color: r.color }}>{r.ch}</span>)}</div>
          ))}
        </pre>
      )}

      {caption && (
        <p key={captionAt} className="absolute bottom-[8vh] inset-x-0 text-center text-pink-300 text-lg sm:text-2xl" style={{ animation: "stay-in .6s" }}>
          {caption}
        </p>
      )}

      {t >= DONE_AT && (
        <div className="absolute bottom-[6vh] inset-x-0 text-center space-y-1 text-sm sm:text-lg">
          {END_LINES.filter(([at]) => t >= DONE_AT + at).map(([, line]) => (
            <p key={line} className="text-pink-300" style={{ animation: "stay-in .8s" }}>[ISW-Chan] {line}</p>
          ))}
          {finished && <p className="text-muted-foreground text-xs pt-4 animate-pulse">(press any key)</p>}
        </div>
      )}
    </div>,
    document.body,
  );
};

export default StayEnding;
