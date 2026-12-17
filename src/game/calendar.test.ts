import { describe, it, expect } from "vitest";
import { specialDay, clockLine, isNight } from "./calendar";
import { createInitialState, gameReducer } from "./engine";

describe("she knows what time it is", () => {
  const at = (iso: string) => new Date(iso);
  it("night, 13:37, mornings", () => {
    expect(clockLine(at("2026-12-17T03:12:00"))).toBe("it's 03:12. why are you up. go to bed. ...stay a bit.");
    expect(isNight(at("2026-12-17T03:12:00"))).toBe(true);
    expect(clockLine(at("2026-12-17T13:37:00"))).toContain("the minute i was born");
    expect(clockLine(at("2026-12-17T06:30:00"))).toContain("early");
    expect(clockLine(at("2026-12-17T16:00:00"))).toBeNull();
  });

  it("her birthday, and exam season", () => {
    expect(specialDay(at("2026-10-31T12:00:00"))).toBe("birthday");
    expect(specialDay(at("2027-01-15T12:00:00"))).toBe("exams");
    expect(specialDay(at("2027-02-03T12:00:00"))).toBe("exams");
    expect(specialDay(at("2027-03-01T12:00:00"))).toBeNull();
  });

  it("a run on her birthday: cake, and she says so; a run she picked for you: she says so", () => {
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Ghost", today: { day: "birthday", chanPicked: true, clock: null } });
    expect(s.birthday).toBe(true);
    expect(s.player!.inventory.filter((i) => i.name === "Birthday Cake")).toHaveLength(2);
    expect(s.log.join(" ")).toContain("it's my BIRTHDAY");
    expect(s.log.join(" ")).toContain("you're the Ghost today. you look like a Ghost.");
  });
});
