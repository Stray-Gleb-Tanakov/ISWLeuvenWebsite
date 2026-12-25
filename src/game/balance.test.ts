/* Guards the combat balance: regular fights must cost something, bosses must be beatable
   but not free. Numbers come from simulating a "decent player" with the real reducer
   (see balance.ts). Bounds are loose on purpose: the fights are random. */
import { describe, it, expect } from "vitest";
import { simulateFloor, simulateBoss, COMBAT_CLASSES } from "./balance";
import { CLASS_DATA } from "./data";

// These simulations take long. Without a break in between, the test runner thinks it has crashed.
const takeBreak = () => new Promise((resolve) => setTimeout(resolve));

async function measureClasses<Result>(measure: (cls: (typeof COMBAT_CLASSES)[number]) => Result) {
  const results: Result[] = [];
  for (const cls of COMBAT_CLASSES) {
    await takeBreak();
    results.push(measure(cls));
  }
  return results;
}

describe("combat balance", () => {
  it("regular fights take a few rounds and cost real HP, for every class", async () => {
    for (const cls of COMBAT_CLASSES) {
      await takeBreak();
      const deep = simulateFloor(cls, 3, 120); // enough fights that the average holds still (40 flaked: ~0.52 vs the 0.55 line)
      expect(deep.avgRounds, cls).toBeGreaterThanOrEqual(3);
      expect(deep.avgHpLost, cls).toBeGreaterThan(0.1);  // not a free win
      expect(deep.avgHpLost, cls).toBeLessThan(0.55);    // but not a coin flip either
      expect(deep.winRate, cls).toBeGreaterThan(0.85);
    }
  }, 120000);

  it("bosses are dangerous but beatable", async () => {
    const mini = await measureClasses((cls) => simulateBoss(cls, 4, 60).winRate);
    const final = await measureClasses((cls) => simulateBoss(cls, 5, 60).winRate);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(avg(mini)).toBeLessThan(0.97);
    expect(avg(mini)).toBeGreaterThan(0.5);
    expect(avg(final)).toBeLessThan(0.95);
    expect(Math.min(...final)).toBeGreaterThan(0.2); // no class is hopeless
  }, 120000);

  it("no class is far stronger or weaker than the others against NEXUS", async () => {
    // harder pass (Dec 2026): a decent player beats NEXUS about half the time, every class 48-57%.
    // Fights are random, so the bands are wider than that.
    const final = await measureClasses((cls) => simulateBoss(cls, 5, 250).winRate); // (250 fights: less noise)
    expect(Math.max(...final) - Math.min(...final)).toBeLessThan(0.3);
    expect(Math.min(...final)).toBeGreaterThan(0.3);
    const avg = final.reduce((a, b) => a + b, 0) / final.length;
    expect(avg).toBeGreaterThan(0.38);
    expect(avg).toBeLessThan(0.68); // it's supposed to be hard now
  }, 120000);

  it("deep floors cost real HP per fight now (harder pass)", async () => {
    for (const cls of COMBAT_CLASSES) {
      await takeBreak();
      expect(simulateFloor(cls, 4, 60).avgHpLost, cls).toBeGreaterThan(0.25);
    }
  }, 120000);

  it("no class deletes a mini-boss: specials have a cooldown, and HYDRA takes a real fight", async () => {
    // (Dec 2026: three Cyborg Overclocks in a row used to kill HYDRA)
    for (const cls of COMBAT_CLASSES) {
      await takeBreak();
      expect(CLASS_DATA[cls].skills[0].cooldown, cls).toBeGreaterThanOrEqual(1);
      expect(simulateBoss(cls, 2, 60).avgRounds, cls).toBeGreaterThan(8);
    }
  }, 120000);
});
