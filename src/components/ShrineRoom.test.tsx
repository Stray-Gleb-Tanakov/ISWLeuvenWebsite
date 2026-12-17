// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup, screen } from "@testing-library/react";
import ShrineRoom from "./ShrineRoom";

afterEach(cleanup);
const click = (label: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: label }));

describe("her shrine (click to search)", () => {
  it("corkboard -> candles 4,1,2 -> brass key -> middle drawer -> 3110 opens the box", () => {
    const solved = vi.fn();
    render(<ShrineRoom onSolved={solved} onLeave={() => {}} solvedBefore={false} />);
    click("corkboard");
    expect(screen.getByText(/the number of times i answered/)).toBeTruthy();

    click(/middle drawer/);
    expect(screen.getByText(/Locked\. A tiny brass keyhole/)).toBeTruthy();

    click("candle 1"); // wrong first
    expect(screen.getByText(/Wrong order/)).toBeTruthy();
    click("candle 4"); click("candle 1"); click("candle 2");
    click("take the brass key");
    click(/middle drawer/);
    expect(screen.getByText(/day first, always/)).toBeTruthy();

    for (let i = 0; i < 3; i++) click(/digit 1:/);
    click(/digit 2:/);
    expect(solved).not.toHaveBeenCalled();
    click(/digit 3:/);
    expect(solved).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/you found it\. fine\. FINE/)).toBeTruthy();
  });

  it("the stuck drawer gives on the third pull; Escape leaves", () => {
    const leave = vi.fn();
    render(<ShrineRoom onSolved={() => {}} onLeave={leave} solvedBefore={false} />);
    click(/bottom drawer/); click(/bottom drawer/);
    expect(screen.queryByText(/VISITOR/)).toBeNull();
    click(/bottom drawer/);
    expect(screen.getByText(/VISITOR/)).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(leave).toHaveBeenCalled();
  });
});
