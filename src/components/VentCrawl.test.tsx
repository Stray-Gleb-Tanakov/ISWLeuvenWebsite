import { describe, it, expect } from "vitest";
import { crawlFrame } from "./VentCrawl";

describe("the vent crawl", () => {
  it("every frame is the 3D view's size, and the light at the end grows", () => {
    const lit = (t: number) => crawlFrame(t).join("").split("█").length;
    for (const t of [0, 0.3, 0.6, 0.99]) {
      const f = crawlFrame(t);
      expect(f).toHaveLength(20);
      f.forEach((r) => expect([...r]).toHaveLength(64));
    }
    expect(lit(0.9)).toBeGreaterThan(lit(0.1));
  });
});
