/* For things that only exist on the screen. The rules use game.random, so that a seed always gives the
   same game. */

export function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
