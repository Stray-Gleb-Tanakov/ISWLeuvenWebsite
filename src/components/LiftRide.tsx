/* ====================================================
   Riding ISW-Chan's secret lift. You're in the car for a
   few seconds: the shaft's lights slide up past the gap
   in the doors, you can walk around (W/S, A/D) and look
   at things (E). Then a ding, and the doors open.
   If she's angry with you, it's a different ride.
   ==================================================== */

import { useEffect, useRef, useState } from "react";
import { raycast, type Cell, type Sprite } from "@/game/raycaster";
import { turn, FACING_STEP, FACING_ARROW, type Facing } from "@/game/firstperson";
import { play } from "@/lib/sfx";

export const RIDE_MS = 12000;
export const CRASH_MS = 5500;
export const DEEP_MS = 9000;    // the one that doesn't stop
const OPEN_MS = 2400;           // the doors open at the end (and sometimes she's outside)

const CAR = [
  "#######",
  "#.....#",
  "#.....#",
  "#.....#",
  "#.....#",
  "###D###",
  "##...##", // outside the doors
  "#######",
];
const OPEN_CAR = CAR.map((r) => r.replace("D", "."));

/* Her, outside the doors, waving. Not nicely. */
const WAVE: Sprite[] = [0, 1].map((f) => ({
  x: 3.5, y: 6.5, color: "pink" as const,
  art: [f ? "(▙▟)/" : "(▙▟)—"],
  mid: [" ▄▀▀▀▄  " + (f ? "/" : " "), "( ▙ ▟ )" + (f ? "/ " : "——"), "  \▽/   ", "  /█\   "],
  near: ["   ▄▀▀▀▀▀▄    " + (f ? " /" : "  "), "  █ ▙   ▟ █  " + (f ? " / " : "———"), "  █  ▽▽▽  █   ", "   ▀▄▄▄▄▄▀    ", "    /███\     ", "   / ███ \    "],
}));
const angle = (f: Facing) => -Math.PI / 2 + (f * Math.PI) / 4;

/* What's on each wall of the car */
function look(x: number, y: number, from: number, to: number): string[] | null {
  if (CAR[y]?.[x] === "D") return ["The doors. Through the gap down the middle, the shaft's lights slide upward.", "You're going down. Fast."];
  if (y === 5) return [
    "The button panel. B1 B2 B3 B4 B5 B6. Someone pressed all of them.",
    `Only one is lit: ▼ ${to + 1}. You were on ${from + 1}. You didn't press anything.`,
  ];
  if (y === 0) return ["A scratched mirror. In it, the car looks empty.", "Including you."];
  if (x === 0) return ["An EMERGENCY phone. You pick it up.", "Breathing. Then: \"hi :)\"", "Click."];
  if (x === 6) return ["CAPACITY: 8 PERSONS OR 1 NEXUS.", "Last inspected: never. Next inspection: also never.", "Under it, a heart sticker. It's warm."];
  return null;
}

const ITEMS: Sprite[] = [
  { x: 5.5, y: 1.5, art: ["[%]"], mid: ["┌───┐", "│ % │", "└───┘"], color: "amber" },          // a bag of crisps, half eaten
  { x: 1.5, y: 1.5, art: ["◆"], mid: [" ◆ ", "◆ ◆"], color: "pink" },                          // a sticker on the floor
];

function runs(row: Cell[]): { cls: string; text: string }[] {
  const out: { cls: string; text: string }[] = [];
  for (const cell of row) {
    const last = out[out.length - 1];
    if (last && last.cls === cell.cls) last.text += cell.ch;
    else out.push({ cls: cell.cls, text: cell.ch });
  }
  return out;
}

interface Props { rows: number; from: number; to: number; crash: boolean; deep?: boolean; onDone: () => void }

const LiftRide = ({ rows, from, to, crash, deep = false, onDone }: Props) => {
  const [wave] = useState(() => !crash && !deep && Math.random() < 0.35); // sometimes she's waiting for you
  const [pos, setPos] = useState({ x: 3, y: 2 });
  const [facing, setFacing] = useState<Facing>(4); // towards the doors
  const [note, setNote] = useState<string[] | null>(null);
  const [start] = useState(Date.now);
  const [now, setNow] = useState(Date.now);
  const t = now - start;
  const length = crash ? CRASH_MS : deep ? DEEP_MS : RIDE_MS + OPEN_MS;
  const open = !crash && !deep && t >= RIDE_MS; // ding: the doors open
  const done = useRef(false);

  const finish = () => { if (done.current) return; done.current = true; onDone(); };
  const dinged = useRef(false);
  useEffect(() => { if (open && !dinged.current) { dinged.current = true; play("cue"); if (wave) window.setTimeout(() => play("scream"), 500); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    play(crash ? "lightsOut" : "lift");
    const tick = window.setInterval(() => setNow(Date.now()), 90);
    const end = window.setTimeout(finish, length);
    return () => { window.clearInterval(tick); window.clearTimeout(end); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the car's own controls; the game underneath hears nothing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      e.preventDefault();
      e.stopPropagation();
      if (crash) return; // nothing you can do
      const step = FACING_STEP[facing];
      const walk = (dir: 1 | -1) => {
        const nx = pos.x + step.dx * dir, ny = pos.y + step.dy * dir;
        if (CAR[ny]?.[nx] === "." && CAR[pos.y]?.[nx] === "." && CAR[ny]?.[pos.x] === ".") { setPos({ x: nx, y: ny }); setNote(null); play("step"); }
      };
      if (k === "w" || k === "arrowup") walk(1);
      else if (k === "s" || k === "arrowdown") walk(-1);
      else if (k === "a" || k === "arrowleft") { setFacing((f) => turn(f, -1)); setNote(null); }
      else if (k === "d" || k === "arrowright") { setFacing((f) => turn(f, 1)); setNote(null); }
      else if (k === "e") {
        const at = { x: pos.x + step.dx, y: pos.y + step.dy };
        const seen = CAR[at.y]?.[at.x] !== "." ? look(at.x, at.y, from, to) : null;
        setNote(seen);
        if (seen && at.x === 0) play("scream"); // the phone
      } else if (k === "enter" && t > 2000) finish(); // impatient: skip the rest
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  // going down: the shaft's lights slide up. Falling: much faster, and the counter loses it
  const speed = crash ? Math.min(14, 2 + t / 300) : deep ? 2.2 + t / 1500 : 2.2;
  const view = raycast(open ? OPEN_CAR : CAR, pos.x + 0.5, pos.y + 0.5, angle(facing), 64, rows, open && wave ? [...ITEMS, WAVE[Math.floor(t / 350) % 2]] : ITEMS, undefined, {
    shaft: open ? undefined : (t / 90) * (speed / 2.2) * 0.6, racks: false, // no time: no wall lamps in here, just the car
  });
  const progress = Math.min(1, t / (deep ? DEEP_MS : crash ? CRASH_MS : RIDE_MS));
  const shown = crash ? from + 1 + Math.floor((t / 120) ** 1.3)
    : deep ? from + 1 + Math.floor((t / 1100) ** 1.15) // past 6, and on
    : from + 1 + Math.round(progress * (to - from));
  const facingRack = CAR[pos.y + FACING_STEP[facing].dy]?.[pos.x + FACING_STEP[facing].dx] !== ".";

  return (
    <div className={`mx-auto w-fit max-w-full ${crash && t > 1200 ? "fx-shake" : ""}`} style={crash && t > 1200 ? { animationIterationCount: "infinite" } : undefined}>
      <div className={`flex justify-between gap-4 text-[10px] mb-1 ${crash ? "text-red-400" : "text-amber-300"}`}>
        <span className="font-bold">■ SERVICE LIFT · {crash ? `▼▼▼ ${shown}${t > 3000 ? "??" : ""}` : deep ? (shown > 9 ? "▼ ??" : `▼ ${shown}`) : open ? `▼ ${to + 1} · ding` : `▼ ${shown}`}</span>
        <span>{crash ? "the cable sings" : deep ? (shown > 6 ? "the numbers run out" : "going down") : `${"■".repeat(Math.round(progress * 10))}${"□".repeat(10 - Math.round(progress * 10))}`} · facing {FACING_ARROW[facing]}</span>
      </div>
      <div className="relative">
        <pre className={`rc-view lift-car ${crash ? "lift-car-crash" : ""} leading-none text-[11px] lg:text-[12px] select-none overflow-hidden ${crash && t > CRASH_MS - 900 ? "opacity-0 transition-opacity duration-500" : ""}`} aria-hidden="true">
          {view.map((row, r) => <div key={r}>{runs(row).map((run, i) => <span key={i} className={run.cls}>{run.text}</span>)}</div>)}
        </pre>
        {note && (
          <div className="absolute top-2 inset-x-4 border border-amber-400/60 bg-black/90 px-3 py-2 text-[11px] text-amber-100 space-y-0.5">
            {note.map((l, i) => <p key={i}>{l}</p>)}
          </div>
        )}
        {crash && t > 2600 && <div className="absolute bottom-2 inset-x-0 text-center text-pink-300 text-[11px] isw-chan-line">[ISW-Chan] oops. my hand slipped.</div>}
        {open && wave && t > RIDE_MS + 400 && <div className="absolute bottom-2 inset-x-0 text-center text-pink-300 text-[11px] isw-chan-line">[ISW-Chan] hiiii :)</div>}
      </div>
      <div className="text-[10px] text-muted-foreground mt-1 text-center">
        {crash ? "..." : <>W/S: step · A/D: turn · E: look{facingRack && <span className="text-amber-300"> · [E] look at the wall</span>}{t > 2000 && " · Enter: skip the ride"}</>}
      </div>
    </div>
  );
};

export default LiftRide;
