/* How much light falls on each cell of the 3D view when the floor is dark. */

/* 0 is black, 4 is fully lit. */
export type LightLevel = 0 | 1 | 2 | 3 | 4;
export const FULL_LIGHT = 4;

/* Half the height of the beam compared to the screen. The view is wider than it is tall. */
const BEAM_RADIUS = 0.62;
const VIEW_HEIGHT_RATIO = 0.7;

/* Without a flashlight only what's right next to the player is faintly visible. */
function touchLight(distance: number): LightLevel {
  if (distance < 1.2) return 2;
  return distance < 2 ? 1 : 0;
}

/* across and down are the position on the screen, both from 0 to 1. */
function beamLight(across: number, down: number, distance: number, range: number): LightLevel {
  if (distance >= range) return 0;
  const x = across * 2 - 1;
  const y = (down * 2 - 1) * VIEW_HEIGHT_RATIO;
  const fromCentre = Math.hypot(x, y) / BEAM_RADIUS;
  const strength = Math.max(0, 1 - fromCentre ** 2) * (1 - distance / range) ** 0.6;
  if (strength > 0.6) return 4;
  if (strength > 0.38) return 3;
  if (strength > 0.18) return 2;
  return strength > 0.05 ? 1 : 0;
}

export function lightLevel(
  across: number,
  down: number,
  distance: number,
  flashlightRange: number,
): LightLevel {
  const touch = touchLight(distance);
  const beam = beamLight(across, down, distance, flashlightRange);
  return beam > touch ? beam : touch;
}
