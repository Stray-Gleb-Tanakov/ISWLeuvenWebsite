// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { Controls } from "./controls";
import { createPlayer } from "./player";

const STEP = 1 / 60;
let controls: Controls;

function createControls(hasMouse: boolean) {
  const canvas = document.createElement("canvas");
  Object.defineProperty(document, "pointerLockElement", {
    value: hasMouse ? canvas : null,
    configurable: true,
  });
  document.exitPointerLock = () => undefined;
  controls = new Controls(canvas, () => true);
  controls.attach();
}

function moveMouse(movementX: number, movementY: number) {
  const event = new MouseEvent("mousemove");
  Object.defineProperty(event, "movementX", { value: movementX });
  Object.defineProperty(event, "movementY", { value: movementY });
  window.dispatchEvent(event);
}

const pressKey = (code: string) => window.dispatchEvent(new KeyboardEvent("keydown", { code }));

afterEach(() => controls.detach());

it("the mouse looks to the sides, and up when it moves away from the player", () => {
  createControls(true);
  moveMouse(100, -50);
  const input = controls.readInput(createPlayer(), STEP);
  expect(input.turn).toBeGreaterThan(0);
  expect(input.look).toBeGreaterThan(0);

  const next = controls.readInput(createPlayer(), STEP);
  expect(next.turn).toBeCloseTo(0);
  expect(next.look).toBeCloseTo(0);
});

it("the mouse does nothing while the game doesn't have it", () => {
  createControls(false);
  moveMouse(100, -50);
  expect(controls.readInput(createPlayer(), STEP).look).toBeCloseTo(0);
});

it("space jumps, shift runs, and G lifts the weapon like the right mouse button", () => {
  const readKey = (code: string) => {
    createControls(true);
    pressKey(code);
    const input = controls.readInput(createPlayer(), STEP);
    controls.detach();
    return input;
  };
  expect(readKey("Space")).toMatchObject({ jump: true, run: false, raise: false });
  expect(readKey("ShiftLeft")).toMatchObject({ jump: false, run: true });
  expect(readKey("KeyG")).toMatchObject({ raise: true });
  expect(readKey("KeyR")).toMatchObject({ reload: true });
});
