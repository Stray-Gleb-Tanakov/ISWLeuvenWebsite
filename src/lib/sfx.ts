/* Tiny synthesized sound effects (Web Audio, no files). Muting is remembered per browser. */
import type { FxKind } from "@/game/types";

const MUTE_KEY = "isw-mute";
let ctx: AudioContext | null = null;

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // storage blocked: mute just won't be remembered
  }
}

/* [frequency Hz, duration s, wave] steps per effect */
const SOUNDS: Record<FxKind | "cue" | "warning" | "step" | "scream" | "lightsOut" | "slam" | "lift", [number, number, OscillatorType][]> = {
  hit: [[140, 0.08, "square"], [90, 0.1, "square"]],
  crit: [[660, 0.05, "square"], [990, 0.08, "square"]],
  perfect: [[880, 0.06, "triangle"], [1320, 0.1, "triangle"]],
  backfire: [[220, 0.08, "sawtooth"], [110, 0.2, "sawtooth"]],
  nuke: [[60, 0.4, "sawtooth"], [40, 0.6, "sawtooth"]],
  cue: [[1000, 0.05, "square"]],
  warning: [[440, 0.08, "square"], [0, 0.05, "square"], [440, 0.08, "square"]],
  // 3D view
  step: [[70, 0.03, "triangle"]],                                                       // a footstep
  scream: [[1800, 0.05, "sawtooth"], [2400, 0.05, "sawtooth"], [1600, 0.08, "sawtooth"], [300, 0.5, "sawtooth"]], // her, glitching out at you
  lightsOut: [[220, 0.15, "sine"], [110, 0.25, "sine"], [55, 0.9, "sawtooth"]],          // a boss: the power drops
  slam: [[90, 0.12, "square"], [45, 0.4, "sawtooth"]],                                   // the boss's name lands
  lift: [[180, 0.2, "sine"], [240, 0.2, "sine"], [320, 0.35, "sine"]],                   // the secret lift opens
};

export function play(kind: keyof typeof SOUNDS) {
  if (isMuted()) return;
  try {
    ctx ??= new AudioContext();
    let t = ctx.currentTime;
    for (const [freq, dur, type] of SOUNDS[kind]) {
      if (freq > 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur);
      }
      t += dur;
    }
  } catch {
    // no audio available: stay silent
  }
}

/* Her typing: soft key clicks, a few per line she says (longer lines, more clicks; capped). Quieter than
   the effects above, and each click a slightly different pitch so it sounds like keys, not a beep. */
export function typing(chars: number) {
  if (isMuted()) return;
  try {
    ctx ??= new AudioContext();
    const n = Math.max(3, Math.min(14, Math.round(chars / 4)));
    let t = ctx.currentTime;
    for (let i = 0; i < n; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = 1700 + Math.random() * 900;
      gain.gain.setValueAtTime(0.018, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.014);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.015);
      t += 0.035 + Math.random() * 0.035;
    }
  } catch {
    // no audio available: stay silent
  }
}

/* ----- Ambience: a quiet loop under each floor of the regular game -----
   Synthesized like the rest. Starts only after the player has pressed something (browsers
   don't allow sound before that), and stops when muted or when there's no run. */
let ambience: { floor: number; stop: () => void } | null = null;

function noiseSource(c: AudioContext): AudioBufferSourceNode {
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  return src;
}

export function setAmbience(floor: number | null) {
  if (ambience && ambience.floor === floor) return;
  ambience?.stop();
  ambience = null;
  if (floor === null || isMuted()) return;
  try {
    ctx ??= new AudioContext();
    const c = ctx;
    void c.resume();
    const master = c.createGain();
    master.gain.value = 0;
    master.gain.linearRampToValueAtTime(1, c.currentTime + 1.5); // fade in, no click
    master.connect(c.destination);
    const nodes: AudioScheduledSourceNode[] = [];
    const timers: number[] = [];

    const noise = (type: BiquadFilterType, freq: number, vol: number) => {
      const src = noiseSource(c), f = c.createBiquadFilter(), g = c.createGain();
      f.type = type; f.frequency.value = freq; g.gain.value = vol;
      src.connect(f).connect(g).connect(master); src.start(); nodes.push(src);
    };
    const hum = (freq: number, vol: number) => {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = freq; g.gain.value = vol;
      o.connect(g).connect(master); o.start(); nodes.push(o);
    };
    const blip = (freq: number, dur: number, vol: number, type: OscillatorType = "sine") => {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master); o.start(t); o.stop(t + dur);
    };

    switch (floor) {
      case 0: noise("lowpass", 400, 0.03); hum(60, 0.01); break;                       // Server Room: fans, mains hum
      case 1: noise("highpass", 3000, 0.006); hum(120, 0.004); break;                   // Research Lab: cryo hiss
      case 2: noise("lowpass", 250, 0.015); hum(50, 0.006); break;                      // Executive Suite: air conditioning
      case 3:                                                                           // Biotech Lab: something bubbles
        noise("lowpass", 300, 0.015);
        timers.push(window.setInterval(() => { if (Math.random() < 0.6) blip(300 + Math.random() * 400, 0.06, 0.012); }, 450));
        break;
      case 4: hum(110, 0.008); hum(110.7, 0.008); noise("lowpass", 600, 0.008); break; // Quantum Core: two tones, beating
      default:                                                                          // NEXUS Chamber: a heartbeat
        noise("lowpass", 150, 0.01);
        timers.push(window.setInterval(() => {
          blip(55, 0.12, 0.05, "triangle");
          window.setTimeout(() => blip(50, 0.12, 0.035, "triangle"), 220);
        }, 1100));
    }

    ambience = {
      floor,
      stop: () => {
        timers.forEach((t) => window.clearInterval(t));
        master.gain.cancelScheduledValues(c.currentTime);
        master.gain.setValueAtTime(master.gain.value, c.currentTime);
        master.gain.linearRampToValueAtTime(0, c.currentTime + 0.4);
        window.setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }); master.disconnect(); }, 500);
      },
    };
  } catch {
    // no audio available: stay silent
  }
}
