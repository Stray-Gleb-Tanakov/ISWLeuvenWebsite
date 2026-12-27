/* NEXUS in the dark: most of the time he can only be heard. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import type { GameEvent, Point } from "./types";

export function playNexusSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "breakerPulled":
      return playBreaker(positionOf(event));
    case "nexusListens":
      return playNoise({ from: 1300, to: 800, duration: 0.16, filter: "bandpass", ...softer(positionOf(event), 0.7) });
    case "nexusGrowls":
      return playGrowl(positionOf(event));
    case "nexusSniffs":
      return playSniffing(positionOf(event));
  }
}

/* A switch as long as an arm, and then a big fan that slowly comes to a stop. */
function playBreaker(position: SoundPosition) {
  playNoise({ from: 1600, to: 180, duration: 0.12, ...softer(position, 1) });
  playTone({ from: 96, to: 44, duration: 0.2, wave: "sine", ...softer(position, 0.6) });
  playTone({ from: 190, to: 28, duration: 3.4, delay: 0.15, wave: "sawtooth", volume: 0.05 });
  playNoise({ from: 620, to: 60, duration: 3.6, delay: 0.1, volume: 0.22 });
}

/* Two motors that don't run at the same speed. */
function playGrowl(position: SoundPosition) {
  playTone({ from: 58, to: 74, duration: 0.8, wave: "sawtooth", attack: 0.12, ...softer(position, 0.3) });
  playTone({ from: 63, to: 82, duration: 0.8, wave: "sawtooth", attack: 0.12, ...softer(position, 0.26) });
  playNoise({ from: 190, to: 420, duration: 0.75, attack: 0.2, filter: "bandpass", ...softer(position, 0.8) });
}

function playSniffing(position: SoundPosition) {
  for (let snort = 0; snort < 3; snort++) {
    const delay = snort * 0.13;
    playNoise({
      from: 900,
      to: 2100,
      duration: 0.09,
      delay,
      attack: 0.03,
      filter: "bandpass",
      ...softer(position, 0.6),
    });
  }
}
