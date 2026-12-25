/* What happens at the end. A slideshow with text at the bottom, like a visual novella. There are five of
   them, and the text of each is in its own file.

   novella.txt, after going home: the player gets as far as their own kitchen, and then they jolt up. They were ill all along. First
   there is only a hospital instead of a basement. Then the hospital goes too, piece by piece, until
   there is a white room, and a window in its door. ISW-Chan is real. She comes every day, and goes home
   to that kitchen every night. ISW are her initials, and the player had forgotten.

   novella-late-shift.txt, after going back in: the same day again, and she doesn't remember the last one.

   novella-new-year.txt, after going home when nobody is left: nobody brought them to a hospital, and they
   die in a cold kitchen on New Year's Eve.

   The other two are only for whoever has seen the first one.
   novella-early.txt, after ringing the bell: breakfast, and nobody says if it's real.
   novella-day-room.txt, after going back in: what that looks like to everybody else. */

import { countBroken } from "./heap";
import dayRoomScript from "./novella-day-room.txt?raw";
import earlyScript from "./novella-early.txt?raw";
import lateShiftScript from "./novella-late-shift.txt?raw";
import newYearScript from "./novella-new-year.txt?raw";
import glassScript from "./novella.txt?raw";
import { hasNobodyLeft } from "./morning";
import { readScript } from "./novellaScript";
import type { Ending, Game } from "./types";

/* "her" is read from her lips: slowly, and without a sound. "isw" is the same person, in the kitchen. */
export type Speaker = "nurse" | "doctor" | "chan" | "isw" | "her";

/* What happens in the picture. A jolt is only for its own line, the others stay until the next scene.
   jolt:    this is where the dream stops
   writing: the player sees what they wrote on the walls
   visitor: somebody stands behind the small window in the door
   fade:    the picture gets whiter and whiter, until there is nothing left of the room
   spark:   a small firework far away
   firework: it lights up the room once, and the hum stops
   bell:    somebody rings, a few doors away
   silence: no text at all. After a while it goes on by itself
   click:   the clock radio jumps to 13:37 */
export type NovellaEffect = "jolt" | "writing" | "visitor" | "fade" | "spark" | "firework" | "bell" | "silence" | "click";

export interface NovellaLine {
  text: string;
  /* Without a speaker it's what the player thinks. */
  by?: Speaker;
  effect?: NovellaEffect;
}

export type Story = "stayed" | "glass" | "early" | "dayRoom" | "alone";
/* In the order of the title screen. */
export const STORIES: Story[] = ["stayed", "glass", "early", "dayRoom", "alone"];

const SCRIPTS: Record<Story, string> = {
  stayed: lateShiftScript,
  glass: glassScript,
  early: earlyScript,
  dayRoom: dayRoomScript,
  alone: newYearScript,
};

/* Null when the run didn't get to an ending. Whoever knows about the hospital sees going back in from the
   outside, but only once. */
export function storyOf({ ending, knowsHerName }: Game, found: Story[]): Story | null {
  if (ending === "home") return "glass";
  const seesDayRoom = knowsHerName && !found.includes("dayRoom");
  if (ending === "stayed" && seesDayRoom) return "dayRoom";
  return ending;
}

/* Every slideshow that this morning can still end in, so their pictures can be loaded beforehand. */
export function storiesAhead(game: Game, found: Story[]): Story[] {
  const endings: Ending[] = [hasNobodyLeft(game) ? "alone" : "home", "stayed"];
  if (game.knowsHerName) endings.push("early");
  return endings.map((ending) => storyOf({ ...game, ending }, found)!);
}

export const SCENE_IDS = [
  "01-blocks",
  "02-kitchen",
  "03-beds",
  "04-corridor",
  "05-doctor",
  "06-craft-room",
  "07-yard",
  "08-night",
  "09-computer",
  "10-window",
  "11-plug",
  "12-morning",
  "13-white-room",
  "14-glass",
  "15-breakfast",
  "16-new-year",
  "17-clock",
] as const;
export type SceneId = (typeof SCENE_IDS)[number];

export interface NovellaScene {
  id: SceneId;
  lines: NovellaLine[];
}

/* What the story needs to know about the run. */
export interface NovellaFacts {
  broken: number;
  sparedNexus: boolean;
  intern: "alive" | "badge" | "gone" | "never met";
  day: number;
}

export function novellaFacts(game: Game): NovellaFacts {
  const { sparedNexus, day } = game;
  return { broken: countBroken(game), sparedNexus, intern: internFact(game), day };
}

function internFact({ intern, wayUp, hasMetIntern }: Game): NovellaFacts["intern"] {
  if (intern) return "alive";
  if (wayUp?.hasBadge) return "badge";
  return hasMetIntern ? "gone" : "never met";
}

export function createNovella(story: Story, facts: NovellaFacts): NovellaScene[] {
  return readScript(SCRIPTS[story], facts);
}

/* ---------- the pace ---------- */

const LETTERS_PER_SECOND = 38;
const LIPS_PER_SECOND = 3.4;

export function lettersPerSecond({ by }: NovellaLine): number {
  return by === "her" ? LIPS_PER_SECOND : LETTERS_PER_SECOND;
}

/* The last screen shows only this. An explanation would spoil it, and so would a warning at the start. */
export const STORY_TITLES: Record<Story, string> = {
  stayed: "late shift",
  glass: "visiting hours are over",
  early: "you're early",
  dayRoom: "night shift",
  alone: "31 December 2019",
};

/* The same number that ISW-Chan gives in the other game, for whoever needs it after this. Checked on
   2026-12-25: 106 and 1813 are open day and night, De DrugLijn on weekdays from 10 to 20. */
const SOMEBODY_TO_TALK_TO =
  "Too close to home? In Belgium you can talk to somebody on 106 (Tele-Onthaal), day and night.";
export const HELPLINES: Partial<Record<Story, string>> = {
  glass: SOMEBODY_TO_TALK_TO,
  dayRoom: SOMEBODY_TO_TALK_TO,
  alone:
    "Too close to home? In Belgium you can call 106 (Tele-Onthaal) or 1813 (Zelfmoordlijn), day and night. " +
    "For questions about drinking: 078 15 10 20 (De DrugLijn), on weekdays.",
};
