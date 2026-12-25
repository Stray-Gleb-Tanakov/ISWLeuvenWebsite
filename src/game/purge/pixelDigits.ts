/* Painted numbers: three pixels wide and five high. */

const DIGITS = [
  "111101101101111",
  "010110010010111",
  "111001111100111",
  "111001111001111",
  "101101111001001",
  "111100111001111",
  "111100111101111",
  "111001010010010",
  "111101111101111",
  "111101111001111",
];

/* across and down run from 0 to 1 over the digit. */
export function isOnDigit(digit: number, across: number, down: number): boolean {
  if (across < 0 || across >= 1 || down < 0 || down >= 1) return false;
  const pixel = Math.floor(down * 5) * 3 + Math.floor(across * 3);
  return DIGITS[digit % 10][pixel] === "1";
}
