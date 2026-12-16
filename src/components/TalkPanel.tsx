/* ====================================================
   Social Engineer view: first-person ASCII of the room,
   a portrait of whoever you're talking to, and a prompt
   where you type what you do or say.
   ==================================================== */

import { useEffect, useMemo, useRef, useState } from "react";
import type { GameState } from "@/game/types";
import { SCENES, NPCS, presentNpcs, catStep, CAT_TIMEOUT, TALK_FLOOR_TITLES, type Marker } from "@/game/talk";
import { descentFrame, DESCENT_MS, WAY_DOWN } from "@/game/descent";
import { raycast, type Cell } from "@/game/raycaster";
import { PORTRAITS } from "@/game/portraits";

interface TalkPanelProps {
  state: GameState;
  dispatch: React.Dispatch<any>;
  narrow: boolean;
}

// Frames of 400ms on their own timer: never more than 3 changes in any second,
// the safe limit for flashing content (WCAG 2.3.1)
const GLITCH_FRAME_MS = 400;
const GLITCH_FRAMES = ["isw_chan_glitch", "isw_chan_sad_a", "isw_chan_glitch", "isw_chan_sad_b", "isw_chan_sad_a", "isw_chan_glitch", "isw_chan_sad_b"];


/* A whiteboard: wide like a real one, notes in two columns (one on a phone), marker colours, a tray, legs */
const MARKER_CLS: Record<Marker, string> = { black: "text-zinc-100", blue: "text-sky-400", red: "text-red-400", green: "text-green-400" };
type Seg = { text: string; cls: string };
function wrap(t: string, w: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of t.split(" ")) {
    if (line && (line + " " + word).length > w) { out.push(line); line = "  " + word; }
    else line = line ? line + " " + word : word;
  }
  return [...out, line];
}
function drawBoard(board: { title: string; lines: [Marker, string][] }, width: number): Seg[][] {
  const inner = width - 4;
  const frame = "text-zinc-400";
  const cols = width >= 60 ? 2 : 1;
  const gap = 3;
  const colW = Math.floor((inner - gap * (cols - 1)) / cols);
  // every note wrapped to its column, then split down the middle like a newspaper
  const notes = board.lines.map(([m, t]) => wrap(t, colW).map((piece) => ({ text: piece.padEnd(colW), cls: MARKER_CLS[m] })));
  const total = notes.reduce((n, lines) => n + lines.length, 0);
  const columns: Seg[][] = [[], []];
  let height = 0;
  for (const note of notes) {
    const c = cols === 2 && height >= total / 2 ? 1 : 0;
    columns[c].push(...note);
    if (c === 0) height += note.length;
  }
  const rows = Math.max(columns[0].length, columns[1].length);
  const empty = { text: " ".repeat(colW), cls: frame };
  const title = ` ${board.title} `;
  const out: Seg[][] = [
    [{ text: "╔═" + title + "═".repeat(Math.max(0, inner - title.length)) + "═╗", cls: frame }],
    [{ text: "║" + " ".repeat(inner + 2) + "║", cls: frame }],
  ];
  for (let r = 0; r < rows; r++) {
    const row: Seg[] = [{ text: "║ ", cls: frame }, columns[0][r] ?? empty];
    if (cols === 2) row.push({ text: " ".repeat(gap), cls: frame }, columns[1][r] ?? empty);
    const used = colW * cols + gap * (cols - 1);
    row.push({ text: " ".repeat(Math.max(0, inner - used)) + " ║", cls: frame });
    out.push(row);
  }
  out.push(
    [{ text: "║" + " ".repeat(inner + 2) + "║", cls: frame }],
    [{ text: "╚═", cls: frame }, { text: "[■■]", cls: MARKER_CLS.red }, { text: "[■■]", cls: MARKER_CLS.blue }, { text: "[■■]", cls: MARKER_CLS.green }, { text: "═".repeat(Math.max(0, inner - 12)) + "═╝", cls: frame }],
    [{ text: "   ║" + " ".repeat(Math.max(0, inner - 4)) + "║", cls: frame }],
    [{ text: "  ═╩═" + " ".repeat(Math.max(0, inner - 6)) + "═╩═", cls: frame }],
  );
  return out;
}

/* Merge neighbouring cells with the same colour into one span */
function runs(row: Cell[]): { cls: string; text: string }[] {
  const out: { cls: string; text: string }[] = [];
  for (const cell of row) {
    const last = out[out.length - 1];
    if (last && last.cls === cell.cls) last.text += cell.ch;
    else out.push({ cls: cell.cls, text: cell.ch });
  }
  return out;
}

const TalkPanel = ({ state, dispatch, narrow }: TalkPanelProps) => {
  const [input, setInput] = useState("");
  const talk = state.talk!;
  const scene = SCENES[talk.scene];
  const width = narrow ? 34 : 56;
  const height = narrow ? 11 : 14;

  // No little figures: whoever (or whatever) is in the room is a small glowing marker in their colour,
  // and the "Here:" line under the view says who it is
  const markers = (scene.sprites?.(talk, state) ?? []).map((sp) => ({ ...sp, art: ["◆"] }));
  const markerKey = JSON.stringify(markers);
  const view = useMemo(
    () => raycast(state.maps[scene.floor], scene.view.x, scene.view.y, scene.view.angle, width, height, markers),
    [state.maps, scene, width, height, markerKey], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const npc = talk.npc ? NPCS[talk.npc] : null;
  // You're reading something drawable (the lab whiteboard): it fills the view until your next command
  const [shownScene, shownIndex] = talk.showing?.split(":") ?? [];
  const shownItem = shownScene ? SCENES[shownScene]?.read?.[Number(shownIndex)] : undefined;
  const board = shownItem?.board ?? null;
  const picture = shownItem?.art ?? null;

  // Down a floor: a few seconds of ladder / lift / stairs instead of a hard cut (click to skip)
  const floor = state.player?.floor ?? 0;
  const lastFloor = useRef(floor);
  const [descent, setDescent] = useState<{ from: number; to: number; at: number } | null>(null);
  const [descentNow, setDescentNow] = useState(0);
  useEffect(() => {
    const from = lastFloor.current;
    lastFloor.current = floor;
    if (floor <= from) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const at = Date.now() - (reduced ? DESCENT_MS - 650 : 0); // reduced motion: just the title card
    setDescent({ from, to: floor, at });
    setDescentNow(Date.now());
    const tick = window.setInterval(() => setDescentNow(Date.now()), 60);
    const stop = window.setTimeout(() => { window.clearInterval(tick); setDescent(null); }, at + DESCENT_MS - Date.now());
    return () => { window.clearInterval(tick); window.clearTimeout(stop); };
  }, [floor]);

  // Firewall's clock: redraw a few times a second, and tell the game when it runs out
  const cat = talk.cat;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!cat) return;
    const tick = window.setInterval(() => setNow(Date.now()), 100);
    const out = window.setTimeout(() => dispatch({ type: "TALK_INPUT", text: CAT_TIMEOUT }), Math.max(0, cat.deadline - Date.now()) + 50);
    return () => { window.clearInterval(tick); window.clearTimeout(out); };
  }, [cat?.deadline, cat?.step, dispatch]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = catStep(talk);
  const left = cat && step ? Math.max(0, cat.deadline - now) : 0;
  const suspicion = npc ? talk.suspicion[npc.id] ?? 0 : 0;
  const trust = npc ? talk.memory?.[npc.id]?.trust ?? 0 : 0;
  // You hurt ISW-Chan: for a moment her face cuts between her glitch and two things she'd rather you didn't see
  const glitchId = state.chanGlitch?.id ?? 0;
  const seenGlitch = useRef(glitchId);
  const [frameIndex, setFrameIndex] = useState(-1); // -1: not glitching
  useEffect(() => {
    if (glitchId === seenGlitch.current) return;
    seenGlitch.current = glitchId;
    setFrameIndex(0);
    const step = window.setInterval(() => setFrameIndex((i) => (i + 1 < GLITCH_FRAMES.length ? i + 1 : -1)), GLITCH_FRAME_MS);
    const stop = window.setTimeout(() => window.clearInterval(step), GLITCH_FRAME_MS * GLITCH_FRAMES.length + 50);
    return () => { window.clearInterval(step); window.clearTimeout(stop); };
  }, [glitchId]);
  const calm = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);
  const glitchFrame = frameIndex >= 0 && npc?.id === "isw" ? GLITCH_FRAMES[frameIndex] : null;
  const jitter = `translate(${((frameIndex * 37) % 9) - 4}px, ${((frameIndex * 13) % 5) - 2}px)`; // moves only when the frame changes

  // The portrait only shows while you're talking to someone; otherwise they're an emoticon in the room
  const portraitKey = glitchFrame ?? (npc ? (suspicion >= 60 && npc.angryPortrait ? npc.angryPortrait : npc.portrait) : null);
  const present = presentNpcs(state);

  // In a conversation their face fills the screen. ISW-Chan and the officer are ~70-column
  // conversions (square-ish cells like the originals); the hand-drawn ones are ~20 columns
  const big = portraitKey?.startsWith("isw_chan") || portraitKey?.startsWith("guard") || portraitKey === "ive" || portraitKey === "thomas" || portraitKey === "jonas" || portraitKey === "drone" || portraitKey === "agent" || portraitKey === "hydra" || portraitKey === "firewall" || portraitKey === "nexus";
  // the Leech-Bot's portrait is ~40 columns of hand-typed ASCII: in between
  const portraitSize = big ? "leading-none text-[6px] sm:text-[10px]"
    : portraitKey === "leech" || portraitKey === "process" ? "leading-tight text-[9px] sm:text-[14px]"
    : "leading-tight text-[13px] sm:text-[20px]";
  const PORTRAIT_COLORS: Record<string, string> = {
    firewall: "text-zinc-200", guard_angry: "text-red-400", guard: "text-sky-200", jonas: "text-amber-200", drone: "text-sky-300",
    sentinel: "text-lime-300", agent: "text-slate-200", hydra: "text-green-300",
    thomas: "text-amber-300", ive: "text-pink-200", nexus: "text-red-400", leech: "text-green-300", process: "text-pink-200",
  };
  const portraitColor = glitchFrame?.startsWith("isw_chan_sad") ? "text-red-200" : (portraitKey && PORTRAIT_COLORS[portraitKey]) ?? "text-pink-300";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    dispatch({ type: "TALK_INPUT", text: input });
    setInput("");
  };

  // In a conversation: a few openers (hints when you're stuck, never the answers), then bye
  const chips = cat ? []
    : npc
    ? [...(npc.starters ?? ["hi"]), "bye"]
    : ["look", ...present.map((p) => `talk to ${p.words[0]}`), ...scene.exits.map((x) => `go ${x.words[0]}`), "help"];

  return (
    <div className="border border-border bg-card p-3 font-mono text-xs space-y-2">
      <div className="flex justify-between gap-2">
        <span className="text-primary text-glow font-bold">▣ {descent && descentNow - descent.at < DESCENT_MS ? "▼ going down..." : scene.title}</span>
        {npc?.convinced && (
          <span className="flex gap-3">
            <span className="text-primary">trust {trust}%</span>
            <span className={suspicion >= 60 ? "text-destructive animate-pulse" : "text-amber-300"}>suspicion {suspicion}%</span>
          </span>
        )}
      </div>
      {board ? (
        <pre className="mx-auto w-fit leading-tight text-[9px] sm:text-[12px] select-none overflow-hidden" aria-label={board.title}>
          {drawBoard(board, narrow ? 34 : 92).map((row, r) => <div key={r}>{row.map((seg, i) => <span key={i} className={seg.cls}>{seg.text}</span>)}</div>)}
        </pre>
      ) : picture ? (
        <pre
          className={`mx-auto w-fit select-none overflow-hidden ${picture.cls} ${picture.small ? "leading-none text-[6px] sm:text-[10px]" : "leading-tight text-[9px] sm:text-[13px]"}`}
          aria-label="poster"
        >{picture.lines.join("\n")}</pre>
      ) : descent && descentNow - descent.at < DESCENT_MS ? (
        <pre
          className="mx-auto w-fit leading-none text-[10px] sm:text-[13px] select-none overflow-hidden text-primary cursor-pointer"
          onClick={() => setDescent(null)}
          title="click to skip"
          aria-label={`Going down to ${TALK_FLOOR_TITLES[descent.to]}`}
        >
          {descentFrame(WAY_DOWN[descent.to] ?? "lift", descentNow - descent.at, width, height, descent.from, descent.to, TALK_FLOOR_TITLES[descent.to] ?? "").join("\n")}
        </pre>
      ) : npc && portraitKey ? (
        /* Conversation: only their face, centred */
        <div className="flex flex-col items-center gap-2 py-2">
          <pre
            className={`${portraitColor} select-none ${portraitSize}`}
            style={glitchFrame && !calm ? { transform: jitter } : undefined}
            aria-label={npc.name}
          >{PORTRAITS[portraitKey].join("\n")}</pre>
          {npc.convinced && (
            <div className="w-full max-w-md space-y-1" aria-hidden="true">
              <div className="h-1.5 bg-border"><div className="h-full bg-primary transition-all" style={{ width: `${trust}%` }} /></div>
              <div className="h-1.5 bg-border"><div className="h-full bg-destructive transition-all" style={{ width: `${suspicion}%` }} /></div>
            </div>
          )}
        </div>
      ) : (
        <pre className="rc-view mx-auto w-fit leading-none text-[10px] sm:text-[13px] select-none overflow-hidden" aria-hidden="true">
          {view.map((row, r) => <div key={r}>{runs(row).map((run, i) => <span key={i} className={run.cls}>{run.text}</span>)}</div>)}
        </pre>
      )}
      {cat && step && (
        <div className="space-y-1 border border-red-500/60 p-2">
          <p className="text-red-300">{step.say} <span className="text-muted-foreground">({cat.misses}/3 misses)</span></p>
          <p className="text-lg sm:text-xl text-foreground">$ {step.cmd}</p>
          <div className="h-1.5 bg-border">
            <div className="h-full bg-red-500 transition-[width] duration-100" style={{ width: `${(left / (step.secs * 1000)) * 100}%` }} />
          </div>
        </div>
      )}
      {cat ? null : npc ? (
        <p className="text-pink-300">Talking to {npc.name}. Type anything.</p>
      ) : present.length > 0 && (
        <p className="text-muted-foreground">
          Here:{" "}
          {present.map((p, i) => (
            <span key={p.id}>{i > 0 && " · "}<span className="text-pink-300">{p.emote}</span> {p.name.split(" //")[0]}</span>
          ))}
          <span className="text-muted-foreground/60"> (talk to them)</span>
        </p>
      )}
      <form onSubmit={submit} className="flex gap-2">
        <span className="text-primary self-center">&gt;</span>
        <input
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={cat ? "type the command!" : npc ? "say something..." : "what do you do?"}
          aria-label={npc ? "What you say" : "What you do"}
          autoCorrect="off"
          spellCheck={false}
          className="flex-1 min-w-0 bg-background border border-border px-2 py-2 text-foreground focus:border-primary outline-none"
        />
        <button type="submit" className="border border-border px-3 hover:border-primary active:bg-primary/20 touch-manipulation">enter</button>
      </form>
      <div className="flex flex-wrap gap-1">
        {chips.map((c) => (
          <button key={c} onClick={() => dispatch({ type: "TALK_INPUT", text: c })} className="border border-border px-2 py-1 text-[10px] text-muted-foreground hover:border-primary hover:text-primary touch-manipulation">
            {c}
          </button>
        ))}
      </div>
    </div>
  );
};

export default TalkPanel;
