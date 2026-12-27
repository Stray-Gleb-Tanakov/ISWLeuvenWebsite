/* The picture is a grid of characters. Every cell has a character, an ink colour and a paper colour
   behind it. printScreen() turns the grid into pixels. */

export const COLUMNS = 300;
export const ROWS = 116;
export const CELL_WIDTH = 5;
export const CELL_HEIGHT = 8;

export type Color = readonly [red: number, green: number, blue: number];

/* Only characters that the game's font has. glyphs.test.ts checks this. */
export const GLYPHS =
  " .:-=+*#%@█▓▒░▀▄│─╱╲/\\|<>oxX·■□▪◊^v!?0123456789" +
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ$&()[]{}~_;,'\"";

const glyphIndexes = new Map([...GLYPHS].map((glyph, index) => [glyph, index]));

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, value));
}

/* Canvas pixels are stored as alpha, blue, green, red. */
export function packColor(red: number, green: number, blue: number): number {
  const packed =
    (255 << 24) | (clampByte(blue) << 16) | (clampByte(green) << 8) | clampByte(red);
  return packed >>> 0;
}

export function unpackColor(packed: number): Color {
  return [packed & 255, (packed >> 8) & 255, (packed >> 16) & 255];
}

export class Screen {
  readonly glyphs = new Uint8Array(COLUMNS * ROWS);
  readonly ink = new Uint32Array(COLUMNS * ROWS);
  readonly paper = new Uint32Array(COLUMNS * ROWS);
  /* How far away the level is in every cell, to hide what stands behind it. */
  readonly depths = new Float32Array(COLUMNS * ROWS);

  /* paperStrength is how bright the paper is compared to the ink. */
  draw(
    column: number,
    row: number,
    glyph: string,
    color: Color,
    brightness = 1,
    paperStrength = 0.5,
  ) {
    if (!isOnScreen(column, row)) return;
    const cell = row * COLUMNS + column;
    const [red, green, blue] = color;
    const paper = brightness * paperStrength;
    this.glyphs[cell] = glyphIndexes.get(glyph) ?? 0;
    this.ink[cell] = packColor(red * brightness, green * brightness, blue * brightness);
    this.paper[cell] = packColor(red * paper, green * paper, blue * paper);
  }

  /* Fills a whole cell with one colour. */
  fill(cell: number, red: number, green: number, blue: number) {
    const color = packColor(red, green, blue);
    this.glyphs[cell] = 0;
    this.ink[cell] = color;
    this.paper[cell] = color;
  }

  /* Light that falls on whatever is already there. share is from 0 to 1. */
  lighten(cell: number, [red, green, blue]: Color, share: number) {
    for (const colors of [this.ink, this.paper]) {
      const [oldRed, oldGreen, oldBlue] = unpackColor(colors[cell]);
      colors[cell] = packColor(oldRed + red * share, oldGreen + green * share, oldBlue + blue * share);
    }
  }

  /* Draws a character and leaves the paper behind it as it was. */
  drawOver(column: number, row: number, glyph: string, color: Color) {
    if (!isOnScreen(column, row)) return;
    const cell = row * COLUMNS + column;
    this.glyphs[cell] = glyphIndexes.get(glyph) ?? 0;
    this.ink[cell] = packColor(...color);
  }
}

/* light from 0, black, to 1, as it is. */
export function dimScreen(screen: Screen, light: number) {
  for (const colors of [screen.ink, screen.paper]) {
    for (let cell = 0; cell < colors.length; cell++) {
      const [red, green, blue] = unpackColor(colors[cell]);
      colors[cell] = packColor(red * light, green * light, blue * light);
    }
  }
}

function isOnScreen(column: number, row: number): boolean {
  return column >= 0 && row >= 0 && column < COLUMNS && row < ROWS;
}

/* ---------- font ---------- */

/* How much ink a pixel gets, from 0 (paper) to 3 (all ink). */
type InkLevel = 0 | 1 | 2 | 3;
const FULL = 3;

/* Blocks and lines are drawn by hand, so that neighbouring cells join without gaps. */
const HANDMADE_GLYPHS: Record<string, (x: number, y: number) => InkLevel> = {
  "█": () => FULL,
  "▓": (x, y) => ((x + y) % 3 === 0 ? 1 : FULL),
  "▒": (x, y) => ((x + y) % 2 === 0 ? 0 : FULL),
  "░": (x, y) => ((x + y * 2) % 4 === 0 ? FULL : 0),
  "▀": (_, y) => (y < CELL_HEIGHT / 2 ? FULL : 0),
  "▄": (_, y) => (y >= CELL_HEIGHT / 2 ? FULL : 0),
  "■": (x, y) => (x > 0 && x < CELL_WIDTH - 1 && y > 0 && y < CELL_HEIGHT - 1 ? FULL : 0),
  "│": (x) => (x === 2 ? FULL : 0),
  "─": (_, y) => (y === 4 ? FULL : 0),
};

/* The ink levels of every character's pixels, one character after the other. */
export type Font = Uint8Array;

export function createFont(family: string): Font {
  const canvas = document.createElement("canvas");
  canvas.width = CELL_WIDTH;
  canvas.height = CELL_HEIGHT;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.fillStyle = "#fff";
  context.font = `bold ${CELL_HEIGHT}px ${family}`;
  context.textBaseline = "middle";
  context.textAlign = "center";

  const pixelsPerGlyph = CELL_WIDTH * CELL_HEIGHT;
  const font = new Uint8Array(GLYPHS.length * pixelsPerGlyph);
  [...GLYPHS].forEach((glyph, index) => {
    const pixels = HANDMADE_GLYPHS[glyph]
      ? drawHandmadeGlyph(glyph)
      : drawFontGlyph(context, glyph);
    font.set(pixels, index * pixelsPerGlyph);
  });
  return font;
}

function drawHandmadeGlyph(glyph: string): Uint8Array {
  const pixels = new Uint8Array(CELL_WIDTH * CELL_HEIGHT);
  for (let y = 0; y < CELL_HEIGHT; y++) {
    for (let x = 0; x < CELL_WIDTH; x++) {
      pixels[y * CELL_WIDTH + x] = HANDMADE_GLYPHS[glyph](x, y);
    }
  }
  return pixels;
}

function drawFontGlyph(context: CanvasRenderingContext2D, glyph: string): Uint8Array {
  context.clearRect(0, 0, CELL_WIDTH, CELL_HEIGHT);
  context.fillText(glyph, CELL_WIDTH / 2, CELL_HEIGHT / 2 + 0.5);
  const { data } = context.getImageData(0, 0, CELL_WIDTH, CELL_HEIGHT);
  const pixels = new Uint8Array(CELL_WIDTH * CELL_HEIGHT);
  for (let index = 0; index < pixels.length; index++) {
    const alpha = data[index * 4 + 3] / 255;
    pixels[index] = Math.min(FULL, Math.round(alpha * 3.4));
  }
  return pixels;
}

/* ---------- pixels ---------- */

/* This runs for every pixel of every frame, so it avoids creating objects. */
export function printScreen(screen: Screen, font: Font, pixels: Uint32Array) {
  const pixelsPerRow = COLUMNS * CELL_WIDTH;
  const pixelsPerGlyph = CELL_WIDTH * CELL_HEIGHT;
  const shades = new Uint32Array(4);

  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const cell = row * COLUMNS + column;
      const paper = screen.paper[cell];
      const ink = screen.ink[cell];
      shades[0] = paper;
      shades[1] = mixPacked(paper, ink, 1 / 3);
      shades[2] = mixPacked(paper, ink, 2 / 3);
      shades[3] = ink;

      let source = screen.glyphs[cell] * pixelsPerGlyph;
      let target = row * CELL_HEIGHT * pixelsPerRow + column * CELL_WIDTH;
      for (let y = 0; y < CELL_HEIGHT; y++) {
        for (let x = 0; x < CELL_WIDTH; x++) {
          pixels[target + x] = shades[font[source + x]];
        }
        source += CELL_WIDTH;
        target += pixelsPerRow;
      }
    }
  }
}

function mixPacked(from: number, to: number, share: number): number {
  const red = (from & 255) + ((to & 255) - (from & 255)) * share;
  const fromGreen = (from >> 8) & 255;
  const green = fromGreen + (((to >> 8) & 255) - fromGreen) * share;
  const fromBlue = (from >> 16) & 255;
  const blue = fromBlue + (((to >> 16) & 255) - fromBlue) * share;
  return ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;
}
