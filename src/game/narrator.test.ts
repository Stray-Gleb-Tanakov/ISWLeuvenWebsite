import { describe, it, expect } from "vitest";
import { narrate } from "./narrator";
import { createInitialState, gameReducer } from "./engine";

describe("a run she narrates", () => {
  it("rewrites the game's lines in her voice, leaves her own alone", () => {
    expect(narrate("Hit! 18 damage.")).toBe("you hit it. 18 damage. adequate.");
    expect(narrate("Door is locked. Find a KEYCARD.")).toBe("locked. like my heart. find a keycard.");
    expect(narrate("You escaped!")).toBe("you ran. i saw that.");
    expect(narrate("Picked up: NanoMed Kit")).toContain("it was on the floor. like you, earlier.");
    expect(narrate("[ISW-Chan] hi")).toBe("[ISW-Chan] hi");
    expect(narrate("")).toBe("");
    expect(narrate("Something Else Happened")).toMatch(/^something else happened/);
  });

  it("walking into a wall gets a line (once in a row)", () => {
    let s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Ghost", narrated: true });
    expect(s.log.join(" ")).toContain("today i'm narrating your run");
    s = { ...s, player: { ...s.player!, x: 1, y: 1 } };
    s = gameReducer(s, { type: "MOVE", dx: 0, dy: -1 });
    s = gameReducer(s, { type: "MOVE", dx: 0, dy: -1 });
    expect(s.log.filter((l) => l.includes("into a wall"))).toHaveLength(1);
  });
});
