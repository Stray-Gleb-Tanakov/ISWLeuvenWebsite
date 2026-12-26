/* The word itself isn't in here. */

import { describe, expect, it } from "vitest";
import { isSecretWord, mixWord, rememberTyping } from "./secretWord";

const type = (keys: string[]) => keys.reduce(rememberTyping, "");
const EXAMPLE = mixWord("kettles");
const isExample = (keys: string[]) => isSecretWord(type(keys), EXAMPLE);

/* Every file of the shooter, as text. */
const FILES: Record<string, string> = {
  ...import.meta.glob("./*", { query: "?raw", import: "default", eager: true }),
  ...import.meta.glob("../../components/purge/*", { query: "?raw", import: "default", eager: true }),
};

describe("typing a secret word", () => {
  it("works after something else, and in capitals", () => {
    expect(isExample([..."kettles"])).toBe(true);
    expect(isExample([..."wasd kettles"])).toBe(true);
    expect(isExample([..."kkettles"])).toBe(true);
    expect(isExample(["Shift", "K", ..."ettles"])).toBe(true);
  });

  it("doesn't work with half of it, or with a mistake", () => {
    expect(isExample([..."kettle"])).toBe(false);
    expect(isExample([..."kettels"])).toBe(false);
    expect(isExample([..."kett les"])).toBe(false);
  });

  it("can't be read anywhere in the code", () => {
    const words = new Set(Object.values(FILES).flatMap((text) => text.toLowerCase().match(/[a-z]+/g) ?? []));
    const candidates = [...words].filter((word) => word.length === 7);
    expect(candidates.length).toBeGreaterThan(200);
    expect(candidates.filter((word) => isSecretWord(word))).toEqual([]);
  });
});
