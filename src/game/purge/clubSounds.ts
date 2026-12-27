/* The club's servers and its 3D printer. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import { randomBetween } from "./random";
import type { GameEvent, Point } from "./types";

export function playClubSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "serverAnswers":
      return playHardDisk(positionOf(event));
    case "printStarts":
    case "printerMoves":
      return playMotors(positionOf(event));
    case "printDone":
      return playDone(positionOf(event));
  }
}

/* An old disk that has to think about it. */
function playHardDisk(position: SoundPosition) {
  playNoise({ from: 340, to: 420, duration: 1.1, attack: 0.3, filter: "bandpass", ...softer(position, 0.3) });
  for (let seek = 0; seek < 11; seek++) {
    const delay = Math.random() * 0.9;
    const from = randomBetween(900, 1700);
    playNoise({ from, to: from * 0.6, duration: 0.022, delay, filter: "bandpass", ...softer(position, 0.7) });
  }
}

/* It sings while it works. Everybody who has ever had one knows the song. */
function playMotors(position: SoundPosition) {
  for (let move = 0; move < 5; move++) {
    const from = randomBetween(260, 720);
    const delay = move * 0.17 + Math.random() * 0.03;
    const song = { from, to: from * randomBetween(0.8, 1.25), duration: 0.15, delay, attack: 0.02 };
    playTone({ ...song, wave: "triangle", ...softer(position, 0.055) });
    playNoise({ from: 1500, to: 1100, duration: 0.14, delay, filter: "bandpass", ...softer(position, 0.12) });
  }
}

function playDone(position: SoundPosition) {
  for (const [index, from] of [880, 1175].entries()) {
    playTone({ from, duration: 0.16, delay: index * 0.17, wave: "triangle", ...softer(position, 0.12) });
  }
  playNoise({ from: 500, to: 160, duration: 0.1, delay: 0.5, ...softer(position, 0.7) });
}
