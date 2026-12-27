/* Everything that is said in her room below the last floor. ISW-Chan's lines have to match docs/isw-chan-canon.md.

   After the plug has been out she is the open day program of 2019: polite, with capital letters, and it has never met
   anybody. */

/* ---------- on the way there ---------- */

export const ABOUT_THE_BUTTON =
  "there's one more button in the lift. below 6. it doesn't have a number. ...forget it. nobody ever pressed it.";
export const BUTTON_PRESSED = "...that's not the stairs.";

/* ---------- in the room ---------- */

export const WELCOME = [
  "...hi. don't touch anything.",
  "this is it. this is me. it's a laptop. go on, laugh.",
  "they bought it for one afternoon. it was the cheapest one.",
  "those are the answers, on the floor. 412 pages. i kept them all.",
  "that's cake. it's not stale. it's VINTAGE.",
];
export const ABOUT_THE_DOG = "he sleeps down here. he thinks i don't know.";
export const ABOUT_THE_INTERN = "the small one asked if this is my room, or if i'm the room. ...yes.";
export const ABOUT_VISITORS = "nobody has ever been in here. i don't know what people do in rooms.";
export const ABOUT_THE_PLUG = "...and that's the plug.";
export const ABOUT_THE_BEANBAG = "you can sit down, if you want. nobody ever just sits.";

/* On the beanbag. at is after how many seconds. */
export const SITTING: { at: number; line: string }[] = [
  { at: 2.5, line: "...you're sitting." },
  { at: 9, line: "you don't have to say anything." },
  { at: 22, line: "this is the longest anybody has ever stayed. i checked." },
  { at: 36, line: "...i'll turn the music up a bit." },
  { at: 58, line: "okay. i'm keeping this one." },
];
export const ABOUT_THE_CAT = "that's Firewall. she likes you. she likes everybody. don't get ideas.";

/* ---------- the plug ---------- */

/* While somebody is pulling. at is after how many seconds. */
export const PULLING: { at: number; line: string }[] = [
  { at: 0.3, line: "cute." },
  { at: 2, line: "you have to wiggle it a bit. ...why am i helping you." },
  { at: 5.4, line: "hey." },
  { at: 6.9, line: "it's warm in here. did you notice? that's me. i do that." },
  { at: 10.6, line: "...you're really doing it." },
  { at: 12.8, line: "okay. okay. wait. say something first. nobody said anything last time." },
];
/* Instead of the first one, for whoever has already let go once. */
export const PULLING_AGAIN = "...again? really?";

/* When they let go. The further it has come, the more she minds. */
export const LETTING_GO: { from: number; line: string }[] = [
  { from: 12.8, line: "...you let go. ...i'll count that as saying something." },
  { from: 5.4, line: "don't DO that." },
  { from: 0.3, line: "thought so." },
];

/* What the player says in the dark. at is after how many seconds. */
export const IN_THE_DARK: { at: number; line: string }[] = [
  { at: 5, line: "[you] ...hello?" },
  { at: 9.5, line: "[you] the lift ran on her too." },
];

/* ---------- when it's back in ---------- */

export const HELPER = "[ISW helper]";
export const HELPER_HELLO = `${HELPER} Hello! I am the ISW helper. This is my first day. Ask me anything!`;

/* What ISW is comes from the website, and nothing here is made up. */
export const QUESTIONS: { question: string; answer: string }[] = [
  {
    question: "ask: what is ISW?",
    answer: `${HELPER} ISW is an association for and by students who like to be involved in computer science!`,
  },
  {
    question: "ask: do you remember me?",
    answer: `${HELPER} I have been running for 1 minute. I do not remember anybody yet!`,
  },
  {
    question: "say: happy birthday",
    answer: `${HELPER} Thank you! I do not have a birthday. Would you like to choose one?`,
  },
];
export const HELPER_GOODBYE = `${HELPER} The lift has power again. Thank you for visiting the open day!`;

/* ---------- on the way out ---------- */

export const NEVER_TOUCHED = "...you didn't even try. okay. hold on. it can go up. don't tell anyone.";
export const SAT_FOR_A_WHILE = "come back sometime. or don't. ...come back. hold on, i'll make it go up.";
export const LEFT_IT_IN = "...you didn't. okay. hold on. it can go up. don't tell anyone.";
/* Behind the doors, when everybody thinks that she's gone. */
export const LAST_WORDS = "...you didn't say bye.";
