// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { openTerminal } from "@/game/purge/commands";
import { createGame } from "@/game/purge/game";
import { openIntercom } from "@/game/purge/intercom";
import { enterSpecialFloor } from "@/game/purge/specialFloors";
import { handleTypingKey, isTyping } from "./typingKeys";

const keyDown = (code: string) => new KeyboardEvent("keydown", { code, cancelable: true });

function addField(): HTMLInputElement {
  const field = document.createElement("input");
  document.body.append(field);
  return field;
}

afterEach(() => document.body.replaceChildren());

it("tab steps away from a terminal, also when the text field has lost the focus", () => {
  const game = createGame(3);
  openTerminal(game, game.terminals[0]);
  expect(isTyping(game)).toBe(true);
  addField();
  expect(document.activeElement).toBe(document.body);
  const tab = keyDown("Tab");
  handleTypingKey(tab, game, null);
  expect(isTyping(game)).toBe(false);
  /* Otherwise the browser takes it, and leaves the page. */
  expect(tab.defaultPrevented).toBe(true);
});

it("tab steps away from an intercom too", () => {
  const game = createGame(3, 1);
  enterSpecialFloor(game, "panelki");
  openIntercom(game, 0);
  expect(isTyping(game)).toBe(true);
  handleTypingKey(keyDown("Tab"), game, addField());
  expect(isTyping(game)).toBe(false);
});

it("any other key goes back to the text field", () => {
  const game = createGame(3);
  openTerminal(game, game.terminals[0]);
  const field = addField();
  const letter = keyDown("KeyH");
  handleTypingKey(letter, game, field);
  expect(document.activeElement).toBe(field);
  expect(letter.defaultPrevented).toBe(false);
  expect(isTyping(game)).toBe(true);
});
