/* The sounds of the traffic, and of a body that falls. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import type { GameEvent, Point } from "./types";

/* placeOf is how something close by sounds, farPlaceOf how something loud does. */
export function playStreetSound(
  event: GameEvent,
  placeOf: (point: Point) => SoundPosition,
  farPlaceOf: (point: Point) => SoundPosition,
) {
  switch (event.type) {
    case "carHonks":
      return playHorn(farPlaceOf(event));
    case "carPasses":
      return playPassing(farPlaceOf(event));
    case "carHits":
      return playImpact();
    case "bodyFalls":
      return playBody(placeOf(event));
  }
}

/* It doesn't stop until it's there. */
function playHorn(position: SoundPosition) {
  for (const from of [392, 466]) {
    playTone({ from, to: from * 1.06, duration: 1.15, wave: "sawtooth", ...softer(position, 0.3) });
    const past = { from: from * 0.86, to: from * 0.8, delay: 1.15 };
    playTone({ ...past, duration: 0.7, wave: "sawtooth", ...softer(position, 0.12) });
  }
}

/* The pitch drops when it's past. */
function playPassing(position: SoundPosition) {
  const wind = { from: 1500, to: 260, duration: 0.95, filter: "bandpass", sharpness: 0.8 } as const;
  playNoise({ ...wind, ...softer(position, 1.3) });
  playTone({ from: 148, to: 92, duration: 0.9, wave: "sawtooth", ...softer(position, 0.35) });
  playNoise({ from: 420, to: 90, duration: 1.2, delay: 0.15, ...softer(position, 0.5) });
}

function playImpact() {
  playNoise({ from: 2600, to: 60, duration: 0.5, volume: 1 });
  playTone({ from: 120, to: 26, duration: 0.7, volume: 0.9, wave: "sine" });
  playNoise({ from: 5200, to: 1800, duration: 0.35, delay: 0.05, volume: 0.35, filter: "highpass" });
}

/* A shoulder, and then a head. */
function playBody(position: SoundPosition) {
  playNoise({ from: 210, to: 45, duration: 0.24, ...softer(position, 1) });
  playTone({ from: 78, to: 34, duration: 0.22, wave: "sine", ...softer(position, 0.8) });
  playNoise({ from: 320, to: 70, duration: 0.12, delay: 0.17, ...softer(position, 0.6) });
}
