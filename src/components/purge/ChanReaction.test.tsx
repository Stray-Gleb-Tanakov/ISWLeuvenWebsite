// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { createGame } from "@/game/purge/game";
import ChanReaction from "./ChanReaction";

it("her face stays small, also when the stylesheet is missing", () => {
  const { container } = render(<ChanReaction game={createGame(1)} />);
  const frame = container.firstElementChild as HTMLElement;
  const portrait = container.querySelector("pre") as HTMLElement;
  expect(frame.style.position).toBe("absolute");
  expect(frame.style.maxHeight).toBe("8em");
  expect(frame.style.overflow).toBe("hidden");
  expect(portrait.parentElement!.style.fontSize).toBe("0.24em");
});
