/* The room below the last floor: getting there, pulling the plug, letting go of it, and getting out again. */

import { describe, expect, it } from "vitest";
import { NEXUS_FLOOR, WAY_UP } from "./config";
import { HELPDESK_FLOOR } from "./helpdeskConfig";
import { createGame } from "./game";
import { answersToday, isAtLiftBelow, LAPTOP, questionNow, SOCKET } from "./herRoom";
import { BEANBAG, CAT, isSitting, SEAT } from "./herRoomRest";
import {
  ABOUT_THE_BUTTON,
  ABOUT_THE_CAT,
  HELPER,
  IN_THE_DARK,
  LAST_WORDS,
  LEFT_IT_IN,
  LETTING_GO,
  NEVER_TOUCHED,
  PULLING,
  PULLING_AGAIN,
  QUESTIONS,
  SAT_FOR_A_WHILE,
  SITTING,
  WELCOME,
} from "./herRoomTexts";
import { rememberEnding, dayAfter } from "./lastEnding";
import { liftDoorsShut } from "./passage";
import { carryOn, placeInSave } from "./savedRun";
import { HER_ROOM } from "./specialConfig";
import { enterSpecialFloor } from "./specialFloors";
import { decideAboutNexus, FRAME, hold, press, switchOffNexus, THROUGH_THE_DOOR } from "./testRoom";
import { lightOfTile } from "./torch";
import type { Game, Point } from "./types";
import { Voice } from "./voice";

const linesOf = ({ events }: Game) => events.flatMap((event) => (event.type === "memory" ? [event.line] : []));
const standAt = (game: Game, { x, y }: Point) => Object.assign(game.player, { x, y, speedX: 0, speedY: 0 });
const IN_FRONT_OF_SOCKET = { x: SOCKET.x - 0.1, y: SOCKET.y + 0.75 };
const IN_FRONT_OF_LAPTOP = { x: LAPTOP.x, y: LAPTOP.y + 0.8 };
const LIFT = { x: 2.5, y: 5.9 };

/* The next one on the way up. */
const expectHelpdesk = ({ floor, special }: Game) => {
  expect(floor).toBe(HELPDESK_FLOOR);
  expect(special).toBeNull();
};

function beatNexus(): Game {
  const game = createGame(5, NEXUS_FLOOR);
  switchOffNexus(game);
  decideAboutNexus(game, true);
  hold(game, {}, WAY_UP.stairsOpenAfter + 0.5);
  return game;
}

function visitHer(): Game {
  const game = beatNexus();
  enterSpecialFloor(game, "herRoom");
  hold(game, {}, 1);
  game.events = [];
  return game;
}

function pullItOut(game: Game) {
  standAt(game, IN_FRONT_OF_SOCKET);
  hold(game, { use: true }, HER_ROOM.pullTime + 0.2);
  hold(game, {}, 0.1);
}

function putItBack(game: Game) {
  hold(game, {}, HER_ROOM.darkFor);
  hold(game, { use: true }, HER_ROOM.pushTime + 0.2);
  hold(game, {}, 0.1);
}

function askEverything(game: Game) {
  standAt(game, IN_FRONT_OF_LAPTOP);
  for (let seconds = 0; seconds < 40 && game.herRoom!.asked < QUESTIONS.length; seconds += 0.5) {
    hold(game, {}, 0.5);
    if (questionNow(game)) press(game, { use: true });
  }
}

describe("the button without a number", () => {
  it("is there as soon as the stairs are, and she lets it slip", () => {
    const game = beatNexus();
    expect(game.liftPowered).toBe(true);
    expect(game.wayUp!.below).toBeDefined();
    hold(game, {}, HER_ROOM.buttonAfter + 0.5);
    expect(linesOf(game)).toContain(ABOUT_THE_BUTTON);
  });

  it("leads to her, also for whoever closes the tab on the way", () => {
    const game = beatNexus();
    expect(isAtLiftBelow(game)).toBe(false);
    standAt(game, { x: game.wayUp!.below!.x, y: game.wayUp!.below!.y + 0.8 });
    press(game, { use: true });
    hold(game, {}, THROUGH_THE_DOOR);
    expect(game.special).toBe("herRoom");
    const saved = game.events.find((event) => event.type === "runSaved");
    const save = saved?.type === "runSaved" ? saved.save : null;
    expect(placeInSave(save)?.special).toBe("herRoom");
    expect(carryOn(save!, null)?.special).toBe("herRoom");
  });

  it("doesn't get in the way of the stairs", () => {
    const game = beatNexus();
    standAt(game, game.entrance);
    hold(game, {}, THROUGH_THE_DOOR + 0.5);
    expectHelpdesk(game);
  });
});

describe("the visit", () => {
  it("she shows the player around, one line after the other", () => {
    const game = visitHer();
    hold(game, {}, 60);
    expect(linesOf(game).slice(0, WELCOME.length)).toEqual(WELCOME);
    expect(new Set(linesOf(game)).size).toBe(linesOf(game).length);
  });

  it("whoever leaves her alone gets a lift that goes up", () => {
    const game = visitHer();
    standAt(game, IN_FRONT_OF_LAPTOP);
    hold(game, {}, 20);
    standAt(game, LIFT);
    hold(game, {}, THROUGH_THE_DOOR);
    expect(linesOf(game)).toContain(NEVER_TOUCHED);
    expectHelpdesk(game);
    expect(game.herRoom).toBeNull();
    expect(game.status).toBe("playing");
  });

  it.each(LETTING_GO)("letting go after $from seconds: $line", ({ from, line }) => {
    const game = visitHer();
    standAt(game, IN_FRONT_OF_SOCKET);
    hold(game, { use: true }, from + 0.5);
    expect(game.player.crouching).toBe(true);
    hold(game, {}, 0.5);
    expect(linesOf(game).at(-1)).toBe(line);
    expect(game.herRoom!.plug).toBe("in");
    hold(game, { use: true }, 1);
    expect(linesOf(game).at(-1)).toBe(PULLING_AGAIN);
    hold(game, {}, 20);
    standAt(game, LIFT);
    hold(game, {}, THROUGH_THE_DOOR);
    expect(linesOf(game)).toContain(LEFT_IT_IN);
    expectHelpdesk(game);
  });
});

describe("doing nothing", () => {
  it("somebody can sit down, and she gets used to it", () => {
    const game = visitHer();
    standAt(game, { x: BEANBAG.x + 0.6, y: BEANBAG.y });
    press(game, { use: true });
    expect(isSitting(game)).toBe(true);
    hold(game, {}, SITTING.at(-1)!.at + 1);
    expect(linesOf(game)).toEqual(SITTING.map(({ line }) => line));
    expect(game.events.some((event) => event.type === "achievement" && event.id === "justSat")).toBe(true);
    /* The furniture doesn't push them around in the meantime. */
    expect(Math.hypot(game.player.x - SEAT.x, game.player.y - SEAT.y)).toBeLessThan(0.05);
    press(game, { forward: 1 });
    expect(isSitting(game)).toBe(false);
    hold(game, {}, 6);
    expect(linesOf(game)).toContain(WELCOME[0]);
    standAt(game, LIFT);
    hold(game, {}, THROUGH_THE_DOOR);
    expect(linesOf(game)).toContain(SAT_FOR_A_WHILE);
  });

  it("the cat purrs every time, and gets introduced once", () => {
    const game = visitHer();
    standAt(game, { x: CAT.x - 0.5, y: CAT.y - 0.3 });
    for (let count = 0; count < 3; count++) {
      press(game, { use: true });
      press(game, {});
    }
    expect(game.events.filter(({ type }) => type === "catPurrs")).toHaveLength(3);
    expect(linesOf(game)).toEqual([ABOUT_THE_CAT]);
  });
});

describe("the plug", () => {
  it("whoever doesn't let go of the key doesn't push it back in by accident", () => {
    const game = visitHer();
    standAt(game, IN_FRONT_OF_SOCKET);
    hold(game, { use: true }, HER_ROOM.pullTime + HER_ROOM.darkFor + HER_ROOM.pushTime + 2);
    expect(game.herRoom!.plug).toBe("out");
    hold(game, {}, 0.2);
    hold(game, { use: true }, HER_ROOM.pushTime + 0.2);
    expect(game.herRoom!.plug).toBe("back");
  });

  it("everything goes dark, and nobody is locked in", () => {
    const game = visitHer();
    hold(game, {}, 12);
    game.events = [];
    pullItOut(game);
    expect(linesOf(game)).toEqual(PULLING.map(({ line }) => line));
    expect(game.herRoom!.plug).toBe("out");
    expect(game.liftPowered).toBe(false);
    expect(game.level.light.every((_, tile) => lightOfTile(game, tile) === 0)).toBe(true);
    hold(game, {}, 12);
    expect(linesOf(game).slice(PULLING.length)).toEqual(IN_THE_DARK.map(({ line }) => line));
    /* From the other end of the room as well. */
    standAt(game, { x: 1.4, y: 3.6 });
    hold(game, { use: true }, HER_ROOM.pushTime + 0.2);
    expect(game.herRoom!.plug).toBe("back");
  });

  it("the program of 2019 answers three questions, and then the lift works", () => {
    const game = visitHer();
    pullItOut(game);
    putItBack(game);
    game.events = [];
    hold(game, {}, HER_ROOM.startTime + 1);
    expect(answersToday(game)).toBe(0);
    askEverything(game);
    expect(answersToday(game)).toBe(QUESTIONS.length);
    hold(game, {}, 12);
    expect(game.liftPowered).toBe(true);
    expect(linesOf(game).every((line) => line.startsWith(HELPER))).toBe(true);
  });

  it("whoever doesn't want to talk to it can leave as well", () => {
    const game = visitHer();
    pullItOut(game);
    putItBack(game);
    hold(game, {}, HER_ROOM.liftOpensAnyway + 1);
    expect(game.liftPowered).toBe(true);
  });

  it("behind the closing doors she answers question 413", () => {
    const game = visitHer();
    pullItOut(game);
    putItBack(game);
    askEverything(game);
    hold(game, {}, 12);
    standAt(game, LIFT);
    hold(game, {}, HER_ROOM.countsAt - 0.2);
    expect(answersToday(game)).toBe(QUESTIONS.length);
    hold(game, {}, 0.4);
    expect(answersToday(game)).toBe(413);
    /* While the player can still see it. */
    expect(liftDoorsShut(game)).toBeLessThan(0.6);
    expect(linesOf(game)).not.toContain(LAST_WORDS);
    hold(game, {}, HER_ROOM.overAt);
    expect(linesOf(game).filter((line) => line === LAST_WORDS)).toHaveLength(1);
    expect(liftDoorsShut(game)).toBe(1);
    expect(game.status).toBe("won");
    expect(game.ending).toBe("unplugged");
  });

  it("the light gets weaker with every wiggle, but it never flickers", () => {
    const game = visitHer();
    standAt(game, IN_FRONT_OF_SOCKET);
    const lights: number[] = [];
    for (let time = 0; time < HER_ROOM.pullTime - 0.1; time += FRAME) {
      hold(game, { use: true }, FRAME);
      lights.push(Math.max(...game.level.light));
    }
    const dips = lights.filter((light, index) => light < lights[index - 1] && light <= lights[index + 1]);
    expect(dips.length).toBeGreaterThan(5);
    expect(dips.length / HER_ROOM.pullTime).toBeLessThan(1);
    const jumps = lights.slice(1).map((light, index) => Math.abs(light - lights[index]));
    expect(Math.max(...jumps)).toBeLessThan(0.05);
  });
});

describe("the run after that", () => {
  it("she was in the router", () => {
    const game = visitHer();
    Object.assign(game, { ending: "unplugged", day: 4 });
    const last = rememberEnding(game);
    expect(last?.ending).toBe("unplugged");
    /* That's one more way out of the 31st of October. */
    expect(dayAfter(last)).toBe(1);
    expect(new Voice(() => 0).greet(last)).toContain("i was in the router");
  });
});

it("she doesn't use capital letters at the start of a sentence, and the program of 2019 always does", () => {
  const hers = [...WELCOME, ...PULLING.map(({ line }) => line), ...LETTING_GO.map(({ line }) => line), LAST_WORDS];
  for (const line of hers) expect(line).not.toMatch(/(^|[.!?] )[A-Z][a-z]/);
  for (const { answer } of QUESTIONS) expect(answer.slice(HELPER.length + 1)).toMatch(/^[A-Z]/);
});
