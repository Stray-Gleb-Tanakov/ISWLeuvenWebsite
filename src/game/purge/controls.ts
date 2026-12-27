/* Mouse and keyboard. Keys are read by their position on the keyboard, so WASD also works on AZERTY,
   where those keys are labelled ZQSD. */

import { WEAPON_ORDER } from "./config";
import type { Input, Player, WeaponId } from "./types";

const MOUSE_RADIANS_PER_PIXEL = 0.0022;
const ARROW_KEY_TURN_SPEED = 2.6;
/* Browsers sometimes report one huge jump when the mouse is captured. */
const MAX_MOUSE_JUMP = 400;

export const KEYS = {
  forward: "KeyW",
  left: "KeyA",
  back: "KeyS",
  right: "KeyD",
  crouch: "KeyC",
  use: "KeyE",
  torch: "KeyF",
  reload: "KeyR",
  raise: "KeyG",
  sudo: "KeyQ",
  sit: "KeyX",
} as const;

const KEYS_THAT_SCROLL = ["Tab", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const LEFT_BUTTON = "MouseLeft";
const RIGHT_BUTTON = "MouseRight";
const MOUSE_BUTTONS: Record<number, string> = { 0: LEFT_BUTTON, 2: RIGHT_BUTTON };

export class Controls {
  mouseSpeed = 1;
  private readonly held = new Set<string>();
  /* Pressed since the last step, so that a very short press is never missed. */
  private readonly tapped = new Set<string>();
  private mouseMovement = 0;
  private mouseMovementY = 0;
  private wheelSteps = 0;
  private removeListeners: (() => void) | null = null;

  /* isPlaying decides whether keys and clicks belong to the game or to a menu. */
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly isPlaying: () => boolean,
  ) {}

  attach() {
    const removal = new AbortController();
    const { signal } = removal;
    window.addEventListener("keydown", this.onKeyDown, { signal });
    window.addEventListener("keyup", (event) => this.held.delete(event.code), { signal });
    window.addEventListener("mousemove", this.onMouseMove, { signal });
    window.addEventListener("mousedown", this.onMouseDown, { signal });
    window.addEventListener("mouseup", this.onMouseUp, { signal });
    window.addEventListener("wheel", this.onWheel, { signal, passive: false });
    this.removeListeners = () => removal.abort();
  }

  detach() {
    this.removeListeners?.();
    this.releaseMouse();
  }

  /* Hides the cursor and keeps it in the game. Not every browser allows it, so the arrow keys also
     turn the player. */
  async captureMouse() {
    try {
      await this.canvas.requestPointerLock();
    } catch {
      /* The arrow keys still work. */
    }
  }

  releaseMouse() {
    if (this.hasMouse()) document.exitPointerLock();
  }

  hasMouse(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  clear() {
    this.held.clear();
    this.tapped.clear();
    this.mouseMovement = 0;
    this.mouseMovementY = 0;
    this.wheelSteps = 0;
  }

  isHeld(code: string): boolean {
    return this.held.has(code);
  }

  /* The input for one step of the game. Clears short presses and mouse movement. */
  readInput(player: Player, seconds: number): Input {
    const isDown = (...codes: string[]) =>
      codes.some((code) => this.held.has(code) || this.tapped.has(code));
    const axis = (positive: boolean, negative: boolean) => Number(positive) - Number(negative);

    const arrowTurn = axis(isDown("ArrowRight"), isDown("ArrowLeft"));
    const mouseTurn = this.mouseMovement * MOUSE_RADIANS_PER_PIXEL * this.mouseSpeed;
    const input: Input = {
      forward: axis(isDown(KEYS.forward, "ArrowUp"), isDown(KEYS.back, "ArrowDown")),
      sideways: axis(isDown(KEYS.right), isDown(KEYS.left)),
      turn: mouseTurn + arrowTurn * ARROW_KEY_TURN_SPEED * seconds,
      look: -this.mouseMovementY * MOUSE_RADIANS_PER_PIXEL * this.mouseSpeed,
      crouch: isDown(KEYS.crouch),
      attack: isDown(LEFT_BUTTON, "Enter"),
      raise: isDown(RIGHT_BUTTON, KEYS.raise),
      reload: isDown(KEYS.reload),
      run: isDown("ShiftLeft", "ShiftRight"),
      jump: isDown("Space"),
      torch: isDown(KEYS.torch),
      sudo: isDown(KEYS.sudo),
      sit: isDown(KEYS.sit),
      use: isDown(KEYS.use),
      weapon: this.readWeapon(player),
      choice: this.readChoice(),
    };
    this.tapped.clear();
    this.mouseMovement = 0;
    this.mouseMovementY = 0;
    this.wheelSteps = 0;
    return input;
  }

  private readChoice(): number | undefined {
    const choice = WEAPON_ORDER.findIndex((_, index) => this.tapped.has(`Digit${index + 1}`));
    return choice < 0 ? undefined : choice;
  }

  private readWeapon(player: Player): WeaponId | undefined {
    const byNumber = WEAPON_ORDER.find((_, index) => this.tapped.has(`Digit${index + 1}`));
    if (byNumber || this.wheelSteps === 0) return byNumber;
    const { weapons, weapon } = player;
    const next = weapons.indexOf(weapon) + Math.sign(this.wheelSteps);
    return weapons[(next + weapons.length) % weapons.length];
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (!this.isPlaying()) return;
    if (KEYS_THAT_SCROLL.includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    this.held.add(event.code);
    this.tapped.add(event.code);
  };

  private onMouseMove = (event: MouseEvent) => {
    const isJump = Math.abs(event.movementX) > MAX_MOUSE_JUMP;
    if (!this.hasMouse() || isJump) return;
    this.mouseMovement += event.movementX;
    this.mouseMovementY += event.movementY;
  };

  private onMouseDown = (event: MouseEvent) => {
    const button = MOUSE_BUTTONS[event.button];
    if (!button || !this.isPlaying()) return;
    this.held.add(button);
    this.tapped.add(button);
  };

  private onMouseUp = (event: MouseEvent) => {
    this.held.delete(MOUSE_BUTTONS[event.button]);
  };

  private onWheel = (event: WheelEvent) => {
    if (!this.isPlaying()) return;
    event.preventDefault();
    this.wheelSteps += Math.sign(event.deltaY);
  };
}
