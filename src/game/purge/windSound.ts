/* The wind. One long piece of noise goes through four filters: a rumble, a hiss and two howls. The howls
   are very narrow filters that slide up and down, like wind around the corner of a building. */

import { getAudio } from "./audio";
import { draughtAround, windOfDraught } from "./draught";
import { normalizeAngle } from "./geometry";
import { isFreeFalling } from "./shaft";
import type { Game } from "./types";

const UPDATE_INTERVAL = 60;
/* Long enough that nobody hears it repeat. */
const NOISE_SECONDS = 9;
/* How slowly the sound follows the wind, in seconds. */
const SMOOTHING = 0.18;
/* Behind a rack or a hill the high tones are gone. */
const OPEN_AIR = 9000;
const SHELTERED = 420;
const VOLUME = 1.7;
const FALLING_STRENGTH = 0.85;
const MORNING_STRENGTH = 0.14;

export interface WindAround {
  /* 0 to 1. */
  strength: number;
  /* -1 is left, 1 is right. */
  pan: number;
  /* 0 in the open, 1 out of the wind. */
  shelter: number;
  /* 0 to 1. Outside the wind is everywhere, but indoors it comes from somewhere. */
  loudness?: number;
}

/* Null where there is no wind. */
export function windAround(game: Game): WindAround | null {
  if (isFreeFalling(game)) return { strength: FALLING_STRENGTH, pan: 0, shelter: 0 };
  /* Outside, behind the glass. */
  if (game.busRide) return { strength: 0.3 + game.busRide.storm * 0.45, pan: 0, shelter: 1 };
  if (game.special === "morning") return { strength: MORNING_STRENGTH, pan: 0.2, shelter: 0 };
  const comesFrom = (windAngle: number) => normalizeAngle(windAngle + Math.PI - game.player.angle);
  if (game.draught > 0) return draughtAround(game, comesFrom(windOfDraught(game).angle));
  if (!game.snow) return null;
  const { wind, shelter } = game.snow;
  return { strength: wind.strength, pan: Math.sin(comesFrom(wind.angle)) * 0.65, shelter };
}

export interface WindTones {
  rumble: number;
  hiss: number;
  howl: number;
  howlPitch: number;
  highHowl: number;
  highHowlPitch: number;
}

/* The loudness and pitch of every part. time makes it wander, so it never sounds the same twice. */
export function windTones(strength: number, time: number): WindTones {
  const slow = Math.sin(time * 0.43) + Math.sin(time * 0.71 + 1) + Math.sin(time * 0.19 + 2);
  const quick = Math.sin(time * 1.9) * 0.6 + Math.sin(time * 3.1 + 0.5) * 0.4;
  const wander = slow / 3 + quick * 0.25;
  /* It swells and sinks, even when it blows equally hard. */
  const swell = 0.75 + 0.25 * Math.sin(time * 0.9 + Math.sin(time * 0.37) * 2);
  return {
    rumble: (0.22 + strength * 0.75) * swell,
    hiss: 0.02 + strength * strength * 0.2,
    howl: (1.1 + strength * 2) * strength * swell,
    howlPitch: 250 + strength * 380 + wander * (60 + strength * 110),
    highHowl: strength ** 2.2 * 2.1 * (1.2 - swell * 0.4),
    highHowlPitch: 470 + strength * 640 + wander * (90 + strength * 210),
  };
}

interface Channel {
  filter: BiquadFilterNode;
  gain: GainNode;
}

export interface WindNodes {
  source: AudioBufferSourceNode;
  rumble: Channel;
  hiss: Channel;
  howl: Channel;
  highHowl: Channel;
  shelter: BiquadFilterNode;
  panner: StereoPannerNode;
  volume: GainNode;
}

export function createWindNodes(context: BaseAudioContext, output: AudioNode): WindNodes {
  const shelter = context.createBiquadFilter();
  shelter.type = "lowpass";
  shelter.frequency.value = OPEN_AIR;
  const panner = context.createStereoPanner();
  const volume = context.createGain();
  volume.gain.value = 0;
  shelter.connect(panner).connect(volume).connect(output);

  const source = context.createBufferSource();
  source.buffer = createLongNoise(context);
  source.loop = true;
  const addChannel = (type: BiquadFilterType, frequency: number, sharpness: number): Channel => {
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = sharpness;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(shelter);
    return { filter, gain };
  };
  return {
    source,
    rumble: addChannel("lowpass", 130, 0.7),
    hiss: addChannel("bandpass", 1500, 0.5),
    howl: addChannel("bandpass", 300, 14),
    highHowl: addChannel("bandpass", 600, 20),
    shelter,
    panner,
    volume,
  };
}

function createLongNoise(context: BaseAudioContext): AudioBuffer {
  const length = context.sampleRate * NOISE_SECONDS;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < length; index++) samples[index] = Math.random() * 2 - 1;
  return buffer;
}

/* Sends the nodes to where they should be at this moment. */
export function adjustWind(nodes: WindNodes, wind: WindAround | null, now: number) {
  const moveTo = (parameter: AudioParam, value: number, smoothing = SMOOTHING) => {
    parameter.setTargetAtTime(value, now, smoothing);
  };
  if (!wind) {
    moveTo(nodes.volume.gain, 0, 0.5);
    return;
  }
  const tones = windTones(wind.strength, now);
  moveTo(nodes.rumble.gain.gain, tones.rumble);
  moveTo(nodes.hiss.gain.gain, tones.hiss);
  moveTo(nodes.howl.gain.gain, tones.howl);
  moveTo(nodes.howl.filter.frequency, tones.howlPitch);
  moveTo(nodes.highHowl.gain.gain, tones.highHowl);
  moveTo(nodes.highHowl.filter.frequency, tones.highHowlPitch);
  moveTo(nodes.shelter.frequency, OPEN_AIR + (SHELTERED - OPEN_AIR) * wind.shelter);
  moveTo(nodes.panner.pan, wind.pan);
  const { loudness = 1 } = wind;
  moveTo(nodes.volume.gain, VOLUME * loudness * (1 - wind.shelter * 0.35));
}

export class WindSound {
  private timer: number | null = null;
  private nodes: WindNodes | null = null;

  start(game: Game) {
    this.stop();
    this.timer = window.setInterval(() => this.update(game), UPDATE_INTERVAL);
  }

  stop() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    const context = this.nodes?.source.context;
    if (this.nodes && context) {
      adjustWind(this.nodes, null, context.currentTime);
      this.nodes.source.stop(context.currentTime + 2);
    }
    this.nodes = null;
  }

  private update(game: Game) {
    const wind = windAround(game);
    const audio = getAudio();
    if (!audio || (!wind && !this.nodes)) return;
    if (!this.nodes) {
      this.nodes = createWindNodes(audio.context, audio.output);
      this.nodes.source.start();
    }
    adjustWind(this.nodes, wind, audio.context.currentTime);
  }
}
