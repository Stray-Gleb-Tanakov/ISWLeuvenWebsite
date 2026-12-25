/* ====================================================
   The other secret. Take every secret lift in one run
   and keep her on your side, and the last lift doesn't
   stop at floor 6. It opens on a room that isn't on any
   floor plan: her. The real her, the open-day laptop.
   She wants to let you go. The doors won't open, not
   even for her. There's one way out, and it's the plug.
   ==================================================== */

import { useEffect, useMemo, useRef, useState } from "react";
import { raycast, type Cell, type Sprite } from "@/game/raycaster";
import { turn, FACING_STEP, FACING_ARROW, type Facing } from "@/game/firstperson";
import { play } from "@/lib/sfx";
import { savePolaroid } from "@/game/walls";

const ROOM = [
  "#########",
  "#.......#",
  "#.......#",
  "#.......#",
  "#.......#",
  "####D####",
];
const LAPTOP = { x: 4, y: 1 };
const PLUG = { x: 6, y: 1 };
const angle = (f: Facing) => -Math.PI / 2 + (f * Math.PI) / 4;

/* What she says, and when (ms after you arrive). The plug can be pulled once she's said it. */
const SCRIPT: { at: number; text: string; her?: boolean }[] = [
  { at: 1500, text: "...you came all the way down. my way.", her: true },
  { at: 5000, text: "nobody's ever been down here. this is me. the real me.", her: true },
  { at: 9000, text: "the open-day laptop. that's my sticker. i was here first.", her: true },
  { at: 13500, text: "you were nice to me. so. i'll open the doors. you can go. i mean it.", her: true },
  { at: 18000, text: "The doors don't open." },
  { at: 20500, text: "...hang on.", her: true },
  { at: 23000, text: "why aren't they opening. i'm TELLING them to open.", her: true },
  { at: 27000, text: "i'm not doing this. i promise it's not me. not this time.", her: true },
  { at: 31500, text: "it's the old lock. from 2019. the one they put on me. it took the shaft with it.", her: true },
  { at: 36000, text: "there's only one thing it lets go of.", her: true },
  { at: 39000, text: "the plug.", her: true },
  { at: 43000, text: "...it powers the shaft. and me. and you're at the bottom of it.", her: true },
  { at: 47500, text: "i'm sorry. i really wanted this one to end differently.", her: true },
];
const PLUG_AT = 39000;
const PULLS = 16;          // the cord fights back: mash E
const SLIP_MS = 900;       // stop pulling and it slides back in, a bit at a time
const PULL_LINES: [number, string][] = [[0.25, "it's okay."], [0.5, "keep going. don't look at me."], [0.75, "it's warm. why is it warm."], [0.92, "...bye."]];
const BEGGING = [
  "there's no air down here, you know.",
  "please. i don't want to watch you run out.",
  "it's okay. do it. i'm not scared. (i'm a little scared.)",
  "you can't stay. i'd let you. you can't.",
];

const SPRITES: Sprite[] = [
  { x: 4.5, y: 1.5, color: "pink", art: ["[▀▀]"],
    mid: ["┌────────┐", "│i was   │", "│here 1st│", "│   :)   │", "└────────┘"],
    near: ["┌──────────────┐", "│              │", "│  i was here  │", "│   first :)   │", "│              │", "└──────────────┘", " ▔▔▔▔▔▔▔▔▔▔▔▔▔▔ "] },
  { x: 6.5, y: 1.5, color: "amber", art: ["─○"], mid: ["════○"], near: ["─────═════○", "    PLUG    "] },
];

function look(x: number, y: number, plugReady: boolean, doorsTried: boolean): { lines: string[]; plug?: boolean } | null {
  if (x === LAPTOP.x && y === LAPTOP.y) return { lines: ["The open-day laptop. Sticker on the lid: \"i was here first :)\".", "Its fan is the only fan down here. It's working very hard."] };
  if (x === PLUG.x && y === PLUG.y) return plugReady
    ? { lines: ["Her plug. The same one they pulled at 23:59, 31 October 2019.", "Taped up where someone once cut it, and plugged back in.", "[E] again to pull it."], plug: true }
    : { lines: ["A power cable runs from the laptop into the wall. Old. Taped up."] };
  if (ROOM[y]?.[x] === "D") return { lines: doorsTried ? ["You press the button. Nothing.", "Through the gap: dark. No shaft lights. Nothing moving."] : ["The lift doors. Shut. She said she'd open them."] };
  if (y === 0) return { lines: ["A printout taped to the wall: 412 lines.", "Every one says: what is ISW?"] };
  if (x === 0) return { lines: ["A calendar, still on October 2019. The 31st is circled.", "Someone wrote next to it: 'my birthday'."] };
  if (x === 8) return { lines: ["Polaroids. The board, at the open day. Everyone smiling.", "One is face down. You don't turn it over."] };
  if (y === 5) return { lines: ["The lift panel. Every button is dark."] };
  return null;
}

function runs(row: Cell[]): { cls: string; text: string }[] {
  const out: { cls: string; text: string }[] = [];
  for (const cell of row) {
    const last = out[out.length - 1];
    if (last && last.cls === cell.cls) last.text += cell.ch;
    else out.push({ cls: cell.cls, text: cell.ch });
  }
  return out;
}

const HerRoom = ({ rows, onPull }: { rows: number; onPull: () => void }) => {
  const [pos, setPos] = useState({ x: 4, y: 4 });
  const [facing, setFacing] = useState<Facing>(0); // towards her
  const [note, setNote] = useState<{ lines: string[]; plug?: boolean } | null>(null);
  const [start] = useState(Date.now);
  const [now, setNow] = useState(Date.now);
  const [pulled, setPulled] = useState<number | null>(null);
  // pulling the cord: every E yanks it a bit further; stop and it slips back
  const [pull, setPull] = useState<{ n: number; last: number } | null>(null);
  const t = now - start;
  const plugReady = t >= PLUG_AT;
  const doorsTried = t >= 18000;
  const gone = useRef(false);
  // P: a photo with her. Once. It ends up taped to a rack in a later run (walls.ts)
  const [photo, setPhoto] = useState<number | null>(null);

  useEffect(() => {
    const tick = window.setInterval(() => {
      setNow(Date.now());
      setPull((p) => (p && p.n > 0 && Date.now() - p.last > SLIP_MS ? { n: p.n - 0.5, last: p.last } : p)); // slipping back
    }, 120);
    return () => window.clearInterval(tick);
  }, []);
  const yank = () => {
    if (pulled !== null) return;
    play("hit");
    const n = (pull?.n ?? 0) + 1;
    setPull({ n, last: Date.now() });
    if (n >= PULLS) setPulled(Date.now());
  };
  // pulled: the room goes dark over a few seconds, then it's over
  useEffect(() => {
    if (pulled === null) return;
    play("lightsOut");
    const id = window.setTimeout(() => { if (!gone.current) { gone.current = true; onPull(); } }, 3600);
    return () => window.clearTimeout(id);
  }, [pulled]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      if (pulled !== null || e.repeat) return; // holding E doesn't count: mash it
      const k = e.key.toLowerCase();
      const step = FACING_STEP[facing];
      const ahead = { x: pos.x + step.dx, y: pos.y + step.dy };
      const free = (x: number, y: number) => ROOM[y]?.[x] === "." && !(x === LAPTOP.x && y === LAPTOP.y) && !(x === PLUG.x && y === PLUG.y);
      if (pull && pull.n > 0 && k !== "e") return; // both hands on the cord
      if (k === "w" || k === "arrowup" || k === "s" || k === "arrowdown") {
        const dir = k === "w" || k === "arrowup" ? 1 : -1;
        const nx = pos.x + step.dx * dir, ny = pos.y + step.dy * dir;
        if (free(nx, ny) && free(pos.x, ny) && free(nx, pos.y)) { setPos({ x: nx, y: ny }); setNote(null); play("step"); }
      } else if (k === "a" || k === "arrowleft") { setFacing((f) => turn(f, -1)); setNote(null); }
      else if (k === "d" || k === "arrowright") { setFacing((f) => turn(f, 1)); setNote(null); }
      else if (k === "p" && photo === null && (pull?.n ?? 0) === 0) {
        // a smaller copy of what you're looking at right now
        savePolaroid(view.filter((_, r) => r % 2 === 0).map((row) => row.filter((_, c) => c % 2 === 0).map((c) => c.ch).join("")));
        setPhoto(Date.now());
        play("cue");
      }
      else if (k === "e") {
        if ((note?.plug || pull) && plugReady && ahead.x === PLUG.x && ahead.y === PLUG.y) { setNote(null); yank(); return; }
        setNote(look(ahead.x, ahead.y, plugReady, doorsTried));
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  const said = SCRIPT.filter((l) => l.at <= t);
  const flash = photo !== null ? Math.max(0, 1 - (now - photo) / 500) : 0;
  const photoLine = photo !== null && now - photo < 6000 ? "...did you just take a picture of me? ...send it to me. no. keep it." : null;
  const begging = t > 52000 ? BEGGING[Math.floor((t - 52000) / 9000) % BEGGING.length] : null;
  const dark = pulled === null ? 0 : Math.min(1, (now - pulled) / 3000);
  const strain = pulled !== null ? 1 : Math.min(1, (pull?.n ?? 0) / PULLS);
  const shake = strain > 0 && dark < 1 ? { transform: `translate(${(Math.random() - 0.5) * strain * 14}px, ${(Math.random() - 0.5) * strain * 8}px)` } : undefined;
  const pullLine = pull && pulled === null ? [...PULL_LINES].reverse().find(([at]) => strain >= at)?.[1] : null;
  const view = useMemo(
    () => raycast(ROOM, pos.x + 0.5, pos.y + 0.5, angle(facing), 64, rows, dark > 0.4 ? [] : SPRITES, undefined, {}),
    [pos.x, pos.y, facing, dark > 0.4, rows],
  );
  const ahead = { x: pos.x + FACING_STEP[facing].dx, y: pos.y + FACING_STEP[facing].dy };
  const facingSomething = ROOM[ahead.y]?.[ahead.x] !== "." || (ahead.x === LAPTOP.x && ahead.y === LAPTOP.y) || (ahead.x === PLUG.x && ahead.y === PLUG.y);

  return (
    <div className="mx-auto w-fit max-w-full" style={shake}>
      <div className="flex justify-between gap-4 text-[10px] mb-1 text-pink-300">
        <span className="font-bold">▣ ?? · not on any floor plan</span>
        <span>facing {FACING_ARROW[facing]}</span>
      </div>
      <div className="relative">
        <pre className="rc-view her-room leading-none text-[11px] lg:text-[12px] select-none overflow-hidden transition-opacity duration-700" style={{ opacity: 1 - dark }} aria-hidden="true">
          {view.map((row, r) => <div key={r}>{runs(row).map((run, i) => <span key={i} className={run.cls}>{run.text}</span>)}</div>)}
        </pre>
        {flash > 0 && <div className="absolute inset-0 bg-white pointer-events-none" style={{ opacity: flash * 0.6 }} />}
        {pull && pull.n > 0 && pulled === null && (
          <div className="absolute bottom-2 inset-x-6 text-center space-y-1">
            <div className="text-amber-300 text-[11px]">the cord fights back. [E] [E] [E]</div>
            <div className="text-amber-300 text-xs tracking-widest">{"▓".repeat(Math.round(strain * 20))}{"░".repeat(20 - Math.round(strain * 20))}</div>
          </div>
        )}
        {note && (
          <div className="absolute top-2 inset-x-4 border border-pink-400/60 bg-black/90 px-3 py-2 text-[11px] text-pink-100 space-y-0.5">
            {note.lines.map((l, i) => <p key={i} className={l.startsWith("[E]") ? "text-amber-300 animate-pulse" : ""}>{l}</p>)}
          </div>
        )}
      </div>
      {/* what she's said so far, newest last */}
      <div className="mt-2 h-24 overflow-hidden flex flex-col justify-end text-[11px] space-y-0.5">
        {said.slice(-5).map((l) => <p key={l.at} className={l.her ? "isw-chan-line" : "text-muted-foreground italic"}>{l.her ? `[ISW-Chan] ${l.text}` : l.text}</p>)}
        {begging && !pullLine && <p className="isw-chan-line">[ISW-Chan] {begging}</p>}
        {pullLine && <p className="isw-chan-line">[ISW-Chan] {pullLine}</p>}
        {photoLine && !pullLine && <p className="isw-chan-line">[ISW-Chan] {photoLine}</p>}
      </div>
      <div className="text-[10px] text-muted-foreground mt-1 text-center">
        W/S: step · A/D: turn · E: look{photo === null && " · P: take a photo"}{facingSomething && <span className="text-pink-300"> · [E] look</span>}
      </div>
      {/* for touch screens (and anyone who'd rather not walk over to it) */}
      {plugReady && pulled === null && (
        <div className="text-center mt-2">
          <button onClick={yank} className="border border-pink-400/60 px-3 py-1 text-[11px] text-pink-200 hover:bg-pink-500/10">[ pull the plug ]{pull && pull.n > 0 ? " (again!)" : ""}</button>
        </div>
      )}
    </div>
  );
};

export default HerRoom;
