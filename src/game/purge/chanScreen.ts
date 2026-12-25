/* ISW-Chan on the wall screens: a small pixel portrait on an old monitor. She watches, blinks,
   laughs and gets angry. */

import type { Color } from "./screen";
import type { Paint } from "./walls";

/* One letter per pixel. Only the left half is drawn: the right half is its mirror image. */
const COLORS: Record<string, Color> = {
  /* background */
  ".": [44, 12, 34],
  /* hair: light, and in the shadow */
  H: [255, 128, 192],
  h: [176, 62, 124],
  /* skin: light, in the shadow, and blushing */
  S: [255, 224, 212],
  s: [226, 172, 164],
  R: [255, 150, 160],
  /* eyes: the dark lines, the colour, and the light in them */
  E: [60, 16, 48],
  P: [206, 40, 128],
  W: [255, 255, 255],
  /* mouth */
  M: [160, 32, 72],
  /* the collar of her jacket */
  J: [70, 74, 96],
};

const HAIR = [
  "....hhHHHHHHH",
  "..hhHHHHHHHHH",
  ".hHHHHHHHHHHH",
  ".hHHHHHHHHHHH",
  "hHHHHhHHHHHhH",
  "hHHHhSHHHHhSH",
];
const NOSE = ["hHHhSSSSSSSSS", "hHHhSSSSSSSSs"];
const CHIN = [
  "hHHHhSSSSSSSS",
  "hHHHhhSSSSSSS",
  ".hHHh.hsSSSSS",
  ".hHHh...hssss",
  ".hHh...JJJsSS",
  "..h..JJJJJJJJ",
];

type Mood = "watching" | "blinking" | "laughing" | "angry";

const EYES: Record<Mood, string[]> = {
  watching: [
    "hHHSSSSSHhSSH",
    "hHHSEEEEESSSS",
    "hHHSEWPPESSSS",
    "hHHSEPPPESSSS",
    "hHHSEPPWESSSS",
    "hHHSREEERSSSS",
  ],
  blinking: [
    "hHHSSSSSHhSSH",
    "hHHSSSSSSSSSS",
    "hHHSSSSSSSSSS",
    "hHHSESSSESSSS",
    "hHHSSEEESSSSS",
    "hHHSRRRRRSSSS",
  ],
  laughing: [
    "hHHSSSSSHhSSH",
    "hHHSSSESSSSSS",
    "hHHSSEEESSSSS",
    "hHHSEESEESSSS",
    "hHHSESSSESSSS",
    "hHHSRRRRRSSSS",
  ],
  angry: [
    "hHHEESSSHhSSH",
    "hHHSEEEESSSSS",
    "hHHSEWEEEESSS",
    "hHHSEPPPESSSS",
    "hHHSEPPPESSSS",
    "hHHSSEEESSSSS",
  ],
};
const MOUTHS: Record<Mood, string[]> = {
  watching: ["hHHhSSSSSSSMM", "hHHhSSSSSSSSS"],
  blinking: ["hHHhSSSSSSSMM", "hHHhSSSSSSSSS"],
  laughing: ["hHHhSSSSSMMMM", "hHHhSSSSSSMMM"],
  angry: ["hHHhSSSSSSSMM", "hHHhSSSSSSMSS"],
};

function createPortrait(mood: Mood): string[] {
  const leftHalf = [...HAIR, ...EYES[mood], ...NOSE, ...MOUTHS[mood], ...CHIN];
  return leftHalf.map((row) => row + [...row].reverse().join(""));
}

const PORTRAITS: Record<Mood, string[]> = {
  watching: createPortrait("watching"),
  blinking: createPortrait("blinking"),
  laughing: createPortrait("laughing"),
  angry: createPortrait("angry"),
};

const SECONDS_PER_ROUND = 13;
const BLINK_TIME = 0.18;

/* Every screen goes through the same moods, each at its own time. */
function currentMood(time: number, phase: number): Mood {
  const moment = (time + phase) % SECONDS_PER_ROUND;
  const isBlinking = moment % 3 < BLINK_TIME;
  if (moment > 7 && moment < 9) return "laughing";
  if (moment > 11) return "angry";
  return isBlinking ? "blinking" : "watching";
}

/* x and y are the position on the screen, from 0 to 1. */
export function paintChanScreen(x: number, y: number, time: number, hash: number): Paint {
  const portrait = PORTRAITS[currentMood(time, hash % 97)];
  const row = Math.min(portrait.length - 1, Math.floor(y * portrait.length));
  const column = Math.min(portrait[0].length - 1, Math.floor(x * portrait[0].length));

  /* A slightly brighter line rolls slowly over the picture. */
  const linePosition = (time * 0.18 + (hash % 10) / 10) % 1;
  const isBrightLine = Math.abs(y - linePosition) < 0.03;
  return {
    glyph: "█",
    color: COLORS[portrait[row][column]],
    brightness: isBrightLine ? 0.95 : 0.78,
    glows: true,
  };
}
