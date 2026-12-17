import { describe, it, expect } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { planEvent, stepEvent, eventActive } from "./events";
import type { GameState } from "./types";

function withEvent(kind: "surge" | "alarm" | "blackout" | "courier"): GameState {
  const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
  return { ...s, floorSteps: 14, floorEvent: { floor: 0, kind, at: 15, until: 0, started: false } };
}

describe("floor events", () => {
  it("about 40% of floors get one, never NEXUS's", () => {
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
    let planned = 0;
    for (let i = 0; i < 300; i++) if (planEvent(s, 2).floorEvent) planned++;
    expect(planned).toBeGreaterThan(80);
    expect(planned).toBeLessThan(160);
    expect(planEvent(s, 5, () => 0).floorEvent).toBeUndefined();
  });

  it("it starts once you've walked far enough, lasts a while, then ends", () => {
    let s = stepEvent(withEvent("surge"));
    expect(eventActive(s, "surge")).toBe(true);
    expect(s.log.join(" ")).toContain("POWER SURGE");
    for (let i = 0; i < 25; i++) s = stepEvent(s);
    expect(eventActive(s, "surge")).toBe(false);
    expect(s.log.join(" ")).toContain("The power comes back");
  });

  it("a courier bot shows up nearby, and pays triple", () => {
    const s = stepEvent(withEvent("courier"));
    const bot = s.enemies.find((e) => e.name === "Courier Bot");
    expect(bot?.bounty).toBe(true);
    expect(s.log.join(" ")).toContain("COURIER BOT");
  });
});
