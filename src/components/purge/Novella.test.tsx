// @vitest-environment jsdom
import { readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createNovella, PICTURE_IDS, SLIDESHOWS, type NovellaFacts, type Slideshow } from "@/game/purge/novella";
import { createGame } from "@/game/purge/game";
import Novella from "./Novella";
import { GameOverMenu } from "./PurgeMenus";
import {
  EXTRA_PICTURES,
  FIRST_SPARK,
  nameOf,
  pictureOf,
  SNOW_LIT_UP,
  SNOW_PILED_UP,
} from "./novellaPictures";
import {
  loadFoundEndings,
  loadLastEnding,
  rememberFound,
  saveLastEnding,
} from "./storage";

const FACTS: NovellaFacts = { broken: 12, sparedNexus: false, intern: "gone", day: 1 };
const LINES = createNovella("glass", FACTS).flatMap((scene) => scene.lines);

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setInterval"],
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const wait = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000));
const press = (code: string) => act(() => void fireEvent.keyDown(window, { code }));

function show(isCalm = false, story: Slideshow = "glass") {
  const onDone = vi.fn();
  const { container } = render(<Novella story={story} facts={FACTS} isCalm={isCalm} onDone={onDone} />);
  /* The part that is typed letter by letter. */
  const typed = () => container.querySelector("p[aria-hidden]")!.textContent!;
  return { container, onDone, typed };
}

describe("the slideshow", () => {
  it("types a line, and shows all of it at the first press", () => {
    const { typed } = show();
    wait(0.3);
    expect(typed().length).toBeGreaterThan(3);
    expect(typed()).not.toContain(LINES[0].text);
    press("Space");
    expect(typed()).toContain(LINES[0].text);
    press("Space");
    expect(typed().length).toBeLessThan(5);
  });

  it("goes through every line and then ends", () => {
    const { onDone, typed } = show();
    for (const line of LINES) {
      press("Enter");
      expect(typed()).toContain(line.text);
      expect(onDone).not.toHaveBeenCalled();
      press("Enter");
    }
    expect(onDone).toHaveBeenCalledWith(true);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("can be skipped", () => {
    const { onDone } = show();
    press("Escape");
    expect(onDone).toHaveBeenCalledWith(false);
  });

  it("jolts awake after the kitchen, but not when the player asked for calm", () => {
    const joltIndex = LINES.findIndex((line) => line.effect === "jolt");
    for (const isCalm of [false, true]) {
      const { container } = show(isCalm);
      for (let line = 0; line < joltIndex; line++) {
        expect(container.querySelector(".novella-jolt")).toBeNull();
        press("Enter");
        press("Enter");
      }
      expect(container.querySelector(".novella-jolt") !== null).toBe(!isCalm);
      cleanup();
    }
  });

  it("doesn't move the pictures when the player asked for calm", () => {
    expect(show(false).container.querySelector(".novella-drift")).not.toBeNull();
    cleanup();
    expect(show(true).container.querySelector(".novella-drift")).toBeNull();
  });
});

const goToLine = (text: string) => {
  while (screen.getByRole("status").textContent !== text) press("Enter");
};

it("the clock radio jumps from 13:36 to 13:37", () => {
  const { container } = show(false, "stayed");
  const litParts = () => container.querySelectorAll(".novella-clock path.is-lit").length;
  const before = litParts();
  goToLine(createNovella("stayed", FACTS)[0].lines.find((line) => line.effect === "click")!.text);
  /* A six has six parts, a seven only three. */
  expect(before - litParts()).toBe(3);
});

it("the late shift goes from one day to the next, with the film in between", () => {
  const onDone = vi.fn();
  render(<Novella story="stayed" facts={FACTS} isCalm={false} onDone={onDone} />);
  const days = createNovella("stayed", FACTS).filter(({ lines }) => lines.length > 0);
  const lines = days.flatMap((day) => day.lines);
  /* Tests have no canvas, so the film is over at once. */
  for (const { text } of lines) {
    expect(screen.getByRole("status").textContent).toBe(text);
    expect(onDone).not.toHaveBeenCalled();
    press("Enter");
    press("Enter");
  }
  expect(onDone).toHaveBeenCalledWith(true);
});

it("the browser remembers which day it is, and its seed", () => {
  const game = createGame(77);
  game.ending = "stayed";
  saveLastEnding(game);
  /* Four of them have gone by in the ending. */
  expect(loadLastEnding()).toEqual({ ending: "stayed", hadIntern: false, day: 5, seed: 77 });
  /* From before the days were counted. */
  localStorage.setItem("purge_ending", '{"ending":"stayed","hadIntern":true}');
  expect(loadLastEnding()).toEqual({ ending: "stayed", hadIntern: true });
});

describe("the kitchen on New Year's Eve", () => {
  const lines = createNovella("alone", FACTS)[0].lines;
  const depth = (container: HTMLElement) => {
    return Number(container.querySelector<HTMLElement>(".novella-piling")!.style.opacity);
  };

  it("gets deeper snow with every line, and a firework that doesn't flash for whoever asked for calm", () => {
    for (const isCalm of [false, true]) {
      const { container } = show(isCalm, "alone");
      expect(depth(container)).toBe(0);
      goToLine(lines.find((line) => line.effect === "spark")!.text);
      expect(container.querySelector(".novella-spark") !== null).toBe(!isCalm);
      goToLine(lines[10].text);
      const halfway = depth(container);
      expect(halfway).toBeGreaterThan(0.2);
      expect(container.querySelector(".novella-firework")).toBeNull();
      goToLine(lines.find((line) => line.effect === "firework")!.text);
      expect(depth(container)).toBeGreaterThan(halfway);
      expect(container.querySelector(".novella-firework") !== null).toBe(!isCalm);
      cleanup();
    }
  });

  it("ends without any text, only the window, and then goes on by itself", () => {
    vi.useRealTimers();
    vi.useFakeTimers();
    const { container, onDone, typed } = show(false, "alone");
    goToLine("");
    expect(typed().trim()).toBe("▪");
    expect(container.querySelector("p[aria-hidden]")!.parentElement!.className).toContain("invisible");
    expect(container.querySelector(".novella-to-window")).not.toBeNull();
    expect(depth(container)).toBe(1);
    wait(5);
    expect(onDone).not.toHaveBeenCalled();
    wait(10);
    expect(onDone).toHaveBeenCalledWith(true);
  });
});

it("nothing gives an ending away: no warning at the start, and only a title at the end", () => {
  for (const story of SLIDESHOWS) {
    const { container } = show(false, story);
    expect(container.textContent).not.toMatch(/sad|hospital|drinking|dying/);
    cleanup();
  }
  const game = createGame(1);
  Object.assign(game, { status: "won", ending: "home", kills: 370, broken: { drone: 370 } });
  const nothing = () => undefined;
  const props = { game, line: null, isNewBest: true, onRestart: nothing, onExit: nothing };
  const { container } = render(<GameOverMenu {...props} seenStory="glass" />);
  expect(screen.getByRole("heading").textContent).toBe("visiting hours are over");
  expect(container.textContent).not.toMatch(/robots|370|best/);
});

it("the other endings have their own story", () => {
  for (const story of SLIDESHOWS.filter((other) => other !== "glass")) {
    const { container, onDone, typed } = show(false, story);
    for (const line of createNovella(story, FACTS).flatMap((scene) => scene.lines)) {
      press("Enter");
      expect(typed()).toContain(line.text);
      press("Enter");
    }
    expect(onDone).toHaveBeenCalledWith(true);
    expect(container.querySelector("img")!.getAttribute("src")).toBeTruthy();
    cleanup();
  }
});

it("the day room is gone once the doctor says so", () => {
  const { container } = show();
  const isGone = () => container.querySelector(".novella-fade-away") !== null;
  goToLine(LINES[LINES.findIndex((line) => line.effect === "fade") - 1].text);
  expect(isGone()).toBe(false);
  press("Enter");
  press("Enter");
  expect(isGone()).toBe(true);
  /* The next scene comes out of the same white. */
  goToLine(LINES.find((line) => line.text.startsWith("So this is it."))!.text);
  expect(container.querySelector(".novella-fade-back")).not.toBeNull();
  expect(isGone()).toBe(false);
});

describe("the padded room", () => {
  it("shows the writing on the wall once the player remembers it", () => {
    const { container } = show();
    const writing = () => container.querySelectorAll(".novella-writing path").length;
    goToLine(LINES.find((line) => line.effect === "writing")!.text);
    expect(writing()).toBeGreaterThan(80);
    cleanup();
    expect(show().container.querySelector(".novella-writing")).toBeNull();
  });

  it("has somebody at the door when the doctor asks what ISW is", () => {
    const { container } = show();
    goToLine(LINES.find((line) => line.effect === "writing")!.text);
    expect(container.querySelector(".novella-visitor")).toBeNull();
    goToLine(LINES.find((line) => line.effect === "visitor")!.text);
    expect(container.querySelector(".novella-visitor image")).not.toBeNull();
  });
});

it("every picture belongs to a scene, and is small enough for a phone", () => {
  const folder = resolve(__dirname, "../../assets/novella");
  const names = [...PICTURE_IDS, ...EXTRA_PICTURES].map(nameOf);
  for (const file of readdirSync(folder).filter((name) => name !== "README.md")) {
    expect(names, file).toContain(nameOf(file));
    expect(statSync(resolve(folder, file)).size, file).toBeLessThan(300_000);
  }
});

it("there is a picture for every scene", () => {
  for (const id of PICTURE_IDS) expect(pictureOf(id), id).toBeTruthy();
  for (const picture of [SNOW_PILED_UP, SNOW_LIT_UP, FIRST_SPARK]) expect(picture).toBeTruthy();
});

it("pictures are found by their name, whatever number is in front of it", () => {
  expect(nameOf("../../assets/novella/05-corridor.jpg")).toBe("corridor");
  expect(nameOf("../../assets/novella/04-Corridor.PNG")).toBe("corridor");
  expect(nameOf("06-craft-room")).toBe("craft-room");
});

it("the browser remembers how the last run ended", () => {
  const game = createGame(1);
  game.ending = "stayed";
  saveLastEnding(game);
  expect(loadLastEnding()).toMatchObject({ ending: "stayed", day: 5 });
  game.ending = null;
  saveLastEnding(game);
  expect(loadLastEnding()).toBeNull();
  localStorage.setItem("purge_ending", '{"ending":"<script>"}');
  expect(loadLastEnding()).toBeNull();
});

it("all endings can be found, also by somebody who goes home first", () => {
  localStorage.removeItem("purge_found");
  for (const ending of ["glass", "early", "dayRoom", "alone"] as const) rememberFound(ending);
  expect(loadFoundEndings()).toEqual([...SLIDESHOWS]);
});

it("the browser remembers every ending that was found, once", () => {
  localStorage.removeItem("purge_found");
  expect(loadFoundEndings()).toEqual([]);
  rememberFound("glass");
  rememberFound("glass");
  rememberFound("stayed");
  expect(loadFoundEndings()).toEqual(["stayed", "glass"]);
  localStorage.setItem("purge_found", '{"glass":true}');
  expect(loadFoundEndings()).toEqual([]);
});
