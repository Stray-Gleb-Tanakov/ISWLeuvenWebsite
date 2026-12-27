/* Who lives behind the doors in the courtyard, and what they say. Nobody ever sees them, there are only
   voices. All of them are kind. Some come back in the endings, so what they say has to fit those
   (novella.txt and the others).

   Almost nobody opens. It's the middle of the night, there are robots on the stairs, and they're afraid. Who does
   open, and when, is in hosts.ts.

   A script runs by itself from line to line, once somebody has knocked. The commands in it:
   [waits]   nothing more happens until the next knock
   [opens]   the door opens
   [inside]  goes on when the player has walked in
   [clue]    they know something about the key to the basement
   [light]   they switch off the light and go to bed
   [cups]    somebody puts two cups on a table
   [key]     a key comes out under the door
   [nobody]  nobody lives there
   [robots]  something else does */

/* They only talk through the door. */
export const TALKERS: Record<string, string[]> = {
  internet: ["we already have internet."],
  television: [
    "WHAT? I CAN'T HEAR YOU. THE TV'S ON.",
    "IT'S THE ONE IN THE HOSPITAL. DON'T TELL ME HOW IT ENDS.",
  ],
  child: [
    "one two three four seven nine TEN. ready or not!",
    "...you didn't even hide. you're really bad at this.",
  ],
  sandwich: [
    "mmf. sorry. sandwich.",
    "you look behind every door, don't you? it's okay. i don't mind.",
  ],
  nurse: [
    "it's four in the morning. do you want me to walk you back?",
    "no? okay. put something warm on.",
  ],
  lift: [
    "is it about the lift? we called about the lift in 2019.",
    "somebody did come. he climbed on top of it and we never saw him again.",
  ],
  name: ["who's there?", "no, you have to say a NAME. that's how it works."],
  robot: [
    "if you're a robot, you have to tell me. it's the law.",
    "...you're not saying anything. that's what a robot would do.",
  ],
  baby: ["shh. the baby's asleep.", "SHHH."],
  post: ["is that the post? i've been waiting for a letter since spring."],
  chess: ["knight to f6. ...sorry. i'm playing against the neighbours. through the wall."],
  bulb: ["did you change the bulb on the stairs? somebody always does. we don't know who."],
  plants: ["are you the one who waters the plants on the stairs?", "no? then who does?"],
  sword: ["i can see you through the peephole. is that a sword?", "for PAPER? okay. good night."],
  snow: ["is it still snowing? don't say yes."],
  cake: ["i can't open. there's a cake in the oven. if i open the door it collapses."],
  party: ["the party's upstairs.", "...there's no party. i just say that."],
  stairs: ["did you walk up all those stairs? for ME?", "nobody does that since the lift broke."],
  hum: ["do you hear that humming? every night. it sounds like servers."],
  pizza: ["is that the pizza? finally. i ordered it in 2019."],
  wardrobe: [
    "is it too loud? sorry. i'm moving the wardrobe.",
    "it looked better where it was. it always does.",
  ],
  below: [
    "somebody upstairs moves a wardrobe. every night, back and forth.",
    "don't tell them to stop. when they stop i can't sleep.",
  ],
  lockedIn: ["did you lock yourself out? i locked myself IN. on tuesday.", "it's fine. i have books."],
  crossword: [
    "five letters. 'comes when you don't expect it.' ends with a t.",
    "...guest! thank you. nobody ever knocks when i need a word.",
  ],
  tree: [
    "is it new year already? the tree's still up from the last one.",
    "or the one before that. don't look at me like that.",
  ],
  dog: ["sorry, was that the dog? he never barks.", "he's just surprised that it's for us."],
  knitting: ["wait. how big are your hands?", "...i'll guess. come back in march."],
  phoneCall: [
    "don't go! i've been on the phone for two hours and i want to hang up.",
    "'sorry, there's somebody at the door.' ...thank you. THANK you.",
  ],
  lap: ["i'd open, but the cat's asleep on me.", "it's been four hours. i can't feel my legs. it's nice."],
  birthday: [
    "it's somebody's birthday today. the whole house says so.",
    "nobody remembers whose. so we made a cake, just in case.",
  ],
  bus: ["did you see a bus out there? line 2?", "it's a bit late. only since 2019."],
  latch: [
    "i can't open. the chain's on, and i'm not taking it off.",
    "it's nothing against you. you sound nice.",
  ],
  before: ["the last one who knocked said they were cold too.", "...i'm sorry. i really am."],
  whisper: ["not so loud. they come up when it's loud."],
  gloves: [
    "somebody left their gloves on the stairs. weeks ago. i took them in.",
    "they're on my radiator. they're warm. if you see them, tell them that.",
  ],
  halfOpen: ["i've got my hand on the lock. i have. give me a moment.", "...no. i'm sorry. i can't."],
  shoes: ["it's open! ...no. wait. it isn't. i thought you were somebody else."],
  bread: ["did you bring the bread? ...then who are you?"],
  window: [
    "i saw you from the window. you were standing in the snow for ages.",
    "were you counting the lights? i do that too.",
  ],
};

/* Only for somebody who has lived here for a while. {home} is where that is. */
export const WRONG_DOOR = [
  "you again? you stood here for five minutes once. with your key. in MY door.",
  "you live in {home}. third floor. they all look the same, i know.",
];

/* They let the player in. The first line is through the door, the rest comes from the next room. */
export const HOSTS: Record<string, string[]> = {
  /* Always the first one. */
  saw: [
    "wait. ...it's you, isn't it. i saw you going from door to door.",
    "we all did. everybody stood at the window, and nobody opened.",
    "sit down. i'm sorry it took me so long.",
  ],
  cat: [
    "come in. quick, or the cat gets out.",
    "sit by the radiator. don't mind the cat.",
    "...there's no cat. there used to be.",
  ],
  daughter: [
    "it's open! ...oh. i thought you were my daughter.",
    "sit down anyway. you're cold.",
    "she'll come. she said before new year.",
  ],
  chairs: [
    "come in, come in. you're letting the stairs in.",
    "take the chair that doesn't wobble.",
    "...they both wobble.",
  ],
};

/* On the second floor of the player's own house. It smells of soup on the stairs, and the light stays on. */
export const SOUP_SCRIPT = [
  "who is it? ...no. no, it's late. i don't open when it's dark.",
  "that's only soup, what you're smelling. go home. where's your HAT.",
  "[clue]",
];

export const CARETAKER_SCRIPT = [
  "nobody's home.",
  "[waits]",
  "...fine. it's about the basement, isn't it. it's always about the basement.",
  "[key]",
  "there. bring it back. nobody ever brings it back.",
  "[light]",
];

/* The third floor of the player's own house. It doesn't open. */
export const HOME_SCRIPT = [
  "[cups]",
  "you're early.",
  "[waits]",
  "it's not done yet. go on. i'll leave the light on.",
];
export const NOBODY_SCRIPT = ["[nobody]"];
export const ROBOTS_SCRIPT = ["[robots]", "[opens]"];

export const talkerScript = (lines: string[]) => [...lines, "[clue]", "[light]"];

export function hostScript([throughTheDoor, ...inside]: string[]): string[] {
  return [throughTheDoor, "[opens]", "[inside]", ...inside, "[clue]"];
}

/* What they know about the caretaker: first the house, then the entrance, then the floor. */
export const CLUES = [
  [
    "the key to the basement? ask in house {house}.",
    "the basement? the caretaker has the key. he moved to house {house}.",
  ],
  [
    "the caretaker? the {entrance} entrance. it's the one with the squeaky door.",
    "he lives in the {entrance} entrance. i carried his fridge up once. never again.",
  ],
  [
    "{floor} floor. he'll say nobody's home. just knock again.",
    "he's on the {floor} floor. you have to knock twice. everybody knows that.",
  ],
];

export const ORDINALS = [
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
];
