/* What lies over the whole picture: red edges when hurt, a pink glow for sudo, frost, and white after
   landing in the snow. None of it flickers. */

import { COLUMNS, packColor, ROWS, unpackColor, type Color, type Screen } from "./screen";
import type { Effects } from "./effects";
import { howFrozen } from "./iceWall";
import { fadeOut } from "./morning";
import { frostAt, frostFerns } from "./frostFerns";
import type { Game } from "./types";

const HURT_RED: Color = [150, 12, 14];
const SUDO_PINK: Color = [255, 190, 220];
const FROST: Color = [196, 222, 246];
const WHITE: Color = [226, 234, 246];
const BLACK: Color = [4, 5, 6];
/* Before this much cold there is no frost yet. */
const FROST_STARTS_AT = 30;
const FROST_GROWS = 1.3;

export function drawScreenTint(screen: Screen, game: Game, effects: Effects) {
  const cold = game.snow?.cold ?? 0;
  const outside = Math.max(0, (cold - FROST_STARTS_AT) / (100 - FROST_STARTS_AT));
  /* Slowly at first. */
  const frost = Math.max(outside, howFrozen(game) ** FROST_GROWS);
  const ferns = frost > 0 ? frostFerns() : null;
  const pink = effects.sudoGlow ** 2 * 0.45;
  const white = Math.min(1, effects.whiteout * 1.3);
  const end = fadeOut(game);
  const endColor = game.morning?.choice === "stayed" ? BLACK : WHITE;
  const hasNothing = effects.hurt === 0 && pink === 0 && frost === 0 && white === 0 && end === 0;
  if (hasNothing) return;
  const hurtSide = Math.sin(effects.hurtAngle);

  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const x = (column / COLUMNS) * 2 - 1;
      const y = (row / ROWS) * 2 - 1;
      const edge = Math.max(0, Math.hypot(x * 0.85, y * 0.8) - 0.5) * 1.6;
      /* Strongest on the side the hit came from. */
      const red = Math.min(0.75, edge * (1 + x * hurtSide * 0.8) * effects.hurt);
      const cell = row * COLUMNS + column;
      const ice = ferns ? frostAt(ferns, cell, frost) : 0;
      if (red < 0.02 && pink < 0.01 && ice === 0 && white === 0 && end === 0) continue;
      const mix = (packed: number) => {
        let color = unpackColor(packed);
        if (red > 0) color = blend(color, HURT_RED, red);
        if (pink > 0) color = blend(color, SUDO_PINK, pink);
        if (ice > 0) color = blend(color, FROST, ice);
        if (white > 0) color = blend(color, WHITE, white);
        if (end > 0) color = blend(color, endColor, end);
        return packColor(color[0], color[1], color[2]);
      };
      screen.ink[cell] = mix(screen.ink[cell]);
      screen.paper[cell] = mix(screen.paper[cell]);
    }
  }
}

function blend(from: Color, to: Color, share: number): Color {
  return [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ];
}
