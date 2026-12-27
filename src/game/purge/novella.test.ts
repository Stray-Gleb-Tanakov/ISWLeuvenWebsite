/* The story after the walk home, and what a new run remembers of it. */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createGame } from "./game";
import { createIntern } from "./intern";
import { enterFloor } from "./floors";
import { rememberEnding } from "./lastEnding";
import {
  createNovella,
  DAYS_IN_LATE_SHIFT,
  FILM,
  HELPLINES,
  novellaFacts,
  type NovellaFacts,
  PICTURE_IDS,
  SCENE_IDS,
  SLIDESHOWS,
  storiesAhead,
  storyOf,
} from "./novella";
import { readScript } from "./novellaScript";
import { answerPhone } from "./phones";
import { openLocker } from "./player";
import type { Yesterday } from "./recording";
import type { Game, GameEvent } from "./types";
import { Voice } from "./voice";

const FACTS: NovellaFacts = { broken: 370, sparedNexus: true, intern: "alive", day: 1 };
const INTERNS = ["alive", "badge", "gone", "never met"] as const;
/* More than this doesn't fit in the box at the bottom. */
const LONGEST_LINE = 200;
const textOf = (facts: NovellaFacts) =>
  createNovella("glass", facts)
    .flatMap((scene) => scene.lines.map((line) => line.text))
    .join("\n");

describe("the novella", () => {
  it("has text for every scene that fits in the box, whatever happened in the run", () => {
    for (const intern of INTERNS) {
      for (const sparedNexus of [true, false]) {
        const scenes = [1, 2, 3, 4, 9].flatMap((day) => {
          const facts = { broken: 370, sparedNexus, intern, day };
          return SLIDESHOWS.flatMap((story) => createNovella(story, facts));
        });
        expect(new Set(scenes.map((scene) => scene.id))).toEqual(new Set(SCENE_IDS));
        for (const { id, lines } of scenes) {
          expect(lines.length > 0, id).toBe(id !== FILM);
          for (const { text } of lines) expect(text.length, text).toBeLessThanOrEqual(LONGEST_LINE);
        }
      }
    }
  });

  it("only uses effects that exist, and nothing of the script itself is left in the text", () => {
    const lines = createNovella("glass", FACTS).flatMap((scene) => scene.lines);
    const effects = lines.flatMap(({ effect }) => effect ?? []);
    expect(effects).toEqual(["jolt", "fade", "writing", "visitor"]);
    expect(textOf(FACTS)).not.toMatch(/[{}[\]#=]|^(if|nurse|doctor|chan|her)\b.*:/m);
  });

  it("is about this run", () => {
    expect(textOf(FACTS)).toContain("370, I say.");
    expect(textOf(FACTS)).toContain("Everybody feeds him.");
    expect(textOf({ ...FACTS, sparedNexus: false })).toContain("which dog?");
    const beds = INTERNS.map((intern) => textOf({ ...FACTS, intern }));
    expect(new Set(beds).size).toBe(4);
  });

  it("gets as far as the kitchen, and then the dream stops", () => {
    const scenes = createNovella("glass", FACTS);
    const jolts = scenes.filter((scene) => scene.lines.some((line) => line.effect === "jolt"));
    expect(jolts.map((scene) => scene.id)).toEqual(["03-beds"]);
    expect(jolts[0].lines[0]).toMatchObject({ text: "I jolt up.", effect: "jolt" });
    expect(scenes[1].lines.at(-1)!.text).toBe("I turn around.");
    expect(textOf(FACTS)).not.toMatch(/\bbus\b/i);
  });

  it("gets to question 413, and then the answer stands behind the glass", () => {
    const [room, glass] = createNovella("glass", FACTS).slice(-2);
    expect(room.lines.at(-1)!.text).toBe("Question 413.");
    expect(glass.lines.map((line) => line.text)).toContain("I. S. W.");
    expect(textOf(FACTS)).toContain("I can't see her face properly.");
    expect(textOf(FACTS)).toContain("I hit the wall 370 times.");
  });

  it("ends with something she means, because she doesn't smile", () => {
    const hers = createNovella("glass", FACTS)
      .flatMap((scene) => scene.lines)
      .filter((line) => line.by === "chan" || line.by === "her");
    expect(hers.at(-1)).toMatchObject({ by: "her", text: "i love you" });
    for (const { text } of hers) expect(text).not.toContain(":)");
    const last = createNovella("glass", FACTS).at(-1)!.lines.at(-1)!;
    expect(last.text).toBe("She isn't smiling.");
  });

  it("knows during the walk home which endings are still possible", () => {
    const game = createGame(1);
    expect(storiesAhead(game, [])).toEqual(["glass", "stayed"]);
    game.knowsHerName = true;
    expect(storiesAhead(game, ["glass"])).toEqual(["glass", "dayRoom", "early"]);
    Object.assign(game, { hasMetIntern: true, intern: null, sparedNexus: false });
    expect(storiesAhead(game, ["glass", "dayRoom"])[0]).toBe("alone");
  });

  it("only takes away what was there", () => {
    expect(textOf(FACTS)).toContain("And the boy, and the man with the mug");
    expect(textOf({ ...FACTS, intern: "never met" })).not.toContain("the boy");
  });

  it("knows what happened to the Intern", () => {
    const game = createGame(1);
    expect(novellaFacts(game).intern).toBe("never met");
    game.hasMetIntern = true;
    expect(novellaFacts(game).intern).toBe("gone");
    game.wayUp = { startedAt: 0, dog: null, hasBadge: true };
    expect(novellaFacts(game).intern).toBe("badge");
    game.intern = createIntern(game, game.player);
    expect(novellaFacts(game).intern).toBe("alive");
  });

  it("says in the last scene whose light it was, and why one cup is cold", () => {
    const scenes = createNovella("glass", FACTS);
    const text = (index: number) => scenes.at(index)!.lines.map((line) => line.text).join("\n");
    expect(text(0)).toContain("I live alone");
    expect(text(1)).toContain("The white one's cold");
    expect(text(-1)).toContain("She leaves the light on for me");
    expect(text(-1)).toContain("mine gets cold");
  });

  it("has two more, for whoever has seen the glass", () => {
    const game = createGame(1);
    expect(storyOf(game, [])).toBeNull();
    game.ending = "home";
    expect(storyOf(game, [])).toBe("glass");
    game.ending = "early";
    expect(storyOf(game, [])).toBe("early");
    game.ending = "stayed";
    expect(storyOf(game, [])).toBe("stayed");
    game.knowsHerName = true;
    expect(storyOf(game, ["glass"])).toBe("dayRoom");
    /* Once is enough. After that it's just the same day again. */
    expect(storyOf(game, ["glass", "dayRoom"])).toBe("stayed");
    game.ending = "alone";
    expect(storyOf(game, [])).toBe("alone");
  });

  it("doesn't turn around at breakfast, and she says that she isn't smiling", () => {
    const lines = createNovella("early", FACTS).flatMap((scene) => scene.lines);
    const text = lines.map((line) => line.text).join("\n");
    expect(text).toContain("They're both hot.");
    expect(text).toContain("i'm not smiling, by the way.");
    expect(text).not.toContain("I turn around.");
    expect(lines.some((line) => line.effect === "jolt" || line.by === "chan")).toBe(false);
  });

  it("ends on New Year's Eve when nobody is left, and never tells anybody to die", () => {
    const lines = createNovella("alone", { ...FACTS, sparedNexus: false, intern: "gone" })[0].lines;
    expect(lines.at(-2)).toMatchObject({ effect: "firework", text: "С новым годом. С новым счастьем." });
    expect(lines.at(-1)).toMatchObject({ effect: "silence", text: "" });
    expect(lines.map((line) => line.text).join(" ")).toContain("I'll open them tomorrow.");
    expect(HELPLINES.alone).toContain("1813");
    expect(HELPLINES.alone).toContain("106");
  });

  it("complains about a condition that doesn't exist", () => {
    expect(() => readScript("== 01-blocks ==\nif the cat is alive:\n  Meow.", FACTS)).toThrow("the cat is alive");
  });

  it("has a prompt for every picture", () => {
    const prompts = readFileSync(resolve(__dirname, "../../../docs/novella-prompts.md"), "utf8");
    for (const id of PICTURE_IDS) expect(prompts).toContain(`### \`${id}\``);
  });
});

describe("the run after it", () => {
  it("starts with the Intern, if it came home too", () => {
    const game = createGame(1, 0, "curious", null, { ending: "home", hadIntern: true });
    expect(game.intern).not.toBeNull();
    expect(game.lockers.some((locker) => locker.content === "intern")).toBe(false);
    const alone = createGame(1, 0, "curious", null, { ending: "home", hadIntern: false });
    expect(alone.intern).toBeNull();
    expect(alone.lockers.some((locker) => locker.content === "intern")).toBe(true);
  });

  it("starts with the lamps on for whoever stayed", () => {
    const stayed = createGame(1, 0, "curious", null, { ending: "stayed", hadIntern: true });
    expect(stayed.lightsAreOn).toBe(true);
    expect(stayed.lightsUntil).toBeGreaterThan(30);
    expect(stayed.intern).toBeNull();
    expect(createGame(1).lightsUntil).toBe(0);
  });

  it("is somebody else's, if the last player died at home", () => {
    const yesterday = { killer: "x" } as Yesterday;
    const last = { ending: "alone", hadIntern: false } as const;
    const game = createGame(1, 0, "attached", yesterday, last, true);
    expect(game).toMatchObject({ isNewHere: true, yesterday: null, knowsHerName: false });
    expect(game.lockers.some((locker) => locker.content === "intern")).toBe(true);
    const jacket = game.lockers.find((locker) => locker.content === "jacket")!;
    expect(createGame(1).lockers.some((locker) => locker.content === "jacket")).toBe(false);

    const voice = new Voice(() => 0);
    expect(voice.greet(last)).toContain("a new one");
    openLocker(game, jacket);
    const opened = game.events.find((event) => event.type === "lockerOpened")!;
    /* The bell rang twice. It wasn't for next door. */
    const rings = createNovella("alone", FACTS)[0].lines.filter((line) => line.effect === "bell");
    expect(rings).toHaveLength(2);
    expect(voice.react(game, opened)).toMatch(/^\[letter\].*i rang twice/);
    /* ISW-Chan says nothing about it, and nothing about anything else either. */
    expect(voice.react(game, { type: "sudo", x: 0, y: 0, kills: 0 } as unknown as GameEvent)).toBeNull();
    game.time += 60;
    expect(voice.react(game, { type: "torchDies" } as GameEvent)).not.toBeNull();
  });

  it("gets a phone call from an empty kitchen, once", () => {
    const game = createGame(1, 0, "curious", null, { ending: "alone", hadIntern: false });
    const lines = [0, 1].map(() => {
      game.events = [];
      answerPhone(game, { ...game.phones[0] });
      return game.events.find((event) => event.type === "phoneAnswered")!.line;
    });
    expect(lines[0]).toContain("in a kitchen");
    expect(lines[1]).not.toContain("in a kitchen");
  });

  it("gets another greeting", () => {
    const voice = new Voice(() => 0);
    const home = voice.greet({ ending: "home", hadIntern: false });
    const stayed = voice.greet({ ending: "stayed", hadIntern: false, day: 2, seed: 1 });
    expect(home).toContain("as far as the kitchen");
    expect(stayed).toContain("31st of october");
    expect(voice.greet()).not.toBe(home);
  });

  it("is the same day again for whoever stayed, with everything in the same place", () => {
    const first = createGame(9, 2);
    /* Whatever the player did before, a floor always looks the same. */
    const second = createGame(9, 0, "curious", null, { ending: "stayed", hadIntern: false, day: 2, seed: 9 });
    for (let count = 0; count < 50; count++) second.random();
    enterFloor(second, 2);
    const places = (game: Game) => game.lockers.map(({ x, y, content }) => ({ x, y, content }));
    expect(places(second)).toEqual(places(first));
    expect(second.robots.map((robot) => robot.kind)).toEqual(first.robots.map((robot) => robot.kind));
    expect(second.day).toBe(2);
  });

  it("only ends when the player goes home. Dying is just another day", () => {
    const game = createGame(9, 0, "curious", null, { ending: "stayed", hadIntern: false, day: 2, seed: 9 });
    game.status = "dead";
    expect(rememberEnding(game)).toEqual({ ending: "stayed", hadIntern: false, day: 3, seed: 9 });
    game.ending = "home";
    expect(rememberEnding(game)).toEqual({ ending: "home", hadIntern: false });
  });

  it("has four different days in the late shift, and the player goes through all the floors in between", () => {
    const scenes = createNovella("stayed", { ...FACTS, day: 1 });
    const clock = "17-clock";
    expect(scenes.map(({ id }) => id)).toEqual([clock, FILM, clock, FILM, clock, FILM, clock]);
    const days = scenes.filter(({ id }) => id === clock);
    expect(days).toHaveLength(DAYS_IN_LATE_SHIFT);
    const texts = days.map(({ lines }) => {
      expect(lines.filter((line) => line.effect === "click")).toHaveLength(1);
      return lines.map((line) => line.text).join("\n");
    });
    expect(new Set(texts).size).toBe(DAYS_IN_LATE_SHIFT);
    for (const text of texts) expect(text).toContain("13:37");
    /* Whoever does it again only gets the last of them. */
    expect(createNovella("stayed", { ...FACTS, day: 5 })).toEqual(scenes.slice(-2));
  });

  it("only remembers endings, not deaths", () => {
    const game = createGame(1);
    expect(rememberEnding(game)).toBeNull();
    game.ending = "home";
    expect(rememberEnding(game)).toEqual({ ending: "home", hadIntern: false });
  });
});
