/* The two building blocks of every sound in LEGALLY DISTINCT.exe: tones and filtered noise. */

import { isMuted } from "@/lib/sfx";

const MASTER_VOLUME = 0.55;
const SILENCE = 0.0001;

export interface SoundPosition {
  /* 1 is right next to the player, 0 is out of earshot. */
  volume: number;
  /* -1 is left, 1 is right. */
  pan: number;
}

export const CENTRED: SoundPosition = { volume: 1, pan: 0 };

export function softer({ volume, pan }: SoundPosition, share: number): SoundPosition {
  return { volume: volume * share, pan };
}

interface SoundOptions extends Partial<SoundPosition> {
  from: number;
  /* The pitch slides to this frequency. Stays the same if left out. */
  to?: number;
  duration: number;
  /* Seconds until it starts. */
  delay?: number;
  /* Seconds until it's as loud as it gets. Without it, it starts with a knock. */
  attack?: number;
}

export interface ToneOptions extends SoundOptions {
  wave?: OscillatorType;
}

export interface NoiseOptions extends SoundOptions {
  filter?: BiquadFilterType;
  sharpness?: number;
}

interface Audio {
  context: AudioContext;
  output: AudioNode;
  noise: AudioBuffer;
}

let audio: Audio | null = null;

function createAudio(): Audio {
  const context = new AudioContext();
  const output = context.createGain();
  output.gain.value = MASTER_VOLUME;
  /* Keeps many sounds at once from getting too loud. */
  const compressor = context.createDynamicsCompressor();
  output.connect(compressor).connect(context.destination);

  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
  return { context, output, noise };
}

/* Null when the sound is off, or when the browser has no Web Audio. */
export function getAudio(): Audio | null {
  if (isMuted()) return null;
  try {
    audio ??= createAudio();
    if (audio.context.state === "suspended") void audio.context.resume();
    return audio;
  } catch {
    return null;
  }
}

export function playTone(options: ToneOptions) {
  const current = getAudio();
  if (!current) return;
  const oscillator = current.context.createOscillator();
  oscillator.type = options.wave ?? "square";
  playSource(current, oscillator, oscillator.frequency, oscillator, options);
}

export function playNoise(options: NoiseOptions) {
  const current = getAudio();
  if (!current) return;
  const source = current.context.createBufferSource();
  source.buffer = current.noise;
  source.loop = true;
  const filter = current.context.createBiquadFilter();
  filter.type = options.filter ?? "lowpass";
  filter.Q.value = options.sharpness ?? 0.8;
  source.connect(filter);
  /* Every time another piece of the noise, or a row of short sounds would be the same one again and again. */
  playSource(current, source, filter.frequency, filter, options, (start) => source.start(start, Math.random()));
}

/* Slides the pitch, fades the sound out and sends it to the speakers. */
function playSource(
  { context, output }: Audio,
  source: AudioScheduledSourceNode,
  frequency: AudioParam,
  lastNode: AudioNode,
  options: SoundOptions,
  begin = (start: number) => source.start(start),
) {
  const { from, to = from, duration, volume = 1, pan = 0, delay = 0, attack = 0 } = options;
  if (volume <= SILENCE) return;
  const start = context.currentTime + delay;
  const end = start + duration;
  frequency.setValueAtTime(from, start);
  frequency.exponentialRampToValueAtTime(Math.max(20, to), end);

  const gain = context.createGain();
  gain.gain.setValueAtTime(attack > 0 ? SILENCE : volume, start);
  if (attack > 0) gain.gain.linearRampToValueAtTime(volume, start + Math.min(attack, duration * 0.9));
  gain.gain.exponentialRampToValueAtTime(SILENCE, end);
  const panner = context.createStereoPanner();
  panner.pan.value = pan;
  lastNode.connect(gain).connect(panner).connect(output);
  begin(start);
  source.stop(end);
}
