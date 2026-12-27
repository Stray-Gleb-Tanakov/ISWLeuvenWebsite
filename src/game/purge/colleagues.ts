/* Who the people of the Day Shift were. Their number is robot.look, which also decides what they're wearing. On
   the way down nobody can understand what they mutter. On the way back up, in the suit, the player can. */

export interface Colleague {
  name: string;
  work: string;
  /* Nobody says more than this any more. */
  says: string[];
}

export const COLLEAGUES: Colleague[] = [
  { name: "Rita", work: "administration", says: ["is it five yet?", "i only came back for my umbrella."] },
  { name: "Marc", work: "accounting", says: ["it doesn't add up. it never adds up.", "one more page. one more page."] },
  {
    name: "Greet",
    work: "switchboard",
    says: ["please hold. please hold. please hold.", "nobody has called in a very long time."],
  },
  { name: "Willy", work: "maintenance", says: ["i'll fix that light tomorrow.", "who keeps turning it off?"] },
  {
    name: "Hilde",
    work: "personnel",
    says: ["you can't leave before somebody signs.", "everybody gets a card. everybody."],
  },
  { name: "Danny", work: "mail room", says: ["there's a parcel. nobody came for it.", "i didn't open it."] },
  { name: "Carine", work: "archive", says: ["it's under c. i'm sure it's under c.", "don't help me. i'll find it."] },
  { name: "Luc", work: "helpdesk", says: ["i said i'd be late.", "i didn't say how late."] },
  { name: "Annemie", work: "canteen", says: ["the cake is for five o'clock.", "whose birthday was it again?"] },
  { name: "Guido", work: "typing", says: ["dear sir or madam. dear sir or madam.", "kind regards. kind regards."] },
];

/* She stands at the window, see window.ts. */
export const AT_THE_WINDOW: Colleague = {
  name: "Paula",
  work: "reception",
  says: ["it's still snowing.", "he said he'd pick me up at five."],
};
/* Her number. */
export const PAULA = COLLEAGUES.length;

const EVERYBODY = [...COLLEAGUES, AT_THE_WINDOW];

export const colleagueOf = (look: number): Colleague => EVERYBODY[look % EVERYBODY.length];
