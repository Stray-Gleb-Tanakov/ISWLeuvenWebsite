import { describe, expect, it } from "vitest";
import { cameraSees, camerasOn } from "./cameras";
import { cameraSprites, watchedTiles } from "./cameraView";
import { createInitialState, gameReducer } from "./engine";
import { raycast, type Sprite } from "./raycaster";

const ROOM = ["#########", ...Array<string>(7).fill("#.......#"), "#########"];
const WIDTH = 64;
const HEIGHT = 28;

function look(sprites: Sprite[], watched?: Map<number, "danger" | "safe">) {
  return raycast(ROOM, 4.5, 6.5, -Math.PI / 2, WIDTH, HEIGHT, sprites, undefined, { watched });
}

function rowsWith(view: ReturnType<typeof look>, className: string): number[] {
  return view.flatMap((row, index) => (row.some((cell) => cell.cls === className) ? [index] : []));
}

describe("cameras in the 3D view", () => {
  it("hang in the top half of the picture, where other things stand in the bottom half", () => {
    const thing: Sprite = { x: 4.5, y: 2.5, art: ["█"], color: "red" };
    const standing = rowsWith(look([thing]), "rc-sprite-red");
    const hanging = rowsWith(look([{ ...thing, hangs: true }]), "rc-sprite-red");
    expect(Math.min(...standing)).toBeGreaterThan(HEIGHT / 2);
    expect(Math.max(...hanging)).toBeLessThan(HEIGHT / 2);
  });

  it("colour the floor they watch red, and nothing else", () => {
    expect(rowsWith(look([]), "rc-watched-near")).toHaveLength(0);
    const watched = new Map([[4 * 1000 + 4, "danger" as const]]);
    const redRows = rowsWith(look([], watched), "rc-watched-near");
    expect(redRows.length).toBeGreaterThan(0);
    expect(Math.min(...redRows)).toBeGreaterThan(HEIGHT / 2);
  });

  it("mark exactly the tiles that set off the alarm, until the cable is pulled", () => {
    const state = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
    const cameras = camerasOn(state, 0);
    const watched = watchedTiles(state);
    expect(cameraSprites(state, 0)).toHaveLength(cameras.length);
    state.maps[0].forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const isSeen = cameras.some((camera) => cameraSees(state, camera, x, y));
        expect(watched.has(y * 1000 + x)).toBe(isSeen);
      }
    });

    const allOff = { ...state, camerasOff: cameras.map((camera) => camera.id) };
    expect(watchedTiles(allOff).size).toBe(0);
    expect(cameraSprites(allOff, 0)).toHaveLength(0);
  });
});
