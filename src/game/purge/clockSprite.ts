/* A digital clock on a wall. The letters are explained in sprites.ts. */

import { isOnDigit } from "./pixelDigits";

const DIGIT_WIDTH = 3;
const DIGIT_HEIGHT = 5;

function rowOfDigit(digit: number, row: number): string {
  return Array.from({ length: DIGIT_WIDTH }, (_, column) => {
    const isLit = isOnDigit(digit, (column + 0.5) / DIGIT_WIDTH, (row + 0.5) / DIGIT_HEIGHT);
    return isLit ? "r" : "k";
  }).join("");
}

/* text is something like 13:37. */
export function clockRows(text: string): string[] {
  const rows = Array.from({ length: DIGIT_HEIGHT }, (_, row) => {
    const letters = [...text].map((letter) => {
      if (letter === ":") return row === 1 || row === 3 ? "r" : "k";
      return rowOfDigit(Number(letter), row);
    });
    return `@kk${letters.join("k")}kk@`;
  });
  const edge = "@".repeat(rows[0].length);
  const inside = `@${"k".repeat(rows[0].length - 2)}@`;
  return [edge, inside, ...rows, inside, edge];
}
