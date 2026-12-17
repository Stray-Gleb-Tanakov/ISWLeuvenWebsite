/* ====================================================
   Exam season (calendar.ts): after three runs in a day
   she sends you off to study. Say you did, and she'll
   check. One question, four answers. Right: one more run.
   Wrong: "...liar." (and she likes you a little less).
   ==================================================== */

export interface Question { q: string; answer: string; wrong: [string, string, string] }

export const QUESTIONS: Question[] = [
  { q: "binary search on a sorted array is...", answer: "O(log n)", wrong: ["O(n)", "O(n log n)", "O(1)"] },
  { q: "in Python, len([1, [2, 3], 4]) is...", answer: "3", wrong: ["4", "2", "an error"] },
  { q: "make a new git branch and switch to it:", answer: "git checkout -b feature", wrong: ["git branch --go feature", "git commit -b feature", "git push -b feature"] },
  { q: "the default value of an int field in Java:", answer: "0", wrong: ["null", "undefined", "-1"] },
  { q: "what does WHERE do in SQL?", answer: "filters rows", wrong: ["sorts rows", "joins tables", "drops the table (bobby)"] },
  { q: "last in, first out:", answer: "a stack", wrong: ["a queue", "a heap", "a tree"] },
  { q: "0b1011 in decimal:", answer: "11", wrong: ["13", "9", "1011"] },
  { q: "HTTP 404 means...", answer: "Not Found", wrong: ["Forbidden", "Server error", "Moved permanently"] },
  { q: "which one is NOT a primitive type in Java?", answer: "String", wrong: ["int", "boolean", "char"] },
  { q: "looking up a key in a hash map, on average:", answer: "O(1)", wrong: ["O(log n)", "O(n)", "O(n²)"] },
  { q: "in C, i++ evaluates to...", answer: "the old value of i", wrong: ["the new value of i", "nothing", "a pointer to i"] },
  { q: "recursion without a base case ends in...", answer: "a stack overflow", wrong: ["a syntax error", "it just returns 0", "the heat death of the universe (fine)"] },
  { q: "git stash...", answer: "puts your uncommitted changes aside", wrong: ["deletes your branch", "pushes to the remote", "merges main into you"] },
  { q: "in Python, True and not False is...", answer: "True", wrong: ["False", "None", "an error"] },
  { q: "which sort is O(n log n) even in the worst case?", answer: "merge sort", wrong: ["quicksort", "bubble sort", "insertion sort"] },
];

/* A question, with its four answers in a random order */
export function askQuestion(rng: () => number = Math.random): { q: Question; options: string[] } {
  const q = QUESTIONS[Math.floor(rng() * QUESTIONS.length)];
  const options = [q.answer, ...q.wrong];
  for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
  return { q, options };
}
