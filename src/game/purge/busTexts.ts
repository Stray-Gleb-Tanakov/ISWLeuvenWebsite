/* Everything that is said about line 2, and on it.

   The voice announces the stops, with capital letters, like it always has. When it thinks that nobody is
   listening it talks like somebody else. Who that is, is never said anywhere: not here, not by her, and not on
   the screen. */

/* ---------- the sign at the stop ---------- */

export const SIGN = {
  firstTime: "a bus stop. the next one comes in 412 minutes.",
  later: (minutes: number) => `the bus stop. ${minutes} minutes now.`,
  soon: (minutes: number) => `${minutes} minutes. ...it's really counting.`,
  comes: "there's a light coming. it's walking like it knows where it's going.",
  here: "...no way.",
  missed: "it's leaving. ...412 minutes.",
};
/* From this many minutes on it isn't a joke any more. */
const SOON = 60;

export function lineOnSign(minutes: number, isFirstTime: boolean): string {
  if (isFirstTime) return SIGN.firstTime;
  return minutes <= SOON ? SIGN.soon(minutes) : SIGN.later(minutes);
}

/* ---------- on the way ---------- */

const VOICE = "[line 2]";

/* What the player says, and what the voice says to that. promises: the player has given their word. */
export interface Answer {
  says: string;
  reply: string[];
  promises?: boolean;
}

export type QuestionId = "waited" | "somebody" | "lastStop";

export interface Question {
  id: QuestionId;
  asks: string;
  answers: Answer[];
  /* For somebody who doesn't say anything. */
  silence: string[];
}

export const QUESTIONS: Record<QuestionId, Question> = {
  waited: {
    id: "waited",
    asks: `${VOICE} 412 minutes. what did you do all that time?`,
    answers: [
      { says: "i slept.", reply: [`${VOICE} good. i never know if people do that, out there.`] },
      { says: "i had stuff to do.", reply: [`${VOICE} and then you came back. in between the stuff.`] },
      {
        says: "i forgot about it, to be honest.",
        reply: [`${VOICE} that's fine. it came anyway. that's the nice thing about a bus.`],
      },
    ],
    silence: [`${VOICE} it's a long time to explain. never mind.`],
  },
  somebody: {
    id: "somebody",
    asks: `${VOICE} is somebody waiting for you, where you're going?`,
    answers: [
      { says: "yeah.", reply: [`${VOICE} then i'll tell it to walk faster. ...it doesn't listen to me.`] },
      { says: "not any more.", reply: [`${VOICE} ...okay. then we're not late for anything.`] },
      {
        says: "why do you want to know?",
        reply: [`${VOICE} nobody's ever on here long enough to ask.`],
      },
    ],
    silence: [`${VOICE} sorry. that's not a question for a bus.`],
  },
  lastStop: {
    id: "lastStop",
    asks: `${VOICE} if you find out what it's called. would you come and tell me?`,
    answers: [
      {
        says: "okay. i promise.",
        reply: [`${VOICE} people say that.`, `${VOICE} ...okay. i'll remember that you said it.`],
        promises: true,
      },
      { says: "i don't think i'm coming back.", reply: [`${VOICE} no. ...thanks for not lying about it.`] },
      {
        says: "maybe it's just called 'last stop'.",
        reply: [`${VOICE} that's what the driver said.`, `${VOICE} he never came back to check, either.`],
      },
    ],
    silence: [`${VOICE} it's fine. it was a stupid question.`],
  },
};

/* One after the other. pause: seconds of nothing after it, on top of the time to read it. */
export type BusStep =
  | { says: string; pause?: number }
  | { asks: QuestionId }
  /* The windows go white, and later it gets down on its knees again. */
  | { does: "storm" | "kneel" };

export const PLEASE_SIT = `${VOICE} Please sit down. It limps a bit.`;

export const RIDE: BusStep[] = [
  { says: `${VOICE} Line 2. Please hold on. It gets up now.`, pause: 4 },
  { says: "[you] there were more people in the windows.", pause: 4 },
  { says: `${VOICE} Next stop: Boiler House.`, pause: 4 },
  { says: `${VOICE} Nobody gets off at Boiler House.`, pause: 5 },
  { says: `${VOICE} Next stop: The Lake.`, pause: 6 },
  { says: `${VOICE} ...you're still on.`, pause: 3 },
  { says: `${VOICE} people read the sign, and laugh, and then they walk. you waited.`, pause: 2 },
  { asks: "waited" },
  { says: `${VOICE} Next stop: Racks.`, pause: 6 },
  { says: `${VOICE} there used to be four more. the driver got off first.`, pause: 3 },
  { says: `${VOICE} i say the name, and then they get up. that's all i do. i tell people when they can go.`, pause: 5 },
  { says: `${VOICE} he's still here. he's never said why. i think he likes the heating.`, pause: 8 },
  { asks: "somebody" },
  { does: "storm" },
  { says: `${VOICE} this is further than anybody goes.`, pause: 6 },
  { says: `${VOICE} Next stop:`, pause: 4 },
  { says: `${VOICE} ...there's nothing written here.`, pause: 3 },
  { says: `${VOICE} i know all the others by heart. nobody ever came back to tell me what this one's called.`, pause: 2 },
  { asks: "lastStop" },
  { does: "kneel" },
  { says: `${VOICE} Last stop. Please don't leave anything behind.` },
];

/* On the way out. */
export const BYE = { says: "bye.", reply: `${VOICE} ...nobody ever says that to a bus.` };
export const LAST_STOP = "[you] that's... my house. the last stop is my house.";

/* The man with the mug. He never says anything. */
export const HE_NODS = "[you] he nodded. i think.";

/* ---------- somebody remembers ---------- */

/* What ISW-Chan says on the floors after that. She has no idea why she knows this. */
export const DRY_CLOTHES = "...you're dry. everybody else comes in here frozen. why are you dry.";
export const REMEMBERS: Record<"waited" | "somebody", string[]> = {
  waited: [
    "you look rested. i heard you slept. ...i mean, i can tell.",
    "you have a lot of stuff to do, don't you. ...never mind how i know.",
    "you forget things. it's okay. some of them come anyway.",
  ],
  somebody: [
    "after this you go up, okay? you said somebody's waiting. ...you said that to SOMEBODY.",
    "if nobody's waiting up there. there's a light on down here. i'm only saying.",
    "you always ask a question back. i like that. don't tell anyone.",
  ],
};

/* In the morning, for somebody who gave their word and walks past the stop. */
export const REMINDER = "...didn't you promise somebody something. i wouldn't know.";

export const KEEPS_WORD = {
  hint: "tell her what the last stop is called",
  lines: [
    "[you] the last stop of line 2. it's my house.",
    "...what bus.",
    "...it doesn't have a name? it's just where you live?",
    "that's a good name for a stop.",
    "...you came all this way to say that.",
  ],
};
