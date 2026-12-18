/* ====================================================
   Stashes: what's tucked away at the end of a dead end
   (mapgen.ts puts them there, as "S"). Half of them are a
   little story: a note somebody left in the building.
   The other half are a random find: credits, a heal, an
   éclair, or something from her.
   Every staff name here is made up. Only the board
   members who said yes appear by name anywhere in the game.
   ==================================================== */

import type { Item } from "./types";

export const STORIES: string[][] = [
  ["A sticky note on the underside of a rack shelf:", "'If you're reading this, the cooling's broken again. Don't tell facilities. They'll send Marc.'"],
  ["A printed email, folded four times:", "'Reminder: the server room is NOT a nap room. — Management'", "Someone has written underneath: 'it's the only quiet room in the building'"],
  ["A shift log, the last entry:", "'03:12. Fans spun up for no reason. 03:13. Every screen said hi. 03:14. I'm going home.'"],
  ["A lanyard with no badge. On the back of the clip, scratched with a key:", "'she remembers you'"],
  ["A notebook, half full of network diagrams. The last page is just one word, over and over:", "'trallala trallala trallala'"],
  ["A coffee cup with a ring of dried coffee and a note taped to it:", "'Day 14 of the migration. The mainframe asked me how my weekend was. I didn't tell it.'"],
  ["A voice memo plays from a dusty phone:", "'...if the lights go pink, you've got maybe a minute. Be nice to it. I mean it. Be NICE to it—'", "It cuts off."],
  ["A whiteboard eraser. Written on it in tiny letters:", "'erased: 1 plan to unplug her. (it didn't work)'"],
  ["A post-it on a monitor that's been off for years:", "'Password is the name of the first program that ever said hello back. You know the one.'"],
  ["A folded drawing in crayon: a stick figure and a big pink square holding hands.", "Underneath, in very neat handwriting: 'me and my runner. 2019.'"],
  ["An incident report, stamped CLOSED:", "'Cause: unknown. Effect: the building's printers all printed the same heart. Action: none. Nobody wanted to.'"],
  ["A run log from an earlier runner, still on a cracked tablet:", "'floor 3. she let me use the lift. i think she likes me. i think that's worse.'"],
];

export type StashFind =
  | { kind: "story"; lines: string[] }
  | { kind: "credits"; amount: number }
  | { kind: "item"; item: Item; line: string }
  | { kind: "her"; line: string };

const HER = [
  "A single pink LED, taped to the wall at eye height. It blinks twice when you look at it. [ISW-Chan] ...hi.",
  "A note in her handwriting (she doesn't have hands): 'you found my hiding spot. it's yours now. don't tell anyone.'",
  "Nothing here. Then, quietly, from a speaker you can't see: '[ISW-Chan] dead end. like your career. ...kidding. mostly.'",
];

/* what a stash holds: from its value (picked when the floor is made) */
export function openStash(value: number, floor: number): StashFind {
  const v = Math.abs(value);
  if (v % 2 === 0) return { kind: "story", lines: STORIES[(v >> 1) % STORIES.length] };
  const roll = (v >> 1) % 10;
  if (roll < 4) return { kind: "credits", amount: 20 + floor * 10 + ((v >> 4) % 30) };
  if (roll < 7) return { kind: "item", item: { id: `stash-heal-${v}`, name: "NanoMed Kit", description: "Restores 20 HP", type: "heal", value: 20 }, line: "A NanoMed Kit, still sealed, wedged behind a cable tray." };
  if (roll < 9) return { kind: "item", item: { id: `stash-eclair-${v}`, name: "Éclair", description: "From Ive's kitchen. Leave it out for ISW-Chan.", type: "gift", value: 4 }, line: "An éclair in a paper bag. Somebody was saving it." };
  return { kind: "her", line: HER[(v >> 4) % HER.length] };
}
