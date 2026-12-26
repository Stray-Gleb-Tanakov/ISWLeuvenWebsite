/* There is a word that changes the game for whoever types it. It isn't written down in here, only what is left of
   it after a lot of mixing, and nobody can turn that back into the word. If you found this file: nice try. Please
   don't write the word down anywhere else in the code either, there is a test that looks for it. */

const WORD_LENGTH = 7;
const MIXED_WORD = "a0790757c9f91849";
/* It takes a moment on purpose. Nobody notices that with one word, but it hurts with all the words there are. */
const ROUNDS = 4000;

const toHex = (value: number) => (value >>> 0).toString(16).padStart(8, "0");

export function mixWord(word: string): string {
  let left = 0x9e3779b9;
  let right = 0x85ebca6b;
  for (let round = 0; round < ROUNDS; round++) {
    for (let index = 0; index < word.length; index++) {
      const letter = word.charCodeAt(index) + round;
      left = Math.imul(left ^ letter, 2654435761) ^ (right >>> 15);
      right = Math.imul(right ^ letter, 1597334677) ^ (left >>> 13);
    }
  }
  return toHex(left) + toHex(right);
}

/* The last letters that were typed, after one more key. Keys like Shift don't have a letter. */
export function rememberTyping(typed: string, key: string): string {
  if (key.length !== 1) return typed;
  return (typed + key.toLowerCase()).slice(-WORD_LENGTH);
}

export function isSecretWord(typed: string, mixedWord = MIXED_WORD): boolean {
  return typed.length === WORD_LENGTH && mixWord(typed) === mixedWord;
}
