/* The ICE and the radiators that can do something about it. The ice itself isn't made of parts, see
   iceWallView.ts. */

import { drawIceWall, type IcePose } from "./iceWallView";
import { tube, type Model } from "./model";
import { radiator } from "./modelsHouse";
import type { Color } from "./screen";

const HANDLE: Color = [170, 44, 40];

export function iceWall(pose: IcePose): Model {
  const draw: NonNullable<Model["special"]>["draw"] = (screen, camera, place, light) => {
    drawIceWall(screen, camera, pose, place, light);
  };
  const [height, radius] = pose.piece ? [0.1, 0.9] : [0.75, 1.7];
  return { parts: [], shadow: pose.piece ? 0.5 : 1.1, special: { height, radius, draw } };
}

/* ---------- a radiator with a valve ---------- */

const PIPE: Color = [176, 170, 156];
const HOT: Color = [255, 128, 60];

/* pressure runs from 0 to 1. The wheel turns with it, and the pipe behind it glows. */
export function valve(pressure: number, isOpen: boolean, time: number): Model {
  const heat = 0.18 + pressure * 0.35 + Math.sin(time * 1.7) * 0.03;
  const turn = isOpen ? time * 5 : pressure * 9;
  const spokes = [0, 1, 2].map((spoke) => {
    const angle = turn + (spoke / 3) * Math.PI;
    const x = Math.cos(angle) * 0.075;
    const z = Math.sin(angle) * 0.075;
    return tube([0.34 - x, 0.09, 0.42 - z], [0.34 + x, 0.09, 0.42 + z], 0.012, HANDLE);
  });
  const parts = [
    ...radiator().parts,
    tube([0.34, 0, 0], [0.34, 0, 0.9], 0.026, PIPE),
    tube([0.34, 0, 0.42], [0.34, 0.09, 0.42], 0.02, PIPE),
    tube([-0.27, -0.03, 0.08], [0.27, -0.03, 0.08], 0.03, HOT, { glow: heat }),
    ...spokes,
  ];
  return { parts, shadow: 0.32 };
}
