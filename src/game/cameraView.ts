/* Security cameras in the 3D view: the camera itself, high in its corner, and the floor it watches. */

import {
  CAMERA_RANGE,
  cameraFacing,
  cameraOff,
  cameraSees,
  camerasOn,
  spottedBy,
  type Camera,
} from "@/game/cameras";
import type { Sprite } from "@/game/raycaster";
import type { GameState } from "@/game/types";

/* Which way a camera points, as the player sees it. */
type Side = "front" | "left" | "right" | "back";
type Drawing = Pick<Sprite, "art" | "mid" | "near">;

const FRONT: Drawing = {
  art: ["▄▄▄█▄▄▄", "██ ◉ ██"],
  mid: ["   ▐▌   ", "▄▄▄██▄▄▄", "██ ◉◉ ██", "▀▀▀▀▀▀▀▀"],
  near: [
    "       ▐▌       ",
    " ▄▄▄▄▄▄██▄▄▄▄▄▄ ",
    "███▀▀▀▀▀▀▀▀▀▀███",
    "███   ▄██▄   ███",
    "███   ▀██▀   ███",
    "███▄▄▄▄▄▄▄▄▄▄███",
    " ▀▀▀▀▀▀▀▀▀▀▀▀▀▀ ",
  ],
};
const LEFT: Drawing = {
  art: [" ▄▄▄█▄", "◉█████"],
  mid: ["      ▐▌  ", " ▄▄▄▄▄██▄▄", "◉█████████", " ▀▀▀▀▀▀▀▀▀"],
  near: [
    "             ▐▌    ",
    "   ▄▄▄▄▄▄▄▄▄▄██▄▄▄ ",
    "▄██▀▀██████████████",
    "█◉   ██████████████",
    "█◉   ██████████████",
    "▀██▄▄██████████████",
    "   ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀ ",
  ],
};
const BACK: Drawing = {
  art: ["▄▄▄█▄▄▄", "███████"],
  mid: ["   ▐▌   ", "▄▄▄██▄▄▄", "████████", "▀▀▀▀▀▀▀▀"],
  near: [
    "       ▐▌       ",
    " ▄▄▄▄▄▄██▄▄▄▄▄▄ ",
    "████████████████",
    "████████████████",
    "████████████████",
    "████████████████",
    " ▀▀▀▀▀▀▀▀▀▀▀▀▀▀ ",
  ],
};

function mirrorRow(row: string): string {
  const swapped: Record<string, string> = { "▐": "▌", "▌": "▐" };
  return [...row].reverse().map((character) => swapped[character] ?? character).join("");
}

function mirror(drawing: Drawing): Drawing {
  return {
    art: drawing.art.map(mirrorRow),
    mid: drawing.mid?.map(mirrorRow),
    near: drawing.near?.map(mirrorRow),
  };
}

const DRAWINGS: Record<Side, Drawing> = {
  front: FRONT,
  left: LEFT,
  right: mirror(LEFT),
  back: BACK,
};

/* Both directions are eighths of a circle, clockwise from north. */
function visibleSide(cameraDirection: number, playerDirection: number): Side {
  const difference = (cameraDirection - playerDirection + 8) % 8;
  if (difference >= 3 && difference <= 5) return "front";
  if (difference === 0) return "back";
  return difference < 3 ? "right" : "left";
}

function addWarning(drawing: Drawing): Drawing {
  const addBelow = (rows: string[]) => {
    const width = Math.max(...rows.map((row) => row.length));
    return [...rows, "!".padStart(Math.ceil(width / 2))];
  };
  return {
    art: addBelow(drawing.art),
    mid: drawing.mid && addBelow(drawing.mid),
    near: drawing.near && addBelow(drawing.near),
  };
}

/* The middle direction looks into the room, so the corner is the other way. */
function cornerPosition(camera: Camera) {
  const angle = (camera.dirs[1] * Math.PI) / 4;
  const intoRoom = {
    x: Math.sign(Math.round(Math.sin(angle) * 10)),
    y: -Math.sign(Math.round(Math.cos(angle) * 10)),
  };
  return {
    x: camera.x + 0.5 - intoRoom.x * 0.38,
    y: camera.y + 0.5 - intoRoom.y * 0.38,
  };
}

function workingCameras(state: GameState): Camera[] {
  return camerasOn(state, state.player!.floor).filter((camera) => !cameraOff(state, camera));
}

export function cameraSprites(state: GameState, playerDirection: number): Sprite[] {
  const spotter = spottedBy(state);
  return workingCameras(state).map((camera) => {
    const side = visibleSide(cameraFacing(camera, state.turnCount), playerDirection);
    const drawing = camera === spotter ? addWarning(DRAWINGS[side]) : DRAWINGS[side];
    return { ...cornerPosition(camera), ...drawing, color: "red", hangs: true };
  });
}

/* Tiles (y * 1000 + x) in a camera's view. While the player sneaks, only the tiles right under the
   camera are dangerous. */
export function watchedTiles(state: GameState): Map<number, "danger" | "safe"> {
  const isSneaking = state.player!.stealthMode;
  const watched = new Map<number, "danger" | "safe">();
  for (const camera of workingCameras(state)) {
    for (let y = camera.y - CAMERA_RANGE; y <= camera.y + CAMERA_RANGE; y++) {
      for (let x = camera.x - CAMERA_RANGE; x <= camera.x + CAMERA_RANGE; x++) {
        if (!cameraSees(state, camera, x, y)) continue;
        const distance = Math.max(Math.abs(x - camera.x), Math.abs(y - camera.y));
        const key = y * 1000 + x;
        const isDangerous = !isSneaking || distance <= 1 || watched.get(key) === "danger";
        watched.set(key, isDangerous ? "danger" : "safe");
      }
    }
  }
  return watched;
}
