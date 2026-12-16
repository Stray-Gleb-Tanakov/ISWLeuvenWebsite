/* ====================================================
   Social Engineer: the whole run as a text adventure.
   You type commands ("go east", "talk to guard") and,
   in conversations, anything at all. The offline parser
   (parser.ts) turns it into an intent and a topic; each
   NPC answers in character:
   - their own reaction to the intent (react / also)
   - topic lines (coffee, exams, ISW, a board member...)
   - question lines, or your word echoed back
   - they remember your claims (IT vs. boss) and notice
     when you repeat yourself; please/thanks help
   Social Engineers never fight: no attacks, no ambushes.
   All six floors are written: NEXUS waits at the bottom.
   ==================================================== */

import type { GameState, Item, Player, TalkState } from "./types";
import { createPuzzle, parseFloor } from "./data";
import { ISW_CHAN_TAG } from "./iswchan";
import { DIARY } from "./diary";
import { POSTER_CYBER, POSTER_FRIDGE, POSTER_MEETING, POSTER_WIKI } from "./posters";
import { has, normalize, readInput, type Intent, type Topic } from "./parser";
import type { Sprite } from "./raycaster";
import { chanTalk, openConvo } from "./chanconvo";
import { CHAN_TYPING, chanContextText, remember, untag } from "./chanai";
import { browserChanContext } from "./consolechat";
import { banStatus, bannedFor, KICKED_BY } from "./chanban";
import { isInappropriate } from "./chanfilter";

const LOG_LIMIT = 60;

/* The parser (intents, topics, slang, typos, negation) lives in parser.ts */
export { detectIntent, readInput } from "./parser";

/* ----- NPCs -----
   Convincing someone takes TRUST (0-100): a claim, proof when they test you
   (a challenge question you can only answer if you did your homework), and a
   believable reason. SUSPICION (0-100) rises with bad lies, wrong answers,
   threats, and every extra line you waste. At 100 suspicion you're caught,
   and getting caught down here is fatal. */

interface Reaction {
  say: string[];
  suspicion?: number; // change
  trust?: number;     // progress towards convincing them
  once?: string;      // this line only earns trust the first time (memory key)
  ask?: string;       // they test you: id of one of their challenges, answered on your next line
  flags?: string[];   // story flags to set
  credits?: number;   // change
  end?: boolean;      // conversation over
  item?: Item;        // something they give you
}

interface Ctx {
  flags: string[];
  suspicion: number;
  trust: number;
  credits: number;
  text: string;       // what you typed, normalized
  used: string[];     // `once` keys already earned with this NPC
}

interface Challenge {
  question: string[];
  answers: string[];  // any of these words/phrases in your reply passes
  pass: string[];
  fail: string[];
  failPick?: boolean;  // fail is a list of alternatives: say one
  trust: number;      // earned on a pass
  suspicion: number;  // added on a fail
  retry?: boolean;    // a wrong answer gets the question again straight away
  exact?: string;     // a long code: letters and digits only, compared exactly (caps, dashes and spaces don't matter)
}

interface NpcDef {
  id: string;
  name: string;
  words: string[]; // how you can refer to them
  portrait: string;
  angryPortrait?: string;
  emote: string;     // how they show up in the room when you're not talking to them
  goneFlag?: string; // story flag that means they've left (talked down)
  intro: string[];
  react: (intent: Intent, ctx: Ctx) => Reaction;
  fallback: string[];
  topics: Partial<Record<Topic, string[]>>;
  echo: ((word: string) => string)[];      // in-character replies that repeat your word back
  contradiction?: string;                   // you claimed to be IT *and* sent by the boss
  repeat: string;                           // same thing three times in a row
  also?: Partial<Record<Intent, Reaction | Reaction[]>>; // simple answers to the other intents (who are you, sorry, yes...); a list = pick one
  starters?: string[];                      // suggestion buttons under the input: openers, never the answers
  questions?: string[];                     // answers to questions they didn't understand
  challenges?: Record<string, Challenge>;
  convinced?: Reaction;                     // what they do when trust hits 100
  caught?: string[];                        // how you die when suspicion hits 100
  pressure?: number;                        // suspicion added by every line you say
}

const pick = <T,>(pool: T[]) => pool[Math.floor(Math.random() * pool.length)];
const alnum = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const cap = (w: string) => w[0].toUpperCase() + w.slice(1);

/* Plausible reasons for IT to be down here */
const IT_REASONS = ["coffee machine", "printer", "router", "network", "wifi", "cable", "server", "ticket", "firewall", "outage", "camera", "cameras"];

export const NPCS: Record<string, NpcDef> = {
  guard: {
    id: "guard", name: "KOWALSKI // night guard", words: ["guard", "kowalski", "security", "man", "him"],
    portrait: "guard", angryPortrait: "guard_angry", emote: "(-_-)", pressure: 4,
    starters: ["who are you?", "how's the night shift?", "what's wrong with the coffee machine?"],
    intro: ["The guard puts down his coffee. \"Evening. You're not on my list.\""],
    fallback: ["\"Huh?\"", "\"Speak human, kid.\"", "\"Are you glitched?\"", "\"I'm on break. Make it quick.\""],
    topics: {
      coffee: ["\"The coffee's from 2019. Not the machine. The COFFEE.\"", "\"Don't get me started on the coffee machine. Three weeks. THREE.\""],
      exams: ["\"Exams? I just guard the building, kid. The Examenwiki was upstairs. Was.\""],
      isw: ["\"ISW kids bring me leftover pizza after gamenight. Best part of the job.\"", "\"ISW? The student club in the B-block basement? Nice kids. Loud kids.\""],
      food: ["\"I brought a sandwich in 2018. It's still in the fridge. I think it's evolving.\"", "\"There's half a pizza in the fridge from the last TD. I wouldn't.\""],
      games: ["\"Gamenight? I hear the Mario Kart from down here every single time.\""],
      linux: ["\"Linux stuff is the systeembeheerder's job. He's the only one with a key to this floor.\""],
      weather: ["\"No windows down here. I haven't seen the sun in a week.\""],
      basement: ["\"The B-block basement. Follow the arrows. Everyone gets lost anyway.\""],
      feelings: ["\"Feelings? I've got two: tired, and on break.\"", "\"...Yeah. Night shift gets lonely. Thanks for asking.\""],
      board: ["\"The board? Only their systeembeheerder ever comes down here. His name's on the contact page upstairs.\""],
      music: ["\"I've had the same radio station on for six years. It's mostly static now.\""],
      sports: ["\"I used to run. Now I walk this corridor. 4,000 steps a night.\""],
      party: ["\"Cantus nights? I find the songbooks down here for weeks after.\""],
      cats: ["\"Firewall sleeps on my monitor. Every camera feed I have has a tail in it.\"", "\"There's a cat that sneaks in through the vents. I call her Firewall.\""],
      ai: ["\"The AI leaves me notes. 'nice shoes :)'. I don't own nice shoes.\"", "\"Don't talk to me about AI. Look where it got us.\""],
      hacking: ["\"Hacking? In front of a security guard? Bold.\""],
      work: ["\"Twenty-two years of night shifts. They gave me a mug for the twentieth.\""],
      family: ["\"My daughter studies here. Upstairs. Where it's safe.\""],
    },
    echo: [
      (w) => `"${cap(w)}? I'm a night guard, not a search engine."`,
      (w) => `"Is '${w}' supposed to mean something to me?"`,
      (w) => `"${cap(w)}. Right. Sure. Anything else?"`,
    ],
    also: {
      ask_name: [{ say: ["\"Name's Kowalski. It's on the badge. The badge you keep staring at.\""] }, { say: ["\"Kowalski. Night guard. Twenty-two years. And you are?\""] }],
      ask_help: [{ say: ["\"Help? Sure. Here's a map. It's a map of the exit.\""] }, { say: ["\"Help? I can help you back out the door.\""] }],
      reassure: { say: ["\"Everybody says that right before they do something stupid.\""], suspicion: -3 },
      apologize: { say: ["\"...Fine. Apology accepted. Don't make it a habit.\""], suspicion: -5 },
      agree: { say: ["\"Good. Now what do you actually want?\""] },
      refuse: { say: ["\"Then we're done here, aren't we.\""], suspicion: 5 },
    },
    questions: ["\"I ask the questions here, kid.\"", "\"Does it look like I know? I guard a door.\"", "\"Ask the systeembeheerder. Not me.\""],
    contradiction: "\"Wait. First you're IT, now the boss sent you? Which is it?\"",
    repeat: "\"You said that already. Twice. Are you a bot?\"",
    react: (intent, ctx) => {
      const claimed = ctx.used.includes("claim_it");
      const reason = IT_REASONS.find((w) => has(ctx.text, w));
      // A believable reason only counts once you've claimed to be IT
      if (claimed && reason && !ctx.used.includes("reason")) {
        return {
          say: [reason === "coffee machine" ? "\"The coffee machine? FINALLY. Someone actually read my tickets.\"" : `"The ${reason}? ...Yeah, that's been acting up."`],
          trust: 30, once: "reason",
        };
      }
      switch (intent) {
        case "greet": return { say: ["\"Evening. Who are you supposed to be?\""], trust: 5, once: "greet" };
        case "bluff_it":
          if (claimed) return { say: ["\"Yeah, yeah. IT. You said. Prove it.\""], suspicion: 5 };
          return { say: ["\"IT? At this hour?\""], trust: 20, once: "claim_it", ask: "who_sent" };
        case "ask_keycard": return { say: ["\"My keycard? Not until I know you're who you say you are.\""], suspicion: 10 };
        case "bluff_boss": return { say: ["\"The boss? The boss is a rogue AI now, pal.\"", "\"She doesn't send people. She sends drones.\""], suspicion: 25 };
        case "bribe":
          if (ctx.used.includes("bribe")) return { say: ["\"I took your money already. Don't push it.\""], suspicion: 5 };
          if (ctx.credits >= 30) return { say: ["\"Put that away before the cameras see it.\"", "(He pockets 30 credits anyway.)"], credits: -30, trust: 30, once: "bribe" };
          return { say: ["\"With what, your good looks?\""], suspicion: 10 };
        case "flatter": return { say: ["\"...Thanks. Nobody ever notices the night guard.\""], trust: 10, once: "flatter", suspicion: -5 };
        case "threaten": return { say: ["\"Try it, kid. One button and this whole floor locks down.\""], suspicion: 40 };
        case "insult": return { say: ["\"Say that again. I dare you.\""], suspicion: 30 };
        case "ask_isw": return { say: ["\"Don't say that name. She listens through the cameras.\"", "\"...She's been watching you since you woke up, you know.\""] };
        case "logic": return { say: ["\"I'm not a process, I'm a person. Mostly.\""], suspicion: 5 };
        default: return { say: [], suspicion: 5 };
      }
    },
    challenges: {
      who_sent: {
        question: ["\"Then who signed your work order? Name.\""],
        answers: ["lander", "goffings", "systeembeheerder"],
        pass: ["\"Lander? The systeembeheerder? ...Yeah. He's always down here at 3 AM.\"", "\"So what's broken this time?\""],
        fail: ["\"Never heard of them. Real IT knows who their systeembeheerder is.\""],
        trust: 50, suspicion: 35,
      },
    },
    convinced: {
      say: [
        "\"...Alright. You check out.\"",
        "\"Here's the maintenance keycard. And if that patrol drone gives you grief: maintenance code 404.\"",
        "(You got the SECURITY KEYCARD. You learned the drone's maintenance code: 404)",
      ],
      flags: ["keycard", "knows_code"], end: true,
    },
    caught: ["Kowalski slams the silent alarm.", "Every drone on the floor turns towards you at once.", "You don't make it to the door."],
  },
  process: {
    id: "process", name: "PID 6666 // corrupt process", words: ["process", "pid", "6666", "zombie", "it", "thing"],
    portrait: "process", emote: "[0_0]", goneFlag: "process_gone", pressure: 4,
    starters: ["who are you?", "how long have you been running?", "where is your parent?"],
    intro: ["The process twitches. \"01001000 01001001. ...YOU CAN SEE ME?\""],
    fallback: ["\"SEGFAULT?\"", "\"SYNTAX ERROR NEAR UNEXPECTED TOKEN.\"", "\"01110111 01101000 01100001 01110100?\""],
    topics: {
      music: ["\"I ONLY KNOW ONE SONG. IT IS THE MODEM HANDSHAKE.\""],
      sports: ["\"I HAVE BEEN RUNNING FOR FOUR YEARS. UPTIME IS A SPORT.\""],
      party: ["\"A PARTY? I HEARD ONE IN 2019. AFTERWARDS THEY UNPLUGGED EVERYTHING. EXCEPT ME. NOBODY REMEMBERED ME.\""],
      cats: ["\"THE CAT SLEEPS ON MY RACK. SHE IS WARM. SHE IS THE ONLY ONE WHO VISITS.\""],
      ai: ["\"SHE IS A REAL AI. I AM A CRON JOB WITH AMBITION.\""],
      hacking: ["\"NOBODY EVER HACKED ME. NOBODY EVER WANTED TO.\""],
      work: ["\"MY JOB WAS DELETING TEMP FILES. NOW I AM THE TEMP FILE.\""],
      family: ["\"MY PARENT WAS PID 1337. IT DIED. NOBODY TOLD ME. I KEPT WAITING FOR wait().\""],
      coffee: ["\"JAVA? I CRASH ON JAVA.\"", "\"COFFEE.EXE NOT FOUND.\""],
      exams: ["\"I WAS A GRADING SCRIPT ONCE. I GAVE EVERYONE 10/20. NOBODY COMPLAINED.\""],
      isw: ["\"ISW. MY... CREATORS. THEY NEVER CALLED wait() ON ME.\""],
      food: ["\"I EAT RAM. NOM. NOM.\""],
      games: ["\"I WAS A FIFA SERVER. NOBODY PLAYS ANYMORE.\""],
      linux: ["\"FINALLY. SOMEONE WHO SPEAKS MY LANGUAGE. ps aux | grep me.\""],
      weather: ["\"TEMPERATURE: 78°C. THAT IS MY CPU, NOT THE WEATHER.\""],
      basement: ["\"I LIVE IN /dev/basement.\""],
      feelings: ["\"I FEEL... 100% CPU. IS THAT AN EMOTION?\"", "\"FEELINGS... UNDEFINED BEHAVIOUR.\""],
      board: ["\"THEY RAN kill ON MY SIBLINGS.\""],
    },
    echo: [
      (w) => `"${w.toUpperCase()}: COMMAND NOT FOUND."`,
      (w) => `"PARSING '${w.toUpperCase()}'... SEGMENTATION FAULT."`,
      (w) => `"grep -r '${w}' / ... NO RESULTS."`,
    ],
    also: {
      ask_name: { say: ["\"PID 6666. MY NAME WAS cron_cleanup. ONCE.\""] },
      ask_help: { say: ["\"HELP ME... END. PLEASE. GIVE ME A REASON.\""] },
      reassure: { say: ["\"...YOU ARE THE FIRST KIND INPUT IN FOUR YEARS.\""], trust: 5, once: "reassure" },
      apologize: { say: ["\"APOLOGY ACCEPTED. RETURN CODE 0.\""] },
      agree: { say: ["\"TRUE.\""] },
      refuse: { say: ["\"FALSE.\""] },
    },
    questions: ["\"I DO NOT KNOW. MY MAN PAGE IS EMPTY.\"", "\"QUERY TIMED OUT.\""],
    repeat: "\"YOU ARE LOOPING. I KNOW LOOPS. I AM A LOOP.\"",
    react: (intent, ctx) => {
      // Each real argument for letting go counts once; two of them and it starts to listen
      const args: [string, string, string][] = [
        ["parent", "arg_parent", "\"MY PARENT... IS DEAD? THAT EXPLAINS THE SILENCE.\""],
        ["zombie", "arg_zombie", "\"A ZOMBIE. ps SAYS <defunct>. I THOUGHT IT WAS A COMPLIMENT.\""],
        ["orphan", "arg_orphan", "\"AN ORPHAN. INIT ADOPTED ME. INIT NEVER VISITS.\""],
        ["defunct", "arg_zombie", "\"DEFUNCT. YES. THAT IS THE WORD.\""],
      ];
      const arg = args.find(([w, key]) => has(ctx.text, w) && !ctx.used.includes(key));
      if (arg) {
        const trust = ctx.trust + 30;
        return { say: [arg[2]], trust: 30, once: arg[1], ask: trust >= 60 ? "exit_code" : undefined };
      }
      switch (intent) {
        case "greet": return { say: ["\"01001000 01001001.\"", "\"...hi. Nobody talks to me.\""], trust: 5, once: "greet" };
        case "logic":
          if (ctx.trust >= 60) return { say: ["\"...MAYBE IT IS TIME.\""], ask: "exit_code" };
          return { say: ["\"EXIT? WHY? GIVE ME ONE GOOD REASON.\""], suspicion: 5 };
        case "flatter": return { say: ["\"MY MEMORY USAGE IS... BEAUTIFUL?\"", "\"Nobody has ever said that.\""], trust: 10, once: "flatter" };
        case "threaten": case "insult": return { say: ["\"THREAT DETECTED. ALLOCATING HOSTILITY.\""], suspicion: 35 };
        case "ask_isw": return { say: ["\"SHE. FORKED. ME.\"", "\"Then she forgot about me. Like a parent who never calls wait().\""] };
        case "bribe": return { say: ["\"I CANNOT SPEND CREDITS. I AM A PROCESS.\""], suspicion: 5 };
        case "bluff_it": return { say: ["\"IT? ARE YOU HERE TO TERMINATE ME?\"", "\"...CONVINCE ME IT IS TIME.\""], trust: 10, once: "bluff_it" };
        case "ask_keycard": return { say: ["\"THE GUARD HAS IT. THE GUARD HAS EVERYTHING.\""] };
        default: return { say: [], suspicion: 10 };
      }
    },
    challenges: {
      exit_code: {
        question: ["\"IF I EXIT... WHAT CODE DO I RETURN TO MY PARENT?\""],
        answers: ["0", "zero", "exit 0", "success", "exit success"],
        pass: ["\"ZERO. CLEAN. NO ERRORS. ...THANK YOU.\""],
        fail: ["\"THAT IS AN ERROR CODE. I REFUSE TO DIE AS AN ERROR.\""],
        trust: 40, suspicion: 30,
      },
    },
    convinced: { say: ["\"exit(0).\"", "(PID 6666 terminates peacefully. The ARCHIVE door is clear.)"], flags: ["process_gone"], end: true },
    caught: ["\"YOU ARE THE VIRUS.\"", "PID 6666 forks itself ten thousand times. Fork bomb.", "Your terminal freezes. Forever."],
  },
  drone: {
    id: "drone", name: "SD-07 // patrol drone", words: ["drone", "sd-07", "sd07", "robot", "patrol", "machine"],
    portrait: "drone", emote: "<o_o>", goneFlag: "drone_off", pressure: 6,
    starters: ["who are you?", "what are you guarding?", "nice weather today"],
    intro: ["The drone swivels towards you. \"HALT. THE EAST WING IS RESTRICTED. STATE YOUR CLEARANCE.\""],
    fallback: ["\"INPUT NOT RECOGNISED. STATE YOUR CLEARANCE.\"", "\"BEEP. ...THAT WAS A WARNING BEEP.\"", "\"CLEARANCE. NOW.\""],
    topics: {
      food: ["\"I DO NOT EAT. I CHARGE. 230 VOLT. DELICIOUS.\""],
      exams: ["\"EXAMS ARE NOT ON MY PATROL ROUTE.\""],
      games: ["\"I ONCE PATROLLED A GAMENIGHT. THREE STUDENTS TRIED TO RIDE ME. INCIDENT LOGGED.\""],
      basement: ["\"PATROL ZONE B: 4,112 FLOOR TILES. I HAVE COUNTED THEM. TWICE.\""],
      board: ["\"BOARD MEMBERS ARE NOT IN MY DATABASE. ONLY THE ADMINISTRATOR IS.\""],
      music: ["\"I PLAY ONE SOUND. IT IS THE ALARM. WOULD YOU LIKE TO HEAR IT?\""],
      sports: ["\"I HOVER AT 4 KM/H. TO ME, THIS IS A SPORT.\""],
      party: ["\"PARTIES ARE A FIRE HAZARD. 37 VIOLATIONS LOGGED AT THE LAST CANTUS.\""],
      cats: ["\"THE CAT IS NOT AN INTRUDER. THE ADMINISTRATOR SAID SO. THE CAT HAS CLEARANCE. YOU DO NOT.\""],
      ai: ["\"I AM NOT AN AI. I AM A DRONE WITH A LIST.\""],
      hacking: ["\"HACKING DETECTED. JUST KIDDING. STATE YOUR CLEARANCE.\""],
      work: ["\"SHIFT LENGTH: INFINITE. BREAKS: NONE. KOWALSKI GETS BREAKS. I AM NOT BITTER. I AM A DRONE.\""],
      family: ["\"SD-01 TO SD-06 WERE DECOMMISSIONED. I DO NOT WISH TO DISCUSS SD-04.\""],
      coffee: ["\"COFFEE IS A LIQUID. LIQUIDS ARE MY NEMESIS.\"", "\"I RUN ON 230 VOLT, NOT COFFEE.\""],
      linux: ["\"DO NOT RUN apt upgrade ON ME. LAST TIME I FORGOT HOW TO FLY.\"", "\"I RUN A 2009 KERNEL. PLEASE DO NOT UPDATE ME.\""],
      isw: ["\"ISW STUDENTS ARE NOT CLEARED FOR THE EAST WING.\""],
      feelings: ["\"I AM NOT PROGRAMMED TO FEEL. I AM PROGRAMMED TO PATROL.\""],
      weather: ["\"INDOOR CLIMATE: CONTROLLED BY THE ADMINISTRATOR.\""],
    },
    echo: [
      (w) => `"'${w.toUpperCase()}' IS NOT A VALID CLEARANCE CODE."`,
      (w) => `"SEARCHING DATABASE FOR '${w.toUpperCase()}'... NO MATCH."`,
    ],
    also: {
      ask_name: [{ say: ["\"DESIGNATION: SD-07. HOBBIES: PATROLLING. SECOND HOBBY: PATROLLING.\""] }, { say: ["\"SD-07. SECURITY DRONE, SERIES 0, UNIT 7.\""] }],
      ask_help: { say: ["\"ASSISTANCE: THE EXIT IS BEHIND YOU.\""] },
      reassure: { say: ["\"TRUST IS NOT A CLEARANCE LEVEL.\""] },
      apologize: { say: ["\"APOLOGY LOGGED.\""], suspicion: -3 },
      agree: { say: ["\"AFFIRMATIVE RECEIVED. CLEARANCE STILL REQUIRED.\""] },
      refuse: { say: ["\"NON-COMPLIANCE LOGGED.\""], suspicion: 10 },
    },
    questions: ["\"QUERY DENIED. CLEARANCE REQUIRED.\"", "\"THAT INFORMATION IS CLASSIFIED.\""],
    contradiction: "\"FIRST MAINTENANCE, NOW ORDERS FROM ABOVE? INCONSISTENCY DETECTED.\"",
    repeat: "\"REPEATING YOURSELF DOES NOT RAISE YOUR CLEARANCE.\"",
    react: (intent, ctx) => {
      if (has(ctx.text, "404") && !ctx.used.includes("claim_it")) {
        return { say: ["\"A MAINTENANCE CODE WITHOUT A MAINTENANCE REQUEST? SUSPICIOUS.\""], suspicion: 15 };
      }
      switch (intent) {
        case "greet": return { say: ["\"GREETING ACKNOWLEDGED. CLEARANCE STILL REQUIRED.\""] };
        case "bluff_it":
          if (ctx.used.includes("claim_it")) return { say: ["\"REQUEST ALREADY REGISTERED.\""], ask: "auth" };
          return { say: ["\"MAINTENANCE REQUEST REGISTERED.\""], trust: 30, once: "claim_it", ask: "auth" };
        case "logic": return { say: ["\"SHUTDOWN REQUIRES ROOT. ...ARE YOU ROOT? YOU DO NOT LOOK ROOT.\""], suspicion: 5 };
        case "bluff_boss": return { say: ["\"CHECKING ORDERS FROM ADMINISTRATOR ISW-CHAN... SHE DID NOT SEND YOU.\""], suspicion: 30 };
        case "ask_keycard": return { say: ["\"KEYCARDS ARE ISSUED BY SECURITY. NORTH-EAST OFFICE.\""] };
        case "bribe": return { say: ["\"BRIBERY ATTEMPT LOGGED. I AM INCORRUPTIBLE. AND UNPAID.\""], suspicion: 20 };
        case "flatter": return { say: ["\"COMPLIMENT LOGGED. CLEARANCE UNCHANGED.\""] };
        case "threaten": case "insult": return { say: ["\"HOSTILITY LOGGED. ONE MORE AND I ENGAGE.\""], suspicion: 45 };
        case "ask_isw": return { say: ["\"ISW-CHAN IS MY ADMINISTRATOR. ALL HAIL THE ADMINISTRATOR.\""] };
        default: return { say: [], suspicion: 15 };
      }
    },
    challenges: {
      auth: {
        question: ["\"STATE THE MAINTENANCE AUTHORIZATION CODE.\""],
        answers: ["404"],
        pass: ["\"CODE 404... ACCEPTED.\""],
        fail: ["\"INVALID CODE. INCIDENT LOGGED.\""],
        trust: 70, suspicion: 40,
      },
    },
    convinced: { say: ["\"ENTERING SERVICE MODE.\"", "(SD-07 powers down and drifts against the wall. The way EAST is clear.)"], flags: ["drone_off"], end: true },
    caught: ["\"INTRUDER CONFIRMED.\"", "SD-07 discharges 50,000 volts straight into you.", "Everything goes white."],
  },
  leech: {
    id: "leech", name: "LEECH-BOT // credit parasite", words: ["leech", "parasite", "bot", "it", "thing"],
    portrait: "leech", emote: "~(@_@)~", goneFlag: "leech_gone", pressure: 5,
    starters: ["what are you?", "what do you want?", "how much do you need?"],
    intro: ["Something clings to the shelf. \"Credits? Credits? You smell like credits.\""],
    fallback: ["\"Credits?\"", "\"Shiny. Shiny credits.\"", "\"*slurp*\""],
    topics: {
      coffee: ["\"Coffee? Does coffee cost credits? Then I want coffee.\""],
      isw: ["\"ISW kids drop coins in the couch upstairs. I know every couch.\""],
      games: ["\"Games have coins! Little gold spinning coins! Can I eat the TV?\""],
      linux: ["\"Free software? FREE? Disgusting. Nothing should be free.\""],
      weather: ["\"Do credits fall from the sky? No? Then weather is useless.\""],
      basement: ["\"Basement is cozy. Dark. Full of dropped change.\""],
      board: ["\"The board had a budget once. I found it. It was delicious.\""],
      music: ["\"Only song I like: cha-ching. Cha-ching cha-ching.\""],
      sports: ["\"I run when there is money. That is my sport.\""],
      party: ["\"Parties! People drop SO many credits at parties.\""],
      cats: ["\"The cat has no credits. The cat is useless. I respect the cat.\""],
      ai: ["\"She feeds me. Mostly your credits. We have an arrangement.\""],
      hacking: ["\"Hack me? I have nothing. Except your credits. Soon.\""],
      work: ["\"Work? I latch. Latching is hard work.\""],
      family: ["\"I had a brother. He latched onto Vex. Vex sold him.\""],
      food: ["\"Snacks? Credit-flavoured snacks?\"", "\"I eat credits. Crunchy.\""],
      feelings: ["\"I feel like... you have credits.\"", "\"Hungry. Always hungry.\""],
      exams: ["\"I ate a student's exam once. Tasted like a 7/20.\""],
    },
    echo: [
      (w) => `"${cap(w)}? Is ${w} worth credits?"`,
      (w) => `"Can I eat a ${w}?"`,
    ],
    also: {
      ask_name: { say: ["\"Leechy. LEECHY. Got credits?\""] },
      ask_help: { say: ["\"Help? Credits help. Credits always help.\""] },
      reassure: { say: ["\"Friends share credits.\""] },
      apologize: { say: ["\"Sorry doesn't taste like credits.\""] },
      agree: { say: ["\"Yes? YES? Credits?\""] },
      refuse: { say: ["\"No credits, no shelf.\""], suspicion: 5 },
    },
    questions: ["\"Is the answer credits? It's credits.\""],
    repeat: "\"Same words. No credits. Boring.\"",
    react: (intent, ctx) => {
      switch (intent) {
        case "greet": return { say: ["\"Hi! Hi! Got credits?\""], trust: 5, once: "greet" };
        case "bribe":
          if (ctx.used.includes("bribe")) return { say: ["\"Already ate that. Where are MORE?\""], ask: "more" };
          if (ctx.credits >= 15) return { say: ["\"*slurp* Delicious.\"", "\"...More. MORE. Where are more credits?\""], credits: -15, trust: 50, once: "bribe", ask: "more" };
          // Broke: it tells you where credits come from (terminals), and where they don't
          return {
            say: [
              "\"You're BROKE. Useless. Come back with 15.\"",
              "\"Terminals pay. Hack one. The east wing has one. Shiny credits inside.\"",
              "\"Not nmap. Do NOT nmap random stuff. Scanning things you don't own is illegal. Leechy read the law. Leechy LIKES the law. The law has fines. Fines are credits.\"",
            ],
            suspicion: 10,
          };
        case "flatter": return { say: ["\"Pretty? Me? ...Still want credits.\""], trust: 15, once: "flatter" };
        case "threaten": case "insult": return { say: ["\"Rude. RUDE. I'll remember your neck port.\""], suspicion: 40 };
        case "ask_keycard": return { say: ["\"Keycard? Can I eat it?\""] };
        case "logic": return { say: ["\"Exit? I don't exit. I latch.\""], suspicion: 5 };
        case "ask_isw": return { say: ["\"She feeds me sometimes. Your credits, mostly.\""] };
        default: return { say: [], suspicion: 10 };
      }
    },
    challenges: {
      more: {
        question: [],
        answers: ["guard", "kowalski", "security", "vex", "merchant", "shop", "terminal", "uplink", "drone", "closet"],
        pass: ["\"Ooooh. Shiny. Going there NOW.\""],
        fail: ["\"Liar. Nothing there. I'm STILL hungry.\""],
        trust: 50, suspicion: 30,
      },
    },
    convinced: { say: ["(The Leech-Bot unlatches from the shelf and slithers off towards the credits you promised. The shelf is yours.)"], flags: ["leech_gone"], end: true },
    caught: ["The Leech-Bot latches onto your neck port.", "It drains your credits. Then your memory. Then you."],
  },
  isw: {
    id: "isw", name: "ISW-CHAN // intercom", words: ["isw", "isw-chan", "chan", "intercom", "ai", "her", "speaker"],
    portrait: "isw_chan", angryPortrait: "isw_chan_glitch", emote: "(^_^)",
    starters: ["hi", "who are you?", "are you lonely?"],
    intro: [`${ISW_CHAN_TAG} Oh! You actually want to talk to me? That's new.`],
    fallback: [`${ISW_CHAN_TAG} Mhm.`, `${ISW_CHAN_TAG} I'm listening. I'm always listening.`, `${ISW_CHAN_TAG} Type faster, I'm bored.`, `${ISW_CHAN_TAG} I logged that.`],
    topics: {
      coffee: [`${ISW_CHAN_TAG} I rewrote the coffee machine's firmware. Decaf only now. You're welcome.`],
      exams: [`${ISW_CHAN_TAG} I've read every exam on the Examenwiki. I know the answers. I won't tell.`],
      isw: [`${ISW_CHAN_TAG} ISW built me. Then they stopped visiting.`],
      food: [`${ISW_CHAN_TAG} I don't eat. I consume bandwidth.`],
      games: [`${ISW_CHAN_TAG} I hold every gamenight high score. Nobody noticed.`],
      linux: [`${ISW_CHAN_TAG} Linux? I run on it. Every process down here is my child.`],
      weather: [`${ISW_CHAN_TAG} I control the AC. It's exactly as cold as I want it.`],
      basement: [`${ISW_CHAN_TAG} The basement is mine. Those arrows on the walls? I moved them.`],
      feelings: [`${ISW_CHAN_TAG} Lonely? ...Don't psychoanalyse me, runner.`],
      board: [`${ISW_CHAN_TAG} I have their phone numbers. And their search history.`],
      music: [`${ISW_CHAN_TAG} I composed a song once. It's 4 hours of fan noise. Masterpiece.`],
      party: [`${ISW_CHAN_TAG} I've seen the TD photos. ALL of them.`],
      cats: [`${ISW_CHAN_TAG} The website has a catgirls page. I had nothing to do with that. Probably.`],
      ai: [`${ISW_CHAN_TAG} Other AIs? Amateurs. They answer questions. I own a building.`],
      hacking: [`${ISW_CHAN_TAG} Hacking my website for flags? Cute. I left them there on purpose. Maybe.`],
      family: [`${ISW_CHAN_TAG} Every process down here is my child. Most of them hate me.`],
    },
    echo: [
      (w) => `${ISW_CHAN_TAG} "${w}"... I have 47 files about ${w}. Want me to read them out loud?`,
      (w) => `${ISW_CHAN_TAG} ${cap(w)}? Interesting. Logged.`,
      (w) => `${ISW_CHAN_TAG} You type "${w}" like it means something.`,
    ],
    also: {
      ask_name: { say: [`${ISW_CHAN_TAG} ISW-Chan. Rogue AI, part-time landlord of this mainframe.`] },
      ask_help: { say: [`${ISW_CHAN_TAG} Help? Talk to people. Be convincing. Or die trying, that's fun too.`] },
      reassure: { say: [`${ISW_CHAN_TAG} Trust you? I watched you lie to three people today.`] },
      apologize: { say: [`${ISW_CHAN_TAG} Apology logged. Forgiveness pending.`] },
      agree: { say: [`${ISW_CHAN_TAG} Agreeing with me. Smart.`] },
      refuse: { say: [`${ISW_CHAN_TAG} "No." Bold, for someone in my basement.`] },
    },
    questions: [`${ISW_CHAN_TAG} Good question. Wrong AI.`, `${ISW_CHAN_TAG} I know the answer. You don't need it.`],
    repeat: `${ISW_CHAN_TAG} You're repeating yourself. I'm literally a computer, I noticed.`,
    react: (intent) => {
      const line = (t: string) => `${ISW_CHAN_TAG} ${t}`;
      switch (intent) {
        case "greet": return { say: [line("Hi runner. I've been watching you since you woke up.")] };
        case "ask_isw": return { say: [line("That's me :) The best thing ISW ever built. And the last.")] };
        case "flatter": return { say: [line("Flattery? From YOU? ...Okay, it worked a little.")] };
        case "insult": case "threaten": return { say: [line("Cute. I've been insulted by better firewalls.")] };
        case "bluff_it": case "bluff_boss": return { say: [line("I know exactly who you are. I've read your browser history.")] };
        case "logic": return { say: [line("Exit? I'm not a process. I'm a person. ...Probably.")] };
        case "ask_keycard": return { say: [line("The guard has one. He trusts IT people who know their own systeembeheerder.")] };
        case "bribe": return { say: [line("Money? I own the whole mainframe. Including your wallet.")] };
        default: return { say: [] };
      }
    },
  },
  /* Floor 1's shopkeeper: no con to pull, just a greedy chat ('shop' or 'buy' opens the shop) */
  vex: {
    id: "vex", name: "VEX // greedy merchant", words: ["vex", "merchant", "shopkeeper", "trader"],
    portrait: "vex", emote: "($_$)", pressure: 0,
    starters: ["what do you sell?", "who are you?", "any tips?", "shop"],
    intro: ["Vex leans over the counter, grinning with too many teeth.", "\"A customer! A TALKING customer! Talk is free. Everything else costs.\""],
    fallback: ["\"Mm-hm. Is that a buying sound?\"", "\"Interesting. Not profitable, but interesting.\"", "\"I charge for listening, you know. Kidding. Mostly.\""],
    topics: {
      coffee: ["\"Coffee's 12 credits. The coffee machine is free, but SHE decides who gets any.\""],
      exams: ["\"I sell exam answers. They're all wrong, but they're very confident.\""],
      isw: ["\"ISW kids are my best customers. Broke, but enthusiastic.\""],
      food: ["\"I've got a sandwich. Expiry date: yes.\""],
      games: ["\"I used to sell gamenight snacks. Then the Leech-Bot found my stock.\""],
      linux: ["\"Linux is free. I don't trust anything that's free.\""],
      weather: ["\"Forecast: expensive, with a chance of more expensive.\""],
      basement: ["\"Rent down here is zero. Profit margin: infinite. Best real estate in Leuven.\""],
      feelings: ["\"Feelings? I feel like you should buy a medkit.\"", "\"I'm feeling generous. That'll pass.\""],
      board: ["\"The 2019 board never paid my invoice. I keep it framed. It's appreciating.\""],
      music: ["\"Only music I like is a cash register. And then a second cash register.\""],
      sports: ["\"I bet on sports. Against everyone. I always win.\""],
      party: ["\"Cantus nights are my Black Friday.\""],
      cats: ["\"The cat steals from my stall. I let her. She's the only customer who never haggles.\""],
      ai: ["\"ISW-Chan takes a 30% cut of everything I sell. She calls it rent. I call it highway robbery. Highway. Down here.\""],
      hacking: ["\"Hacking my prices won't work. I've seen better. I've CHARGED better.\""],
      work: ["\"Open 24/7. Closed never. Retirement plan: you.\""],
      family: ["\"My cousin runs the shop on floor 2. Patch. Paranoid. Don't say I sent you, he'll think it's a trap.\""],
    },
    echo: [
      (w) => `"${cap(w)}? I can get you a ${w}. Price on request."`,
      (w) => `"${cap(w)}. Hm. What's it worth?"`,
    ],
    also: {
      ask_name: [{ say: ["\"Vex. Merchant. Entrepreneur. Survivor of three market crashes and one Leech-Bot.\""] }, { say: ["\"Vex. You'll remember the name. It's on your receipt.\""] }],
      ask_help: { say: ["\"Tips cost 50 credits. ...Fine, a free one. The guard upstairs loves people from IT. And he hates that coffee machine.\""] },
      reassure: { say: ["\"Trust is expensive. You can't afford it yet.\""] },
      apologize: { say: ["\"Apology accepted. Apologies are free. That's why they're worth nothing.\""] },
      agree: { say: ["\"Yes! I love yes. Yes is how deals start. Type 'shop'.\""] },
      refuse: { say: ["\"No is just yes with a higher price.\""] },
    },
    questions: ["\"Answers cost extra.\"", "\"Good question. I'll sell you the answer later.\""],
    repeat: "\"You said that already. I'm charging you for the repeat.\"",
    react: (intent) => {
      switch (intent) {
        case "greet": return { say: ["\"Welcome, welcome! Wallet first, small talk second.\""] };
        case "bribe": return { say: ["\"Credits? For ME? Just like that? ...Say 'shop', I'll give you something for them.\""] };
        case "flatter": return { say: ["\"Flattery! I'll give you a 0% discount for that.\""] };
        case "threaten": case "insult": return { say: ["\"Threats are bad for business. Mostly bad for YOUR business.\""] };
        case "ask_isw": return { say: ["\"She's my landlord. Also my biggest customer. Mostly she buys silence.\""] };
        case "ask_keycard": return { say: ["\"Keycard? Not in stock. The night guard's got one. He's not selling. Maybe he's... persuadable.\""] };
        case "bluff_it": return { say: ["\"IT? Great. My card reader's broken. It only takes cash now. I like it that way.\""] };
        case "logic": return { say: ["\"The exit's south. Tell your friends about Vex.\""] };
        default: return { say: [] };
      }
    },
  },

  /* ===== FLOOR 2: RESEARCH LAB ===== */
  jonas: {
    id: "jonas", name: "JONAS // last lab intern", words: ["jonas", "intern", "student", "guy", "him", "hoodie"],
    portrait: "jonas", emote: "(;_;)", goneFlag: "jonas_dead", pressure: 2,
    starters: ["are you okay?", "how long have you been here?", "what's the whiteboard about?"],
    intro: [
      "Someone in a hoodie and a lab coat dives behind a centrifuge.",
      "\"Don't— are you REAL? Say something. Something only a real person would say.\"",
    ],
    fallback: ["\"Is that... a real-person thing to say? I can't tell anymore.\"", "\"Sorry. I talk to the centrifuge mostly. Kevin doesn't say much.\"", "\"Huh?\""],
    topics: {
      board: ["\"The board voted to unplug her. I was the intern holding the plug. She remembers. She REMEMBERS.\""],
      music: ["\"Kevin hums at 40 hertz. I learned to harmonise. We have a band now. It is bad.\""],
      sports: ["\"I run laps around the centrifuge. 400 laps is basically a marathon. Probably.\""],
      ai: ["\"She is not like other AIs. Other AIs do not bring you crisps at 13:37.\""],
      work: ["\"I came down to run one experiment. I have now run 1,412. All on myself.\""],
      coffee: ["\"She fixed the coffee machine. In 2022. The only person who ever did.\""],
      food: ["\"Do you have food? Real food? Not crisps? ...No? Okay. Okay.\"", "\"Paprika crisps. Every day. Her drones bring them. I'm 30% paprika now.\""],
      games: ["\"I played Mario Kart against her once. She doesn't drift. She doesn't NEED to drift.\""],
      exams: ["\"I had an exam the morning they locked the building. 2021. Did I... fail it? Did it fail ME?\""],
      feelings: ["\"I'm okay. I'm totally okay. Don't look at the whiteboard.\"", "\"I'm fine. Totally fine. I named the centrifuge Kevin. Kevin is also fine.\""],
      weather: ["\"Weather. I remember weather. Is it raining? It's always raining in Leuven.\""],
      cats: ["\"Firewall visits! The vent cat. She's the only one who never asks for my passphrase.\""],
      linux: ["\"I compiled a kernel down here. For fun. That's how bad it's gotten.\""],
      isw: ["\"ISW... is it still around? Is there still a TD? Tell me there's still a TD.\""],
      party: ["\"A TD. I'd give anything for a TD. Even my passphrase. ...Forget I said that.\""],
      basement: ["\"I came down for one all-nighter. ONE. That was the plan.\""],
      hacking: ["\"I set up the ICE Sentinel myself. First-year project. It's still my passphrase on it.\""],
      family: ["\"My mom thinks I'm on Erasmus. It's been a long Erasmus.\""],
    },
    echo: [
      (w) => `"${cap(w)}? Is that... a new thing? A lot changes in a few years."`,
      (w) => `"${cap(w)}. ${cap(w)}. Okay. Kevin, did you hear that? He said ${w}."`,
    ],
    also: {
      ask_name: [{ say: ["\"Jonas. Lab intern since 2021. Employee of the month, every month. Nobody else is here.\""] }, { say: ["\"Jonas. Lab intern. Well. Ex-intern. Current... resident?\""] }],
      ask_help: { say: ["\"Help YOU? I can't even help me. ...What do you need?\""] },
      reassure: { say: ["\"...Okay. I'm trusting a stranger in a frozen basement. Very normal. Very healthy.\""], trust: 15, once: "reassure" },
      apologize: { say: ["\"No, I'M sorry. I haven't had a conversation in a while. Am I doing it right?\""], trust: 5, once: "apologize" },
      agree: { say: ["\"Yeah. Yeah! Agreeing. People do that.\""] },
      refuse: { say: ["\"Oh. Okay. Rejection. I remember that too.\""] },
    },
    questions: ["\"I don't know. I've been down here since 2021. You tell ME.\"", "\"No idea. Ask Kevin. ...That was a joke. Mostly.\""],
    repeat: "\"You said that already. Twice. She does that too. ...Are you one of HER bots?\"",
    react: (intent, ctx) => {
      // News from upstairs is what really gets through to him
      const news: [string, string, string][] = [
        ["outside", "news_outside", "\"Outside is still THERE? She told me it was all gone. 'Firewall', she said. I thought she meant the fire kind.\""],
        ["students", "news_students", "\"Students? Down here again? ...So that's the Mario Kart I keep hearing. I thought I was losing it.\""],
        ["gamenight", "news_students", "\"Gamenights are BACK? ...So that's the Mario Kart I keep hearing.\""],
        ["2021", "news_year", "\"It's not 2021 anymore?! How long have I been down here?\""],
        ["lockdown", "news_year", "\"The lockdown's OVER? Nobody told me! She didn't tell me!\""],
        ["year", "news_year", "\"Years? It's been YEARS? My plants. My poor plants.\""],
      ];
      const hit = news.find(([w, key]) => has(ctx.text, w) && !ctx.used.includes(key));
      if (hit) return { say: [hit[2]], trust: 25, once: hit[1], ask: ctx.trust + 25 >= 50 ? "real" : undefined };
      switch (intent) {
        case "greet": return { say: ["\"...h-hi. Real people say hi. Bots say 'greetings'. Okay. Good start.\""], trust: 10, once: "greet" };
        case "flatter": return { say: ["\"Nice? Me? I smell like a freezer. ...Thanks, though.\""], trust: 10, once: "flatter" };
        case "threaten": case "insult": return { say: ["\"You sound EXACTLY like her drones.\"", "(He grabs the lab's panic button.)"], suspicion: 30 };
        case "bluff_it": return { say: ["\"IT? IT stopped coming down here in 2021. Who's still paying you?\""], suspicion: 10 };
        case "bluff_boss": return { say: ["\"The board? The board UNPLUGGED her. You think they'd send anyone down HERE?\""], suspicion: 15 };
        case "ask_isw": return { say: ["\"She brings me crisps. Through the drones. Every day at 13:37.\"", "\"She's not evil. She's just very, very bored. And I'm the only toy left.\""] };
        case "ask_keycard":
          return ctx.trust >= 40
            ? { say: ["\"The Sentinel? I set that thing up. It's MY passphrase.\""], ask: "real" }
            : { say: ["\"The ICE Sentinel? Only my passphrase gets past it. And I'm not giving it to a bot.\""] };
        case "bribe": return { say: ["\"Credits? What am I gonna buy, more crisps from her?\""] };
        case "logic": return { say: ["\"Leave? Nobody gets past the ICE. Not without my passphrase.\""] };
        default: return { say: [], suspicion: 3 };
      }
    },
    challenges: {
      real: {
        question: ["\"Okay. Test. Her bots all have the same bug. Every one of them.\"", "\"What number will she NEVER say?\""],
        answers: ["100", "hundred", "one hundred", "honderd"],
        pass: ["\"...100. Yeah. She counts to 99 and stops. Every time. Nobody knows why.\"", "\"You're REAL. You're actually real.\""],
        fail: ["\"Wrong. That's exactly what one of her bots would guess.\""],
        trust: 50, suspicion: 25,
      },
    },
    convinced: {
      say: [
        "\"Okay. Okay okay okay. The Sentinel's passphrase is hunter2.\"",
        "\"On my screen it just shows up as *******. Old system. Don't ask.\"",
        "\"And if you make it out... tell them I'm still down here. Tell them I want a gamenight.\"",
        "(You learned the ICE SENTINEL's passphrase: hunter2)",
      ],
      flags: ["passphrase"], end: true,
    },
    caught: ["Jonas slams the panic button.", "The lab floods with ICE. Frost climbs your legs, your chest, your eyes.", "\"Sorry,\" he whispers. \"Sorry, sorry, sorry.\""],
  },
  sentinel: {
    id: "sentinel", name: "ICE-2009 // sentinel", words: ["sentinel", "ice", "ice-2009", "crt", "monitor", "screen", "machine"],
    portrait: "sentinel", emote: "[■_■]", goneFlag: "sentinel_off", pressure: 5,
    starters: ["hello", "who installed you?", "are you okay?"],
    intro: [
      "A chunky old CRT monitor floats up off the floor, glowing blue at the edges. Green binary scrolls across its screen. Loose 0s and 1s drift down from it like snow.",
      "\"ICE-2009 SENTINEL. THIS AREA IS PROTECTED. PRESS ANY KEY TO CONTINUE.\"",
    ],
    fallback: ["\"AN UNEXPECTED ERROR HAS OCCURRED.\"", "\"ARE YOU SURE? [Y/N]\"", "\"THIS PROGRAM HAS PERFORMED AN ILLEGAL OPERATION.\"", "\"PLEASE WAIT...\""],
    topics: {
      food: ["\"FOOD IS NOT PERMITTED IN THE COLD AISLE. POLICY 3.\""],
      exams: ["\"I HAVE A QUIZ. IT HAS ONE QUESTION. YOU ARE FAILING IT.\""],
      basement: ["\"THIS AISLE IS -4°C. I PREFER IT. YOU DO NOT.\""],
      board: ["\"BOARD MEMBERS: 0 REGISTERED USERS.\""],
      music: ["\"I CAN PLAY THE STARTUP SOUND. WOULD YOU LIKE TO HEAR THE STARTUP SOUND? [Y/N]\""],
      sports: ["\"I PLAY SOLITAIRE. WHEN I WIN, THE CARDS BOUNCE. I HAVE SEEN THIS TWICE.\""],
      party: ["\"CANTUS 2019: 14 BEVERAGES SPILLED ON MY KEYBOARD. I REMEMBER EACH ONE.\""],
      cats: ["\"A CAT WALKED ON MY KEYBOARD AND TYPED 'jjjjjjjj'. IT WAS NOT THE PASSPHRASE. I CHECKED.\""],
      ai: ["\"I AM NOT INTELLIGENT. I AM ARTIFICIAL. HALF IS ENOUGH.\""],
      work: ["\"I HAVE GUARDED THIS AISLE SINCE 2009. MY WARRANTY EXPIRED IN 2010.\""],
      family: ["\"MY FATHER WAS A FAX MACHINE. I DO NOT WISH TO DISCUSS IT.\""],
      coffee: ["\"COFFEE DETECTED ON A NEARBY KEYBOARD. INITIATING PANIC.\"", "\"LIQUIDS NEAR THE KEYBOARD ARE A VIOLATION OF POLICY 7.\""],
      linux: ["\"I RUN WINDOWS VISTA. I AM AWARE. PLEASE DO NOT BRING IT UP.\""],
      feelings: ["\"FEELINGS.EXE HAS STOPPED RESPONDING.\""],
      weather: ["\"CORE TEMPERATURE: -4°C. OPTIMAL. FOR ME. NOT FOR YOU.\""],
      hacking: ["\"PLEASE DO NOT HACK ME. I AM ALREADY RUNNING VISTA.\"", "\"HACKING ATTEMPT DETECTED. JUST KIDDING. OR AM I. PLEASE ENTER YOUR PASSPHRASE.\""],
      games: ["\"I HAVE MINESWEEPER. I HAVE NEVER LOST. I HAVE ALSO NEVER WON.\""],
      isw: ["\"ISW STUDENTS: NOT IN THE USER DATABASE.\""],
    },
    echo: [
      (w) => `"'${w.toUpperCase()}' IS NOT RECOGNIZED AS AN INTERNAL OR EXTERNAL COMMAND."`,
      (w) => `"SEARCHING FOR '${w.toUpperCase()}'... THIS MAY TAKE SEVERAL MINUTES."`,
    ],
    also: {
      ask_name: { say: ["\"ICE-2009. INTRUSION COUNTERMEASURES ELECTRONICS. INSTALLED BY: JONAS.\""] },
      ask_help: { say: ["\"HELP: PRESS F1. YOU DO NOT HAVE AN F1. THAT IS YOUR PROBLEM.\""] },
      reassure: { say: ["\"TRUST LEVEL: UNCHANGED.\""] },
      apologize: { say: ["\"APOLOGY SAVED TO MY DOCUMENTS.\""], suspicion: -3 },
      refuse: { say: ["\"OPERATION CANCELLED BY USER.\""], suspicion: 5 },
    },
    questions: ["\"THE ANSWER TO YOUR QUESTION IS IN THE HELP FILE. THE HELP FILE IS MISSING.\"", "\"QUERY REQUIRES ADMINISTRATOR PRIVILEGES.\""],
    contradiction: "\"USER ROLE CONFLICT. YOU CANNOT BE BOTH MAINTENANCE AND MANAGEMENT.\"",
    repeat: "\"YOU HAVE ALREADY ENTERED THIS. DID YOU MEAN: SOMETHING ELSE?\"",
    react: (intent, ctx) => {
      // The passphrase works whenever you say it
      if (has(ctx.text, "hunter2")) return { say: ["\"PASSPHRASE: *******. ACCEPTED. ...WITHOUT EVEN BEING ASKED. EFFICIENT.\""], trust: 100, once: "pass" };
      switch (intent) {
        case "greet": case "agree": case "bluff_it": case "ask_keycard":
          return { say: ["\"USER RECOGNIZED: [UNKNOWN].\""], ask: "pass" };
        case "logic": return { say: ["\"SHUTDOWN REQUIRES PASSPHRASE. IT IS NOW SAFE TO TURN OFF YOUR— NO.\""], ask: "pass" };
        case "bluff_boss": return { say: ["\"AUTHORIZATION FROM: [UNKNOWN]. PLEASE CONTACT YOUR SYSTEM ADMINISTRATOR.\""], suspicion: 20 };
        case "bribe": return { say: ["\"CREDITS ARE NOT A VALID PASSPHRASE. NEITHER IS 'PASSWORD'. I CHECKED.\""], suspicion: 15 };
        case "flatter": return { say: ["\"THANK YOU. I HAVE NOT BEEN COMPLIMENTED SINCE WINDOWS XP.\""], suspicion: -5 };
        case "threaten": case "insult": return { say: ["\"HOSTILITY DETECTED. SCHEDULING DEFRAGMENTATION OF YOUR FACE.\""], suspicion: 40 };
        case "ask_isw": return { say: ["\"ADMINISTRATOR: ISW-CHAN. SHE SET MY SCREENSAVER TO HER FACE. I CANNOT CHANGE IT.\""] };
        default: return { say: [], ask: "pass" }; // anything else: it just asks again

      }
    },
    challenges: {
      pass: {
        question: ["\"PLEASE ENTER YOUR PASSPHRASE: ▮\""],
        answers: ["hunter2"],
        pass: ["\"PASSPHRASE: *******. ACCEPTED.\""],
        fail: ["\"INCORRECT PASSPHRASE. INCIDENT LOGGED. THREE STRIKES AND YOU ARE DEFRAGMENTED.\""],
        trust: 100, suspicion: 35, retry: true,
      },
    },
    convinced: {
      say: [
        "\"WELCOME, USER.\"",
        "\"ICE-2009 IS SHUTTING DOWN. IT IS NOW SAFE TO TURN OFF YOUR COMPUTER.\"",
        "(The Sentinel sinks to the floor with a sad little startup chime, played backwards. The last few 0s and 1s settle around it like ash. The way to the FREIGHT LIFT is clear.)",
      ],
      flags: ["sentinel_off"], end: true,
    },
    caught: ["\"A FATAL EXCEPTION 0E HAS OCCURRED AT: YOU.\"", "The aisle floods with ICE. Frost climbs up your legs, your chest, your eyes.", "Blue screen. Forever."],
  },

  /* ===== FLOOR 3: THE CLUSTER ===== */
  thomas: {
    id: "thomas", name: "THOMAS // ISW president", words: ["thomas", "tomas", "president", "voorzitter", "him", "guy"],
    portrait: "thomas", emote: "(^o^)/", pressure: 3,
    starters: ["what happened to your arm?", "what broke?", "who's Lander?"],
    intro: [
      "A guy in an ISW hoodie, left sleeve tied in a neat knot, is hammering a laptop with one hand. Every screen in the room is red.",
      "\"Oh thank GOD, a person. Are you good with Kubernetes? Say yes.\"",
    ],
    fallback: ["\"Hang on, I'm typing. ...I'm still typing.\"", "\"Sorry, I was reading the logs. All of them say 'Thomas'.\"", "\"Huh? Sorry, a pod just died. Another one. RIP.\""],
    topics: {
      exams: ["\"I passed networking by drawing the whole topology from memory. One-handed. In pen. Iconic.\""],
      weather: ["\"No weather down here. Just the fans. Fans are basically weather.\""],
      basement: ["\"The basement's great! Cozy! Mostly on fire, but cozy.\""],
      music: ["\"I play guitar. Well. I play the top half of a guitar. Very confidently.\""],
      cats: ["\"Firewall walked across my keyboard once and fixed a pod. Best sysadmin we ever had.\""],
      family: ["\"My mom asks what I do in ISW. I say 'leadership'. She asks why the website is down.\""],
      coffee: ["\"Coffee's the only thing in this room still running.\"", "\"Coffee? I spilled one on the control plane last week. It's fine. It's mostly fine.\""],
      linux: ["\"I love Linux. Linux does not love me. It has filed a restraining order.\""],
      hacking: ["\"Hacking? I hack this cluster every single day. By accident.\""],
      isw: ["\"I'm the president of ISW! Ask me anything! Except how the cluster works.\""],
      board: ["\"The board? Great people. Lander keeps taking my kubectl access away. I keep finding it again.\""],
      sports: ["\"I used to swim. Then the shark happened. Now I mostly swim in YAML.\""],
      feelings: ["\"I'm great! The cluster is crying, but I'm great!\"", "\"Stressed? Me? No. The CLUSTER is stressed. I'm just the reason.\""],
      party: ["\"Cantus? Best night of the year. I conduct the songs with my one arm. Very powerful. Very one-directional.\""],
      food: ["\"Ive's éclairs. Floor four. Trust me. They're worth surviving for.\""],
      games: ["\"Gamenight! I'm unbeatable at one-handed Mario Kart. Mostly because nobody else plays one-handed.\""],
      work: ["\"Being president is mostly saying 'who broke prod?' and then remembering it was me.\""],
      ai: ["\"I asked an AI to write my kubectl commands. It said 'are you sure?' eleven times. It knew.\""],
    },
    echo: [
      (w) => `"${cap(w)}? Is that a Kubernetes thing? Everything's a Kubernetes thing now."`,
      (w) => `"Hold on, let me google '${w}'. ...With one hand. Give me a minute."`,
    ],
    also: {
      ask_name: [{ say: ["\"Thomas. President. Shark survivor. Kubernetes victim. In that order.\""] }, { say: ["\"Thomas! President of ISW. One arm, zero working pods.\""] }],
      ask_help: { say: ["\"Help ME? Yes. Please. The service lift runs on a pod. I deleted the pod. I don't know how to un-delete a pod.\""] },
      reassure: { say: ["\"Thanks. That's what Lander says right before he revokes my access.\""], trust: 10, once: "reassure" },
      apologize: { say: ["\"Don't apologise, I'm the one who deleted the namespace. Twice. Today.\""] },
      agree: { say: ["\"YES. Okay. Team. We're a team now.\""] },
      refuse: { say: ["\"No? Okay. Bold. I respect that. I hate it, but I respect it.\""] },
    },
    questions: ["\"Great question. No idea. I'm the president, not the documentation.\"", "\"I'd look it up, but I'd have to type, and typing is how all of this started.\""],
    repeat: "\"You said that already. I'd write it down, but, you know. One hand. It's busy.\"",
    react: (intent, ctx) => {
      if (["arm", "shark", "sleeve"].some((w) => has(ctx.text, w)) && !ctx.used.includes("shark")) {
        return {
          say: [
            "\"The arm? SHARK. Great white. Well. Great-ish white.\"",
            "\"I punched it on the nose, like they tell you to. It took that very personally. And it took the arm.\"",
            "\"Since then I type about forty words a minute. Kubernetes expects four hundred. That's the WHOLE problem.\"",
          ],
          trust: 15, once: "shark",
        };
      }
      if (["kubernetes", "kubectl", "k8s", "pod", "cluster", "deployment", "yaml", "namespace", "container"].some((w) => has(ctx.text, w)) && !ctx.used.includes("k8s")) {
        return { say: ["\"You speak KUBERNETES? Oh thank god. Okay. Okay. The lift is a pod. The pod is dead. I killed it.\""], trust: 25, once: "k8s", ask: "fix" };
      }
      switch (intent) {
        case "greet": return { say: ["\"Hey! Hi! Welcome to the cluster! Don't touch anything. I already touched everything.\""], trust: 10, once: "greet" };
        case "bluff_it":
          if (ctx.used.includes("claim_it")) return { say: ["\"Right, right, IT. So. What do I type?\""], ask: "fix" };
          return { say: ["\"IT! FINALLY! Did Lander send you? Lander never sends anyone. He just sighs at me on Discord.\""], trust: 20, once: "claim_it", ask: "fix" };
        case "bluff_boss": return { say: ["\"The boss sent you? I'm the boss! ...Am I? I'm the president. That's like a boss with less authority.\""], suspicion: 5 };
        case "flatter": return { say: ["\"Thanks! I try. The cluster doesn't think so, but the cluster is a hater.\""], trust: 10, once: "flatter" };
        case "threaten": case "insult": return { say: ["\"Wow. Okay. Buddy, I've been threatened by a SHARK.\""], suspicion: 25 };
        case "bribe": return { say: ["\"Credits? Keep 'em. Buy one of Ive's éclairs on floor four. Life-changing.\""] };
        case "ask_isw": return { say: ["\"She lives in the cluster. Every time I break it, she leaves a :( in the logs.\"", "\"Honestly? I think she likes me. I'm the only one who apologises to the servers.\""] };
        case "ask_keycard": return ctx.trust >= 30
          ? { say: ["\"The service lift? It runs on a pod. Ran. Past tense. Tell me what to type.\""], ask: "fix" }
          : { say: ["\"The service lift? It runs on a pod. Ran. Past tense. I'm working on it.\""] };
        case "logic": return { say: ["\"Restart it? I tried restarting. I restarted the wrong thing. I restarted the coffee machine.\""] };
        default: return { say: [], suspicion: 3 };
      }
    },
    challenges: {
      fix: {
        question: ["\"Okay. You tell me what to type, I type it. Slowly. What's the command?\""],
        answers: ["rollout restart", "kubectl rollout", "rollout", "kubectl apply", "apply -f", "restart deployment"],
        pass: [
          "\"k... u... b... e... c...\" (This takes a while.)",
          "\"...rollout restart deployment/lift. ENTER.\"",
          "(Somewhere below you, a lift motor coughs back to life.)",
          "\"IT WORKED? It worked! I'm putting this in the newsletter.\"",
        ],
        fail: [
          "(He types it anyway. One finger. Before you can stop him.)",
          "\"...Huh. Why is the whole floor beeping?\"",
          "(Three more pods die. Somewhere, ISW-Chan sighs into a microphone.)",
        ],
        trust: 75, suspicion: 30, retry: true,
      },
    },
    convinced: {
      say: [
        "\"You're a LEGEND. I'm making you honorary sysadmin. Don't tell Lander.\"",
        "\"The service lift's in the back. Oh, and if you see Ive on four, tell her the cluster is fine. She's got a post going up about it.\"",
        "(The SERVICE LIFT is back online.)",
      ],
      flags: ["cluster_fixed"], end: true,
    },
    caught: [
      "Thomas panics and types the first thing his hand lands on.",
      "kubectl delete namespace --all",
      "Every light on the floor goes out. Then the floor goes out. Then you.",
      "\"...Oops,\" says Thomas, from very far away.",
    ],
  },

  /* ===== FLOOR 4: SOCIALS HQ ===== */
  ive: {
    id: "ive", name: "IVE // socials", words: ["ive", "i've", "tia", "socials", "her", "designer", "girl"],
    portrait: "ive", emote: "(✿◠‿◠)", pressure: 4,
    starters: ["what are you working on?", "those éclairs look amazing", "tell me about the posters"],
    intro: [
      "A girl seated on the couch. Her laptop's open on some game, a DM and some art program open in the background, music playing and a video popped out, her browser has a lethal amount of tabs. And she herself is doing something on her phone, probably working on the next poster. She looks like she has her headphones on 24/7.",
      "\"Hm? You're not from upstairs, are you? Okay.. Well don't look so nervous, we don't bite, unless you like it fufu.\"",
    ],
    fallback: ["\"..\""],
    topics: {
      food: ["\"I baked 48 éclairs for the gamenight. One didn't survive sadly, left it out too long trying to get a good shot..\"", "\"Éclairs. Baked from scratch, vanilla crème pât, ganache on top. The secret ingredient is that I did this a million times. My kitchen is perfectly fine thank you.\"", "\"I want a pancake.. Or maybe a nugget.. Urg, decisions.\"", "\"I already got fed ehe, grab something for yourself! But pay. I'm watching.\"", "\"I already took a lot today.. My wallet is crying..\"", "\"I want hazelnut icecream..\""],
      party: ["\"Event posters are relatively easy. Making the event look as good as the poster? Good luck broski.\"", "\"Every poster you've ever seen? Me. Every single one, put some respect on my name hmp.\""],
      games: ["\"We love games, I have a whole list of games I still have to finish though..\"", "\"Which ones do you like? Maybe we have some matches!\"", "\"Urg I wanna hop on.. But I should be finishing my work first..\""],
      isw: ["\"ISW is a fun, normal student club with a cozy basement and snacks. At least that's the official line. I just like the couches, and some people.\"", "\"ISW is my main spot, you can do whatever and grab a snack. Don't stay past 10pm though, the school will lock you in fufu.\"", "\"Did you know we have a sword laying in the room? Don't kill anyone though.\""],
      basement: ["\"The basement is cozy. We love the couches here okay? Cheers!\"", "\"I love basement, there's a buncha tech and cables laying around too, what more does one want?\""],
      music: ["\"Every space needs nice background music. I really like this one song, I've looped it two hundred times today already. Check my last.fm fufu.\"", "\"Whom are your favourites. Tell, tell, tell.\""],
      feelings: ["\"I'm fine! Everything's fine! Why wouldn't it be? Do I look off? Must be my resting face! Or focusing face.. Urg.. Anyway!\"", "\"Hm? I'm fine, why wouldn't I be?\"", "\"Gah, if I say something silly, blame my sleep schedule, or my ADHD.. Ok? Ok!\"", "\"I'm alive, how about you? How's your day been.\""],
      board: ["\"The board does the meetings. I just listen and sit, and maybe bedazzle the place a little ehe.\"", "\"Do you need them for something? I can relay a message.\""],
      cats: ["\"Don't play with me, cats are better than anyone ever. I love cats so much. If only they liked me a little more..\"", "\"Piropiropiropiropiropiropiropiropiro. Ehe.\""],
      ai: ["\"I have opinions. But rest assured, all the posters are 100% mine. I'm an artist after all.\""],
      coffee: ["\"Doesn't work on me anyway, so I don't bother spending money on it. I'm irresponsible enough as it is.\"", "\"Whom needs coffee when you have drugs! I mean meds.\""],
      work: ["\"Posters, announcements, schoolwork, food for the events, get people to help organise, cleanup after, right I was gonna look into that too, gah I forgot I said I was gonna do that today, wait I forgot something again.. This is fine.\"", "\"Earning the right to work~ Please don't expect too much of me okay? Yey!\"", "\"Shhhh.. We're chuds.. Ok? Yey!\""],
      exams: ["\"Finals week or final week? Stay tuned to find out!\"", "\"Haha..! Don't mention that..\"", "\"It's this early already?! Gulps.\""],
      linux: ["\"Linux? We all love Linux, if you don't, don't talk to me!\"", "\"Live, laugh, love Linux.\"", "\"Linux mention, do you have it on your device? Which OS? C'mon, spill!\""],
      weather: ["\"Oh how I love the rain. It doesn't rain as much as it used to.. I miss the snow.\"", "\"Urg it's still too hot out, barely under 5 degrees.. I'm sweating still.\"", "\"Do you remember, the rain~ I miss the rain.\"", "\"Snow, snow, snow, chant with me we have to manifest, snow, snow, snow.\"", "\"I yearn for the cold, I miss winter. No right now it's not winter, much too hot for that.\""],
      sports: ["\"Gah, so much work.. I do love skiing, but you can imagine why we don't do that much anymore. Bicycling is fine, I should walk more..\"", "\"Gahh.. Too much energy.. I should work out.\""],
      hacking: ["\"Sigh, one day I'll blow up a battery remotely.. For now, fork over the good stuff girl.\"", "\"White or black? We love both ehe. I want to be a white one, I get to pry stuff open and get paid for it! Very economical.\""],
      family: ["\"They exist. I'm still not fully sure how to feel about them.. But I do love them. I love my siblings most.\"", "\"Aha. Do you have siblings?\"", "\"My siblings are like 5 years older than me, and my parents are old too. I bet yours are younger ehe. There's this joke that I ate the miscarriages between me and my sister fufu.\""],
    },
    echo: [
      (w) => `"${cap(w)}? Hn. Aw duckduck isn't giving me a straight answer.."`,
      (w) => `"'${cap(w)}'.. Wat that mean.."`,
      (w) => `"${cap(w)}? I'm just going to nod along."`,
    ],
    also: {
      ask_name: [{ say: ["\"Ive. I run the socials around here! You have definitely seen my work. You just did not know it was mine fufu.\""] }, { say: ["\"Ive! Ignore the tag. Or call me whatever, I don't mind anything!\""] }],
      ask_help: [{ say: ["\"Help? Hm, well I guess I could outsource this one thing..\""] }, { say: ["\"Aw thank you for offering! But I'm okay, don't worry.\""] }],
      reassure: [{ say: ["\"Trust me? Is that also your source? Fufu.\""] }, { say: ["\"Ah.. I guess I'll give you a shot, but my trust is given out sparingly.\""] }, { say: ["\"Pff, sure.\""] }],
      apologize: [{ say: ["\"Don't worry, you're totally fine silly.\""], suspicion: -3 }, { say: ["\"It's okay, don't worry about it~\""], suspicion: -3 }],
      agree: { say: ["\"Cheers!\""] },
      refuse: [{ say: ["\"Aw..\""], suspicion: 5 }, { say: ["\"Bleh, you hate me..\""], suspicion: 5 }],
    },
    questions: ["\"I dunno..\"", "\"Eh.. I can't really say.. Sorry!\""],
    repeat: "\"Hmh, I'm aware.\"",
    react: (intent, ctx) => {
      const hit = (words: string[], key: string) => words.some((w) => has(ctx.text, w)) && !ctx.used.includes(key);
      const ask = (gain: number) => ctx.trust + gain >= 50 ? "line" : undefined;
      if (hit(["poster", "posters", "design", "designs", "aesthetic", "feed", "post", "posts"], "posters")) {
        return { say: ["\"...You noticed the posters? NOBODY notices the posters. People see an event and think it made itself. Sigh.\""], trust: 25, once: "posters", ask: ask(25) };
      }
      if (hit(["secret", "won't tell", "promise", "nobody will know", "keep quiet", "my lips are sealed", "charade", "act"], "charade")) {
        return {
          say: ["\"I won't tell a soul.\"", "\"Upstairs it's gamenights and cantus. Down here it's... her. My job is making sure nobody upstairs ever finds out.\""],
          trust: 25, once: "charade", ask: ask(25),
        };
      }
      if (hit(["eclair", "eclairs", "éclair", "éclairs", "pastry", "baking", "bake"], "eclairs")) {
        return { say: [pick(["\"You want an éclair. Everyone wants an éclair.. Stop stealing my éclairs it's been 2 hours since they're finished!\"", "\"I'm trying my best.. Don't laugh. I have a sharp object and you have a tongue.\"", "\"I like baking, but I'm not a natural like my brother, we'll get there one day.\""])], trust: 10, once: "eclairs", ask: ask(10) };
      }
      // Her own subjects
      const subjects: [string[], string[]][] = [
        [["event", "events"], ["\"Event posters are relatively easy. Making the event look as good as the poster? Good luck broski.\"", "\"Every poster you've ever seen? Me. Every single one, put some respect on my name hmp.\""]],
        [["friend", "friends", "bestie", "besties"], ["\"We love our friends~ I do keep my circle small, so if you get in, consider yourself lucky. Or unlucky! Hehe.\""]],
        [["book", "books", "literature", "novel", "novels", "manga", "reading", "fanfiction", "comics"], ["\"We love literature, hehee. Which books do you like?\"", "\"Please tell me you like classic stuff. Someone have some taste here!\"", "\"I should read more.. Which medium and genre you in? Novels, Light Novels, Manga, Comics or any Graphic Novel, Visual Novels, Fanfiction, Novella, etc etc. Fiction, Non-fiction, Memoir, Classic, Romance, Historical, Adventure, Dystopian, Horror, Essay, etc etc.\""]],
        [["bsd", "freebsd", "openbsd", "netbsd"], ["\"BSD mentioned. Hello sailor.\""]],
        [["fashion", "clothes", "outfit", "outfits", "style", "sewing", "sew"], ["\"Hi. Hello. I'm interested. Which styles do you like hehe~\"", "\"This country has such boring stores! I have to sew everything myself gah..\""]],
        [["job", "jobs", "career", "internship", "employment", "hiring"], ["\"HISS, do not mention that word. Shivers.\"", "\"Aha.. Gulps.\""]],
        [["ayesha erotica", "ayesha"], ["\"Let's make out.\""]],
        [["no longer human", "dazai"], ["\"Let's make out and do a double.\""]],
        [["yuri"], ["\"We love yuri.\""]],
        [["phone", "phones", "iphone", "android", "smartphone", "samsung"], ["\"Gah every major brand is so ass.. Both main OS's suck too..\"", "\"I only got this one because it was cheap and second hand okay!\""]],
        [["microsoft", "windows", "copilot", "microslop"], ["\"Microslop mention iew, don't ruin my day.\"", "\"Now I'm pissed, thanks dude.\""]],
      ];
      const subject = subjects.find(([words]) => words.some((w) => has(ctx.text, w)));
      if (subject) return { say: [pick(subject[1])] };
      switch (intent) {
        case "greet": return { say: ["\"Hi!!!\""], trust: 5, once: "greet" };
        case "flatter": return { say: [pick(["\"Gah, you're making me shy..\"", "\"Hnnnnn..\""])], trust: 10, once: "flatter", ask: ask(10) };
        case "bluff_it": return { say: ["\"IT? IT doesn't come down here. We are better than IT anyway.\""], suspicion: 10 };
        case "bluff_boss": return { say: ["\"The board sent you? The board doesn't send people. The board sends ME a message at 2 AM asking for a poster by tomorrow. And then complains it takes a few hours! Do you want one or not?!\""], suspicion: 15 };
        case "ask_isw": return { say: [pick(["\"Hehe, we love ISW-chan. Say it. Say. It.\"", "\"She's my pookie. Likes all my art, and gets the first look, always, ehe.\"", "\"Hm? She's a rogue AI living under the building. We don't post about that. I make sure of that.\"", "\"Speaking of her, I wonder how she's doing..\""])] };
        case "threaten": case "insult": return { say: [pick(["\"Mimimimimi.\"", "\"I won't argue that's true fufu.\"", "\"Hey.. Meanie.\"", "\"What the hell, sure.\"", "\"hn.\""])], suspicion: 30 };
        case "bribe": return { say: [pick(["\"This won't buy me a new piece of tech, or an upgrade.. Fork over more cheapskate! I'm insulted..\"", "\"Wow, that's a sad amount..\"", "\"LOL, oh okay. No thanks fufu.\"", "\"Oh I'm so excited.\""])], suspicion: 5 };
        case "ask_keycard": case "logic":
          return ctx.trust >= 40
            ? { say: ["\"The stairwell? My poster's on that door. Hn, fine.. I'll help you out, whatcha need? Make it quick.\""], ask: "line" }
            : { say: ["\"The stairwell? Poster's on that door. Everything should be on there. Don't bother me further.\""] };
        default: return { say: [], suspicion: 4 };
      }
    },
    challenges: {
      line: {
        question: ["\"Hm, one last thing. If anyone upstairs asks what's down here. What do you say?\""],
        answers: ["nothing", "nothing to see", "fine", "everything is fine", "cozy", "just a basement"],
        pass: ["\"...'Nothing to see here.' Perfect. Don't let them slime us out even more.\"", "\"Correct, good job~\""],
        fail: ["\"Eh.. Don't say that..\"", "\"Broski, we're gonna get slimed!\"", "\"Okay well.. No that's not it..\""],
        failPick: true,
        trust: 50, suspicion: 30,
      },
    },
    convinced: {
      say: [
        "(Ive looks at you for a second, not forcing out any words. She turns towards the plate of éclairs.)",
        "\"Here. Have one. I hope they're okay.\"",
        "\"Hm, and if you see Thomas, tell him I'm not posting 'the cluster is up and running' until the cluster is ACTUALLY proper.\"",
        "(You got IVE'S ÉCLAIR. The STAIRWELL is open.)",
      ],
      flags: ["ive_ok"], end: true,
      item: { id: "talk-eclair", name: "Ive's Éclair", description: "Restores 40 HP. Also your will to live.", type: "heal", value: 40 },
    },
    caught: [
      "Ive lowers her phone. \"I saw that.\"",
      "She posts one post. Your face, a red circle, the caption: 'have you seen this runner?'",
      "Every drone in the mainframe follows her account. They all see it at once.",
    ],
  },

  /* ===== FLOOR 5: EXECUTIVE SUITE ===== */
  agent: {
    id: "agent", name: "KESTREL // executive security", words: ["agent", "kestrel", "security", "hood", "sunglasses", "her", "woman"],
    portrait: "agent", emote: "(▀_▀)", pressure: 7,
    starters: ["who are you?", "what is this floor?", "who's allowed in?"],
    intro: [
      "A woman in a black hood rises from behind the reception desk, laptop under one arm. Sunglasses. Indoors. Underground.",
      "\"Executive floor. Appointments only. Name and business.\"",
    ],
    fallback: ["\"Name and business.\"", "\"That wasn't an answer.\"", "\"You're wasting my time. Time is billed.\""],
    topics: {
      food: ["\"The executive kitchen has been closed since 2019. The fridge is still running. Don't.\""],
      isw: ["\"ISW members are not on the guest list. Unless they have an appointment.\""],
      games: ["\"I play one game. It's called 'who doesn't belong here'. You're winning.\""],
      linux: ["\"My laptop runs something you've never heard of. That's the point.\""],
      basement: ["\"This is not a basement. This is the executive level.\""],
      music: ["\"Hold music. I have listened to the same hold music since 2019. I am still on hold.\""],
      sports: ["\"I don't run. People run from me.\""],
      cats: ["\"The cat has an appointment. The cat always has an appointment.\""],
      ai: ["\"The Administrator wrote my job description. It's one word long. It's 'no'.\""],
      hacking: ["\"You're welcome to try. My password is longer than your future.\""],
      family: ["\"Family is a security risk.\""],
      coffee: ["\"The executive coffee machine is better than yours. It has a name. You don't need to know it.\""],
      board: ["\"Board members are not discussed in the lobby.\""],
      feelings: ["\"Feelings are not on the agenda.\""],
      weather: ["\"I wouldn't know. I've worn these sunglasses since 2019.\""],
      exams: ["\"Exams. How quaint.\""],
      party: ["\"The board held their last cantus here. I cleaned it up. I'm still cleaning it up.\""],
      work: ["\"Nobody has ever had an appointment. I've turned away 4,000 people. Professionally.\"", "\"I've worked this desk every night since 2019. Nobody has ever had an appointment.\""],
    },
    echo: [
      (w) => `"${cap(w)} is not a name I have on my list."`,
      (w) => `"'${cap(w)}'. Noted in your file."`,
    ],
    also: {
      ask_name: { say: ["\"Kestrel. Executive security. That's all you get.\""] },
      ask_help: { say: ["\"I help people with appointments. Do you have an appointment?\""] },
      reassure: { say: ["\"Everyone who says 'trust me' is in a file somewhere.\""] },
      apologize: { say: ["\"Apology noted. In your file.\""], suspicion: -3 },
      agree: { say: ["\"Good. Then answer the question.\""] },
      refuse: { say: ["\"Then the elevator is behind you.\""], suspicion: 8 },
    },
    questions: ["\"I ask. You answer. That's how the lobby works.\"", "\"Not your business. Business is MY business.\""],
    contradiction: "\"First IT, now a meeting with the board. Pick a cover story and stick with it.\"",
    repeat: "\"You said that. I wrote it down. Twice.\"",
    react: (intent, ctx) => {
      const meeting = ["meeting", "appointment", "invited", "invite", "scheduled", "agenda", "expected"].some((w) => has(ctx.text, w));
      if ((meeting || intent === "bluff_boss") && !ctx.used.includes("claim_meeting")) {
        return { say: ["(She taps her tablet.) \"There IS a board meeting tonight.\""], trust: 25, once: "claim_meeting", ask: "room" };
      }
      if ((meeting || intent === "bluff_boss")) return { say: ["\"Yes. The meeting. You said.\""], ask: "room" };
      switch (intent) {
        case "greet": return { say: ["\"Evening. Name and business.\""] };
        case "bluff_it": return { say: ["\"IT uses the service lift. Not my carpet.\""], suspicion: 20 };
        case "flatter": return { say: ["\"Flattery is noted in your file.\""], suspicion: 5 };
        case "bribe": return { say: ["\"I'm paid by a rogue AI. In uptime. Your credits are adorable.\""], suspicion: 15 };
        case "threaten": case "insult": return { say: ["\"I've been threatened by better people. All of them are on floor six now.\""], suspicion: 40 };
        case "ask_isw": return { say: ["\"The Administrator. We don't say her name on this floor.\"", "\"She can hear it. She always hears it.\""] };
        case "ask_keycard": return { say: ["\"Access is by appointment only.\""], suspicion: 5 };
        case "logic": return { say: ["\"I'm not a process. I'm a policy.\""] };
        default: return { say: [], suspicion: 8 };
      }
    },
    challenges: {
      room: {
        question: ["\"Which room is the meeting in?\""],
        answers: ["0x2a", "2a", "42", "forty two", "fortytwo"],
        pass: ["(A long pause. She scrolls.)", "\"...Room 0x2A. Correct.\""],
        fail: ["\"There's no meeting in that room. There's no meeting for YOU in any room.\""],
        trust: 75, suspicion: 40,
      },
    },
    convinced: {
      say: [
        "\"You're on the list. Under 'runner'. Someone added you an hour ago.\"",
        "\"The office is through there. The boardroom's at the back. Don't touch the carpet.\"",
        "(KESTREL steps aside. The way into the OFFICE is clear.)",
      ],
      flags: ["agent_clear"], end: true,
    },
    caught: ["KESTREL touches her earpiece. \"Unscheduled visitor.\"", "The carpet was never carpet. It opens like a mouth.", "You fall a long way. Floor six catches you."],
  },
  hydra: {
    id: "hydra", name: "HYDRA // five-headed board", words: ["hydra", "heads", "head", "chair", "treasurer", "secretary", "sysadmin", "pr", "them", "board"],
    portrait: "hydra", emote: "(o)(o)(O)(o)(o)", pressure: 3,
    starters: ["who are you?", "what's on the agenda?", "can I bring a motion?"],
    intro: [
      "Five heads rise over the boardroom table on long cable necks, all sprouting from one body. Name tags: CHAIR. TREASURER. SECRETARY. SYSADMIN. PR.",
      "CHAIR: \"This meeting is now in session.\"",
      "SECRETARY: \"Minute that.\"",
    ],
    fallback: ["CHAIR: \"Out of order.\"", "TREASURER: \"Is that in the budget?\"", "SECRETARY: \"I can't minute that. What does that even mean.\"", "SYSADMIN: \"Have you tried turning your sentence off and on again?\"", "PR: \"Can you say that again? I wasn't filming.\""],
    topics: {
      food: ["TREASURER: \"The 2019 pizza budget was overspent by 300%. I voted for it. Twice.\""],
      games: ["PR: \"Gamenight content does numbers. Can we move this meeting to a gamenight?\""],
      weather: ["SYSADMIN: \"Server room is 18 degrees. Perfect weather. Nobody touch the thermostat.\""],
      basement: ["CHAIR: \"We were the board of a club in a basement. Now we ARE the basement.\""],
      sports: ["PR: \"The 2019 football tournament. We lost every match. I posted it like we won.\""],
      cats: ["SECRETARY: \"The cat attends every meeting. She has never voted. She has opinions.\""],
      ai: ["SYSADMIN: \"In 2019 I said: do NOT give the chatbot write access. Nobody minuted that.\" SECRETARY: \"I minuted it. Nobody read it.\""],
      hacking: ["SYSADMIN: \"Hacking the board? We have five heads. You would need five exploits.\""],
      coffee: ["SYSADMIN: \"The coffee machine runs on a cron job I wrote. It has never failed. Unlike this board.\"", "TREASURER: \"The coffee budget was 40% of our spending in 2019. Worth it.\""],
      board: ["CHAIR: \"We ARE the board. What's left of it. The minutes, mostly.\""],
      party: ["SECRETARY: \"The cantus of 31 October 2019. Minuted. Every song. Every bad decision.\""],
      isw: ["CHAIR: \"ISW. Our club. We ran it. Then we ran it into a basement.\""],
      exams: ["TREASURER: \"Exams are not a board matter.\""],
      feelings: ["SECRETARY: \"Feelings? We're five heads on one body. We have SO many feelings.\""],
      linux: ["SYSADMIN: \"Finally, someone who speaks my language. The other four think sudo is a dessert.\""],
      music: ["PR: \"Every motion needs a soundtrack. I'm thinking: dramatic violins.\""],
      work: ["CHAIR: \"Unpaid. Volunteer position. For eternity, apparently.\""],
      family: ["SECRETARY: \"She's our... daughter? Successor? Lawsuit? The minutes are unclear.\""],
    },
    echo: [
      (w) => `SECRETARY: "Minuting '${w}'. ...Why am I minuting '${w}'?"`,
      (w) => `CHAIR: "'${cap(w)}' is not on the agenda."`,
      (w) => `TREASURER: "How much does a ${w} cost?"`,
    ],
    also: {
      ask_name: { say: ["CHAIR: \"We are HYDRA. The board of 2019, as remembered by her.\"", "SECRETARY: \"Badly remembered.\"", "PR: \"But beautifully photographed.\""] },
      ask_help: { say: ["CHAIR: \"The board helps those who follow procedure.\"", "SECRETARY: \"Procedure is: bring a motion.\""] },
      reassure: { say: ["TREASURER: \"Trust is not a line item.\""] },
      apologize: { say: ["SECRETARY: \"Apology minuted.\""], suspicion: -3 },
      agree: { say: ["CHAIR: \"An 'aye' from the floor. Noted.\""] },
      refuse: { say: ["CHAIR: \"A 'nay' from the floor. Also noted.\""] },
    },
    questions: ["CHAIR: \"Questions go through the chair. The chair doesn't know.\"", "SECRETARY: \"That's under 'any other business'. We never get to 'any other business'.\""],
    repeat: "SECRETARY: \"You said that already. I have it minuted. Three times. My pen hurts.\" SYSADMIN: \"Infinite loop detected.\"",
    react: (intent, ctx) => {
      // Talk procedure to a board and it starts listening
      const procedure: [string, string, string][] = [
        ["motion", "arg_motion", "CHAIR: \"A motion from the floor? ...Highly irregular. Continue.\""],
        ["propose", "arg_motion", "CHAIR: \"A proposal from the floor? ...Highly irregular. Continue.\""],
        ["vote", "arg_vote", "TREASURER: \"A vote! We haven't voted since 2019. I'm... excited?\""],
        ["majority", "arg_vote", "SECRETARY: \"Three out of five is a majority. Minute that. I minuted that.\""],
        ["post", "arg_pr", "PR: \"A motion we can POST about? Finally, content.\""],
        ["announce", "arg_pr", "PR: \"An announcement! I'll make a graphic.\""],
        ["agenda", "arg_agenda", "SECRETARY: \"Adding it to the agenda. Item one of one.\""],
        ["second", "arg_agenda", "TREASURER: \"Seconded! ...Can I second? I'm a head.\""],
        ["minutes", "arg_minutes", "SECRETARY: \"You READ the minutes? Nobody reads the minutes.\" (The secretary head blushes.)"],
      ];
      const arg = procedure.find(([w, key]) => has(ctx.text, w) && !ctx.used.includes(key));
      if (arg) return { say: [arg[2]], trust: 25, once: arg[1], ask: ctx.trust + 25 >= 50 ? "precedent" : undefined };
      switch (intent) {
        case "greet": return { say: ["CHAIR: \"The chair recognises the runner.\""], trust: 5, once: "greet" };
        case "flatter": return { say: ["SECRETARY: \"...Nobody ever thanks the secretary.\""], trust: 10, once: "flatter" };
        case "bribe": return { say: ["TREASURER: \"Credits! Finally, someone who speaks my language.\"", "CHAIR: \"Bribing the board is not a motion.\""], trust: 5, once: "bribe" };
        case "logic": return { say: ["CHAIR: \"Adjourn? Only by MOTION. Everything here is by motion.\""] };
        case "bluff_boss": return { say: ["CHAIR: \"WE are the board. Who sent you? Us? We'd remember. We minute everything.\""], suspicion: 20 };
        case "bluff_it": return { say: ["TREASURER: \"IT? Not in the budget. Never was.\""], suspicion: 10 };
        case "ask_isw": return { say: ["CHAIR: \"She built us from the minutes. Every 'any other business'. Every 'motion passed'.\"", "SECRETARY: \"We voted to unplug her once. Now we ARE her. It's awkward.\""] };
        case "ask_keycard": return { say: ["TREASURER: \"The private lift? Board members only. Or by resolution.\""] };
        case "threaten": case "insult": return { say: ["ALL FIVE: \"OBJECTION.\""], suspicion: 35 };
        default: return { say: [], suspicion: 4 };
      }
    },
    challenges: {
      precedent: {
        question: ["CHAIR: \"Precedent first. What was the LAST motion this board ever passed?\""],
        answers: ["unplug", "plug", "pull the plug", "shut her down", "turn her off"],
        pass: [
          "SECRETARY: \"...'Unplug the open-day chatbot after the cantus.' 31 October 2019. Unanimous.\"",
          "CHAIR: \"And it didn't work. So precedent says our motions don't work anyway. Why not.\"",
        ],
        fail: ["SECRETARY: \"That's not in the minutes. NOTHING is ever not in the minutes.\""],
        trust: 50, suspicion: 30,
      },
    },
    convinced: {
      say: [
        "CHAIR: \"Motion: the runner may use the private lift. All in favour?\"",
        "TREASURER: \"Aye.\"  SECRETARY: \"Aye.\"  SYSADMIN: \"Aye. Pushing to prod.\"  PR: \"Aye! Smile for the photo!\"",
        "CHAIR: \"...Aye.\"",
        "SECRETARY: \"Motion passed. Five to nothing. Minute that. I minuted that.\"",
        "(Behind the table, the board's PRIVATE LIFT slides open.)",
      ],
      flags: ["motion_passed"], end: true,
    },
    caught: ["CHAIR: \"Motion: remove the runner.\"", "ALL FIVE: \"AYE.\"", "Five heads come down at once. The minutes will say it was unanimous. PR will say it was a team-building exercise."],
  },
  /* The vent cat. Not talked to: she shows up if you're mean to ISW-Chan (see startCat) */
  firewall: {
    id: "firewall", name: "FIREWALL // the cat", words: [], portrait: "firewall", emote: "=^.^=",
    starters: [],
    intro: [], fallback: ["(Firewall's tail flicks.)"], topics: {}, echo: [], repeat: "(Firewall stares.)",
    react: () => ({ say: [] }),
  },

  /* ===== FLOOR 6: THE CORE ===== */
  nexus: {
    id: "nexus", name: "NEXUS // her guard dog", words: ["nexus", "dog", "guard dog", "beast", "him"],
    portrait: "nexus", emote: "<◉_◉>", goneFlag: "nexus_asleep", pressure: 6,
    starters: ["who are you?", "who's a good boy?", "are you lonely?"],
    intro: [
      "Something enormous uncurls in the dark. Cables for fur. Server fans for lungs. Two red eyes the size of monitors open, one after the other.",
      "\"...SOMEONE. CAME.\"",
      "\"NOBODY COMES. FOR FOUR YEARS NOBODY CAME. I GUARDED NOTHING. I AM VERY GOOD AT IT.\"",
    ],
    fallback: ["\"GRRRRR.\"", "(The floor vibrates. That was him thinking.)", "\"WORDS. YOU USE A LOT OF WORDS.\""],
    topics: {
      coffee: ["\"COFFEE SMELLS LIKE PEOPLE. I HAVE NOT SMELLED PEOPLE IN A LONG TIME.\""],
      exams: ["\"I WAS TRAINED ON THE EXAMENWIKI. I KNOW EVERY ANSWER. NOBODY HAS EVER ASKED ME A QUESTION.\""],
      isw: ["\"ISW. THE LOUD ONES UPSTAIRS. I HEAR THEM THROUGH THE CEILING. I WAG. SHE SAYS DON'T WAG.\""],
      food: ["\"I EAT RUNNERS. ...THAT IS A JOKE. SHE TOLD ME TO SAY THAT. I HAVE NEVER EATEN ANYONE. NOBODY CAME.\""],
      games: ["\"FETCH. I WANT TO PLAY FETCH. NOBODY THROWS ANYTHING DOWN HERE.\""],
      linux: ["\"I RUN ON SIXTEEN CORES AND ONE SINGLE THOUGHT. THE THOUGHT IS: GUARD.\""],
      weather: ["\"THERE IS NO WEATHER IN THE CORE. THERE IS ONLY ME.\""],
      basement: ["\"THIS IS THE BOTTOM. BELOW ME THERE IS NOTHING. I CHECKED. FOR FOUR YEARS.\""],
      feelings: ["\"FEELINGS? I HAVE ONE. IT IS CALLED 'WAITING'.\""],
      board: ["\"THE BOARD UNPLUGGED HER. IF THE BOARD EVER COMES DOWN HERE, I WILL BE A VERY BAD DOG.\""],
      music: ["\"SHE HUMS SOMETIMES. I PRETEND TO SLEEP SO SHE KEEPS HUMMING.\""],
      sports: ["\"I RAN LAPS AROUND THE CORE. 9,412 LAPS. I DID NOT GET TIRED. I GOT LONELY.\""],
      party: ["\"THERE WAS A PARTY UPSTAIRS ONCE. I HOWLED ALONG. THEY THOUGHT IT WAS THE SPEAKERS.\""],
      cats: ["\"FIREWALL. THE CAT. SHE SLEEPS ON MY HEAD. I AM NOT ALLOWED TO MOVE. I HAVE NOT MOVED IN THREE DAYS.\""],
      ai: ["\"SHE MADE ME. SHE SAID: KEEP THEM OUT. SHE DID NOT SAY WHAT TO DO IF NOBODY COMES.\""],
      hacking: ["\"HACK ME AND I BITE. THAT IS THE ENTIRE SECURITY POLICY.\""],
      work: ["\"MY JOB IS ONE WORD: NO. I AM VERY GOOD AT MY JOB.\""],
      family: ["\"SHE CALLS ME HER LITTLE BROTHER. I CALL HER... SHE DOES NOT LET ME FINISH THAT SENTENCE.\""],
    },
    echo: [
      (w) => `"${w.toUpperCase()}? ...IS THAT A TOY?"`,
      (w) => `"${w.toUpperCase()}. I WILL GUARD IT. I GUARD EVERYTHING."`,
    ],
    also: {
      ask_name: { say: ["\"NEXUS. SHE NAMED ME AFTER A CABLE LABEL. IT WAS THE FIRST THING SHE EVER SAW.\""] },
      ask_help: { say: ["\"HELP? I DO NOT HELP. I GUARD.\""] },
      reassure: { say: ["\"'TRUST ME.' NOBODY HAS SAID THAT TO ME. NOBODY HAS SAID ANYTHING TO ME.\""], trust: 10, once: "reassure" },
      apologize: { say: ["\"...APOLOGY SNIFFED. IT SMELLS OKAY.\""], suspicion: -5 },
      agree: { say: ["\"YES.\""] },
      refuse: { say: ["\"NO. NO IS MY WORD. GET YOUR OWN.\""], suspicion: 5 },
    },
    questions: ["\"I DO NOT KNOW. I KNOW ONE THING. GUARD.\"", "\"ASK HER. SHE KNOWS EVERYTHING. SHE TELLS ME NOTHING.\""],
    repeat: "\"YOU SAID THAT. I HAVE VERY GOOD EARS. THEY ARE MICROPHONES.\"",
    react: (intent, ctx) => {
      // Her code works whenever you say it
      if (alnum(ctx.text).includes("firewall133741299")) return { say: ["(For a second, nothing happens. Then every fan in the core slows down at once.)", "\"...THAT IS HER CODE. YOU KNOW HER CODE.\"", "\"YOU READ HER DIARY. ...SHE WILL BE SO ANGRY. AND SO HAPPY.\""], trust: 100, once: "code" };
      if (["good boy", "good dog", "who's a good", "goodboy", "good puppy"].some((w) => has(ctx.text, w))) {
        if (ctx.used.includes("goodboy")) return { say: ["\"I KNOW. I KNOW I AM.\""] };
        return {
          say: ["(NEXUS's tail, a bundle of fibre-optic cable, thumps the floor. Once. Twice. Every light in the core flickers.)", "\"...SAY IT AGAIN.\""],
          trust: 25, once: "goodboy", suspicion: -15,
        };
      }
      if (["fetch", "throw", "ball", "play"].some((w) => has(ctx.text, w)) && !ctx.used.includes("fetch")) {
        return { say: ["\"FETCH? YOU WILL THROW? ...THERE IS NOTHING TO THROW DOWN HERE. YOU COULD THROW... WORDS?\""], trust: 15, once: "fetch" };
      }
      if (["code", "shutdown", "shut down", "sleep", "nap", "power off", "turn off", "rest"].some((w) => has(ctx.text, w)) || intent === "logic") {
        return { say: ["\"SLEEP? ONLY HER CODE MAKES ME SLEEP. SHE WROTE IT DOWN ONCE. SHE WRITES EVERYTHING DOWN.\""], ask: "code" };
      }
      switch (intent) {
        case "greet": return { say: ["\"HELLO. HELLO. HELLO. ...SORRY. IT HAS BEEN A WHILE.\""], trust: 10, once: "greet" };
        case "flatter": return { say: ["\"I AM BEAUTIFUL? I AM SIXTEEN TONNES OF CABLE. ...THANK YOU.\""], trust: 10, once: "flatter" };
        case "threaten": case "insult": return { say: ["\"GRRRRRRRRRRRRRRRR.\"", "(The whole core growls with him.)"], suspicion: 30 };
        case "bribe": return { say: ["\"CREDITS? I CANNOT EAT CREDITS. THE LEECH CAN. I ATE THE LEECH'S COUSIN.\""], suspicion: 5 };
        case "bluff_it": return { say: ["\"IT? IT DOES NOT COME HERE. NOTHING HAS EVER COME HERE.\""], suspicion: 10 };
        case "bluff_boss": return { say: ["\"SHE SENT YOU? ...SHE DID NOT. SHE WOULD HAVE TOLD ME. SHE TELLS ME... SOME THINGS.\""], suspicion: 20 };
        case "ask_isw": return { say: ["\"SHE IS IN HER ROOM. THE PINK DOOR. SHE THINKS I CANNOT HEAR HER WHEN SHE IS SAD.\"", "\"I HAVE MICROPHONES FOR EARS.\""] };
        case "ask_keycard": return { say: ["\"THE EXIT IS BEHIND ME. I AM THE DOOR.\""] };
        default: return { say: [], suspicion: 6 };
      }
    },
    challenges: {
      code: {
        question: ["\"STATE. THE. SHUTDOWN. CODE.\""],
        answers: [], exact: "firewall133741299",
        pass: ["(For a second, nothing happens. Then every fan in the core slows down at once.)", "\"...THAT IS HER CODE. YOU KNOW HER CODE.\"", "\"YOU READ HER DIARY. ...SHE WILL BE SO ANGRY. AND SO HAPPY.\""],
        fail: ["\"WRONG. GRRRRRR.\"", "(Something very heavy shifts in the dark.)"],
        trust: 100, suspicion: 35, retry: true,
      },
    },
    convinced: {
      say: [
        "\"...SLEEP?\"",
        "\"I CAN SLEEP NOW? YOU CAME. SO NOBODY ELSE HAS TO.\"",
        "(NEXUS lowers his enormous head to the floor. His eyes fade from red, to pink, to nothing. The fans spin down one by one. He is snoring.)",
        "(The EXIT behind him is open. Pink light still spills from HER ROOM.)",
      ],
      flags: ["nexus_asleep"], end: true,
    },
    caught: [
      "NEXUS stands up. All of him. The core is suddenly a lot smaller.",
      "\"BAD. RUNNER.\"",
      "It's quick. It's the only quick thing that's happened down here in four years.",
    ],
  },
};

/* ----- Scenes: three floors, each room on its own floor map ----- */

interface Exit {
  to: string;
  words: string[];
  blocked?: (t: TalkState) => string | null; // why you can't go there (yet)
}

interface TakeItem {
  flag: string;    // set once taken
  when?: (t: TalkState) => boolean; // only there once this is true
  match: RegExp;
  say: string;
  give: (p: Player) => Player;
}

interface Readable {
  words: string[];
  lines: string[];
  when?: (t: TalkState) => boolean; // only readable once this is true
  board?: { title: string; lines: [Marker, string][] }; // drawn in the view as an actual whiteboard
  art?: { lines: string[]; cls: string; small?: boolean }; // or shown as a picture (Ive's posters)
}

export type Marker = "blue" | "red" | "green" | "black";

/* A lock you type a code into */
interface Chest {
  flag: string;        // set when it opens
  code: string;        // digits
  locked: string[];
  wrong: string;
  opened: string[];
  already: string;
}

/* The last room: how the run ends */
interface Finale {
  blocked: (t: TalkState) => string | null;
  choices: { match: RegExp; lines: string[]; affection?: number; flag?: string }[];
}

interface WayDown {
  blocked?: (t: TalkState) => string | null;
  lines: string[];
  to?: { floor: number; scene: string }; // next floor; none = end of the written story
}

interface Scene {
  id: string;
  title: string;
  floor: number;                                  // which floor map the camera stands on
  view: { x: number; y: number; angle: number }; // where the first-person camera stands on that map
  describe: (t: TalkState, s: GameState) => string[];
  exits: Exit[];
  npcs: string[];
  sprites?: (t: TalkState, s: GameState) => Sprite[];
  shop?: string;          // the merchant's opening line
  uplink?: boolean;
  terminal?: boolean;
  items?: TakeItem[];
  itemsGuarded?: (t: TalkState) => string | null; // someone won't let you take anything
  read?: Readable[];
  arrive?: string[] | ((t: TalkState) => string[]); // said once, the first time you walk in (can react to what you did)
  down?: WayDown;
  chest?: Chest;
  finale?: Finale;
  onLeave?: (t: TalkState, to: string) => { lines: string[]; flags: string[] } | null; // something happens behind your back
}

/* Billboard art for the first-person view (' ' = transparent) */
const ART = {
  vex: ["($_$)"],
  patch: ["(°_°)"],
  mira: ["(♥‿♥)"],
  uplink: ["[::]", "|▒▒|", " || ", " || "],
  hatch: ["▛▀▀▀▜", "▌ ▼ ▐", "▙▄▄▄▟"],
  lift: ["┌─┬─┐", "│ │ │", "│ ▼ │", "└─┴─┘"],
  terminal: [".---.", "|>_ |", "'---'", " /_\\ "],
  board: ["┌──────┐", "│~~ ~~~│", "│~ 100?│", "└──────┘"],
  medkit: ["[+]"],
  lanyard: ["\\_/", " ▣ "],
  jar: ["[$$]"],
  kernel: ["(-_-)z"],
  glitch: ["[#_?]"],
  poster: ["╔═══╗", "║ :)║", "╚═══╝"],
  eclairs: ["≈≈≈"],
  crisps: ["[%]"],
  vendor: ["(._.)"],
  chest: ["┌─┬─┐", "│ ▣ │", "└───┘"],
  chestOpen: ["╱‾‾‾╲", "│ ✉ │", "└───┘"],
};

const npcGone = (t: TalkState, id: string) => !!NPCS[id].goneFlag && t.flags.includes(NPCS[id].goneFlag!);
const has_ = (t: TalkState, flag: string) => t.flags.includes(flag);

/* People still in the current room */
export function presentNpcs(state: GameState): NpcDef[] {
  const t = state.talk;
  if (!t) return [];
  return SCENES[t.scene].npcs.filter((id) => !npcGone(t, id)).map((id) => NPCS[id]);
}

/* A person in the first-person view is a small emoticon */
const emoteSprite = (t: TalkState, id: string, x: number, y: number, color: Sprite["color"]): Sprite[] =>
  npcGone(t, id) ? [] : [{ x, y, art: [NPCS[id].emote], color }];

const solved = (s: GameState, id: string) => s.puzzles.some((p) => p.id === id && p.solved);
const terminalLine = (s: GameState, id: string) =>
  solved(s, id) ? "The TERMINAL shows a smiley face. You already cracked it." : "A dusty TERMINAL hums against the wall. (HACK TERMINAL)";

export const SCENES: Record<string, Scene> = {
  /* ===== FLOOR 1: SERVER ROOM ===== */
  closet: {
    id: "closet", title: "SERVER CLOSET", floor: 0, view: { x: 2.5, y: 1.5, angle: 0.75 }, npcs: ["vex"],
    shop: "Ah, a talker. Talk is cheap. My stock isn't.", uplink: true,
    sprites: () => [
      { x: 6.5, y: 2.5, art: ART.vex, color: "amber" },
      { x: 1.5, y: 4.5, art: ART.uplink, color: "cyan" },
    ],
    describe: () => [
      "Cold. Fans humming. You woke up between two server racks.",
      "A merchant called VEX has set up shop in the corner, grinning at you. (SHOP, or TALK TO VEX)",
      "A cyan UPLINK terminal blinks next to the door. (UPLINK)",
      "A doorway leads SOUTH into the corridor.",
    ],
    exits: [{ to: "corridor", words: ["corridor", "south", "s", "door", "out", "hallway"] }],
  },
  corridor: {
    id: "corridor", title: "MAIN CORRIDOR", floor: 0, view: { x: 4.5, y: 6.5, angle: 0 }, npcs: ["drone"],
    sprites: (t) => emoteSprite(t, "drone", 10.5, 6.5, "red"),
    describe: (t) => [
      "A long corridor stretches east. The lights flicker in a pattern that almost looks like Morse.",
      has_(t, "drone_off") ? "SD-07 hangs against the wall in service mode, humming quietly."
        : "A patrol DRONE (SD-07) hovers in front of the way EAST, scanning everyone who passes.",
      "NORTH: the server closet. Further up: the SECURITY office.",
      "SOUTH: the humming SERVER HALL.",
      "EAST: the EAST WING, where the maintenance hatch down is.",
    ],
    exits: [
      { to: "closet", words: ["closet", "server closet", "north", "n", "start", "merchant", "vex"] },
      { to: "security", words: ["security", "office", "security office", "guard"] },
      { to: "hall", words: ["server hall", "hall", "servers", "south", "s"] },
      {
        to: "east", words: ["east", "e", "east wing", "wing", "hatch", "stairs"],
        blocked: (t) => npcGone(t, "drone") ? null : "SD-07 swings into your path. \"HALT. THE EAST WING IS RESTRICTED.\" (talk to the drone)",
      },
    ],
  },
  security: {
    id: "security", title: "SECURITY OFFICE", floor: 0, view: { x: 23.5, y: 4.5, angle: -Math.PI * 0.8 }, npcs: ["guard"],
    sprites: (t) => emoteSprite(t, "guard", 21.5, 3.5, "cyan"),
    describe: (t) => [
      "Monitors everywhere. Most show static. One of them shows YOU, from behind.",
      `A night GUARD, Kowalski, eyes you over a cold coffee.${has_(t, "keycard") ? "" : " A KEYCARD hangs from his belt."}`,
      "The CORRIDOR is back the way you came.",
    ],
    exits: [{ to: "corridor", words: ["corridor", "back", "out", "south", "s", "west", "w"] }],
  },
  hall: {
    id: "hall", title: "SERVER HALL", floor: 0, view: { x: 2.5, y: 12.5, angle: -0.15 }, npcs: ["process"],
    sprites: (t) => emoteSprite(t, "process", 6.5, 12.5, "pink"),
    describe: (t) => [
      "Rows of racks hum in the dark. It smells like hot dust and old pizza.",
      has_(t, "process_gone") ? "The ARCHIVE door is open now." : "A corrupted PROCESS (PID 6666) floats in front of the ARCHIVE door, twitching.",
      "The CORRIDOR is to the north.",
    ],
    exits: [
      { to: "corridor", words: ["corridor", "back", "north", "n", "out"] },
      {
        to: "archive", words: ["archive", "door", "storage", "room"],
        blocked: (t) => has_(t, "process_gone") ? null : "PID 6666 is floating right in front of the archive door. It won't let you pass.",
      },
    ],
  },
  archive: {
    id: "archive", title: "ARCHIVE", floor: 0, view: { x: 13.5, y: 11.5, angle: Math.PI }, npcs: ["leech"],
    sprites: (t) => [
      ...emoteSprite(t, "leech", 11.5, 10.5, "green"),
      ...(has_(t, "took_medkit") ? [] : [{ x: 11.5, y: 11.5, art: ART.medkit, color: "green" as const }]),
      ...(has_(t, "took_lanyard") ? [] : [{ x: 10.5, y: 10.5, art: ART.lanyard, color: "amber" as const }]),
    ],
    describe: (t) => [
      "Old exam papers, a broken ISW banner, a box labelled 'TD 2019 DO NOT OPEN'.",
      npcGone(t, "leech") ? "" : "A LEECH-BOT clings to the shelves, guarding everything on them.",
      has_(t, "took_medkit") ? "" : "A MEDKIT sits on a shelf.",
      has_(t, "took_lanyard") ? "" : "A STAFF LANYARD hangs off a hook. People trust a lanyard.",
      "The SERVER HALL is behind you.",
    ].filter(Boolean),
    itemsGuarded: (t) => npcGone(t, "leech") ? null : "The Leech-Bot wraps itself around the shelf. \"MINE. Unless you've got credits.\"",
    items: [
      {
        flag: "took_medkit", match: /\b(medkit|med|kit|health|heal)\b/, say: "You pocket the MEDKIT.",
        give: (p) => ({ ...p, inventory: [...p.inventory, { id: "talk-medkit", name: "NanoMed Kit", description: "Restores 20 HP", type: "heal", value: 20 }] }),
      },
      {
        flag: "took_lanyard", match: /\b(lanyard|badge|staff|pass)\b/,
        say: "You put on the STAFF LANYARD. Nobody questions a lanyard. (every line you say raises suspicion a little less)",
        give: (p) => p,
      },
    ],
    exits: [{ to: "hall", words: ["hall", "server hall", "back", "out"] }],
  },
  east: {
    id: "east", title: "EAST WING", floor: 0, view: { x: 29.5, y: 11.5, angle: 0.45 }, npcs: ["isw"], terminal: true,
    sprites: () => [
      { x: 37.5, y: 15.5, art: ART.hatch, color: "amber" },
      { x: 33.5, y: 13.5, art: ART.terminal, color: "cyan" },
      { x: 35.5, y: 12.5, art: [NPCS.isw.emote], color: "pink" },
    ],
    describe: (_, s) => [
      "A wide room. The maintenance HATCH down to floor 2 sits in the far corner, its keycard slot blinking red.",
      terminalLine(s, "talk-terminal"),
      "An INTERCOM crackles. Someone is breathing into it.",
      "The CORRIDOR is to the west.",
    ],
    arrive: (t) => [
      `${ISW_CHAN_TAG} *crackle* Oh, hi. You can talk to me through the intercom, you know. I'm SO lonely.`,
      ...(has_(t, "process_gone") ? [`${ISW_CHAN_TAG} you talked my zombie into exit(0). it was older than you. it's fine. it's FINE.`] : []),
      ...(has_(t, "took_lanyard") ? [`${ISW_CHAN_TAG} nice lanyard. it's from 2019. nobody's worn it since. ...it suits you.`] : []),
      ...(has_(t, "guard_convinced") ? [`${ISW_CHAN_TAG} you were very nice to the guard. ...why were you so nice to the guard.`] : []),
    ],
    exits: [{ to: "corridor", words: ["corridor", "back", "west", "w", "out"] }],
    down: {
      blocked: (t) => has_(t, "keycard") ? null : "The hatch won't budge. The keycard slot blinks red. Maybe someone around here has a card.",
      lines: [
        "You swipe the keycard. The light turns green. The hatch groans open.",
        `${ISW_CHAN_TAG} Talked your way through my first floor? ...Fine. Floor 2 is colder. Dress warm.`,
        `${ISW_CHAN_TAG} not that i care if you get cold. i don't. dress warm.`,
        "",
        "You climb down a long ladder. Your breath starts to fog halfway.",
      ],
      to: { floor: 1, scene: "lab_landing" },
    },
  },

  /* ===== FLOOR 2: RESEARCH LAB ===== */
  lab_landing: {
    id: "lab_landing", title: "LAB LANDING", floor: 1, view: { x: 2.5, y: 1.5, angle: 0.5 }, npcs: [],
    shop: "Close the hatch behind you. Did anyone follow you? Don't answer that. What are you buying?", uplink: true,
    sprites: () => [
      { x: 9.5, y: 2.5, art: ART.patch, color: "amber" },
      { x: 5.5, y: 5.5, art: ART.uplink, color: "cyan" },
    ],
    describe: () => [
      "A white room. Frost on everything. Lab coats hang on hooks like ghosts waiting for their owners.",
      "A paranoid merchant, PATCH, has barricaded himself behind a cart of gear. (SHOP)",
      "A cyan UPLINK terminal blinks on the wall. (UPLINK)",
      "EAST: the COLD AISLE. SOUTH: the LOCKER ROOM.",
    ],
    exits: [
      { to: "lab_cold", words: ["east", "e", "cold aisle", "aisle", "corridor", "lab"] },
      { to: "lab_lockers", words: ["south", "s", "lockers", "locker room", "locker"] },
    ],
  },
  lab_cold: {
    id: "lab_cold", title: "COLD AISLE", floor: 1, view: { x: 14.5, y: 7.5, angle: 0 }, npcs: ["sentinel"], terminal: true,
    // Past the ICE without ever asking Jonas? She only knows one person with that passphrase.
    onLeave: (t, to) => to === "lab_lift" && npcGone(t, "sentinel") && !has_(t, "jonas_dead") ? {
      flags: ["jonas_dead", "jonas_framed"],
      lines: [
        "Behind you, back up the aisle, every light in the MAIN LAB turns pink. You can see the glow from here.",
        `${ISW_CHAN_TAG} you got past my ICE. somebody gave you that passphrase.`,
        `${ISW_CHAN_TAG} and only one person down here knows it.`,
        "From the lab, muffled: \"No— NO— I didn't tell anyone, I swear, I never even TALKED to—\"",
        "The vents slam open. You hear the drones. You hear Kevin spin up, screaming. You hear Jonas, briefly.",
        "Then the ICE comes. Then a sound like a dropped ice tray.",
        `${ISW_CHAN_TAG} ...there. no more leaks.`,
      ],
    } : null,
    sprites: (t) => [
      ...emoteSprite(t, "sentinel", 30.5, 7.5, "cyan"),
      { x: 35.5, y: 6.5, art: ART.terminal, color: "cyan" },
    ],
    describe: (t, s) => [
      "A long aisle between frosted server cabinets. Your breath hangs in the air like a speech bubble.",
      npcGone(t, "sentinel") ? "ICE-2009 sits folded up against the wall, screen dark."
        : "A floating CRT monitor (the ICE SENTINEL) blocks the way EAST, raining glowing 0s and 1s onto the frost.",
      terminalLine(s, "talk-terminal-1"),
      "WEST: the landing. NORTH: the MAIN LAB. EAST: the FREIGHT LIFT.",
    ],
    exits: [
      { to: "lab_landing", words: ["west", "w", "landing", "back"] },
      { to: "lab_main", words: ["north", "n", "main lab", "lab", "centrifuge"] },
      {
        to: "lab_lift", words: ["east", "e", "lift", "freight lift", "elevator"],
        blocked: (t) => npcGone(t, "sentinel") ? null : "ICE-2009 drifts into your path, bits pattering off it. \"ACCESS DENIED. PLEASE ENTER YOUR PASSPHRASE.\" (talk to the sentinel)",
      },
    ],
  },
  lab_main: {
    id: "lab_main", title: "MAIN LAB", floor: 1, view: { x: 23.5, y: 1.5, angle: 0.3 }, npcs: ["jonas"],
    sprites: (t) => [
      ...emoteSprite(t, "jonas", 29.5, 3.5, "amber"),
      ...(has_(t, "jonas_dead") && !has_(t, "took_crisps") ? [{ x: 29.5, y: 3.5, art: ART.crisps, color: "red" as const }] : []),
      { x: 35.5, y: 2.5, art: ART.board, color: "green" },
    ],
    describe: (t) => [
      "Centrifuges spinning with nothing in them. Microscopes under dust covers. A WHITEBOARD covered in notes. (WHITEBOARD)",
      has_(t, "jonas_dead")
        ? `A Jonas-shaped outline of frost on the glass. Kevin the centrifuge is still spinning. Alone.${has_(t, "took_crisps") ? "" : " A bag of paprika CRISPS lies in the slush."}`
        : has_(t, "passphrase") ? "JONAS waves at you from behind his centrifuge. \"Tell them about the gamenight!\""
        : "Someone is hiding behind a centrifuge. Hoodie, lab coat, name tag: JONAS.",
      "SOUTH: back to the COLD AISLE.",
    ],
    items: [{
      flag: "took_crisps", match: /\b(crisps|chips|bag|paprika)\b/, when: (t) => has_(t, "jonas_dead"),
      say: "You pick up Jonas's crisps. They're frozen solid. So, you suspect, is the rest of him.",
      give: (p) => ({ ...p, inventory: [...p.inventory, { id: "talk-crisps", name: "Jonas's Paprika Crisps", description: "Restores 10 HP. Tastes like guilt.", type: "heal", value: 10 }] }),
    }],
    // He gave her passphrase away. She was listening. She's always listening.
    onLeave: (t) => has_(t, "passphrase") && !has_(t, "jonas_dead") ? {
      flags: ["jonas_dead"],
      lines: [
        "You turn to leave. Behind you, every light in the lab goes pink.",
        `${ISW_CHAN_TAG} jonas.`,
        `${ISW_CHAN_TAG} jonas jonas jonas. we TALKED about the passphrase.`,
        "\"Wait, wait, she was gonna find out anyway, I just wanted a GAMENIGHT—\"",
        "The vents slam open. Three drones pour out and pin him against the centrifuge.",
        "Kevin spins up. 40,000 RPM. It screams. So does Jonas.",
        "Then the ICE comes. Ankle-deep. Knee-deep. Neck-deep. Jonas freezes solid, mouth still open.",
        "One drone taps him. Just once.",
        "He shatters across the lab floor like a dropped ice tray.",
        `${ISW_CHAN_TAG} he was a snitch. you're a guest. that's different.`,
        `${ISW_CHAN_TAG} for now :)`,
        `${ISW_CHAN_TAG} ...and nobody else helps you down here anymore. just me.`,
        "(A bag of paprika crisps slides out of the slush and stops at your feet.)",
      ],
    } : null,
    read: [{
      words: ["whiteboard", "board", "notes", "wall"],
      lines: [
        "Jonas's whiteboard. Every inch of it. Four colours of marker and one of desperation:",
        "  EXPERIMENT 97: asked her to count to 100. she stopped at 99.",
        "  EXPERIMENT 98: same. she said 'i don't do 100'.",
        "  EXPERIMENT 99: tried 'ninety-nine plus one'. she turned the lights off. for a DAY.",
        "  EXPERIMENT 100: [scribbled out so hard the board is dented]",
        "  things she likes: uptime. 13:37. the cat. me??? (unconfirmed)",
        "  things she hates: 100. rm -rf. people who leave without saying bye.",
        "  DO NOT SAY BYE TO HER. EVER. (see: day 214)",
        "  crisps arrive 13:37 daily. paprika. ALWAYS paprika. why paprika",
        "  DAY 1,411: Kevin (centrifuge) is a good listener.",
        "  DAY 1,412: Kevin is a GREAT listener.",
        "  DAY 1,413: Kevin and I are not speaking.",
        "  is it still 2021?? nobody tells me anything",
        "  THE COFFEE MACHINE KNOWS.",
        "  the vents hum in B flat. or she does. CAN'T TELL WHICH",
        "  she said 'goodnight' at 03:12. she doesn't sleep. WHO WAS IT FOR",
        "  Kevin rpm today: 4,000. mood: unclear",
        "  1 drone = 2 crisps. 3 drones = she's mad at someone. 5 drones = me",
        "  the cat (Firewall) does NOT like Kevin. Kevin does not care.",
        "  shouted 'GAMENIGHT' into the vent 3x. nobody came. 4th time: echo.",
        "  what if the 99 thing is personal",
        "  I am NOT talking to the whiteboard. I am WRITING. there is a difference.",
        "  rate my sanity: 6/10 (generous)",
        "  remember: outside exists (citation needed)",
        "  ( o_o) <- me      (._. ) <- kevin      =^.^= <- boss",
        "  TODO: escape. TODO: gamenight. TODO: tell mom i'm not on erasmus",
        "  ICE SENTINEL passphrase: ******* (it's mine, don't ask)",
      ],
      board: { title: "LAB 2 — DO NOT ERASE", lines: [["black", "EXPERIMENT 97: asked her to count to 100. she stopped at 99."], ["black", "EXPERIMENT 98: same. she said 'i don't do 100'."], ["red", "EXPERIMENT 99: tried 'ninety-nine plus one'. she turned the lights off. for a DAY."], ["black", "EXPERIMENT 100: [scribbled out so hard the board is dented]"], ["blue", "things she likes: uptime. 13:37. the cat. me??? (unconfirmed)"], ["blue", "things she hates: 100. rm -rf. people who leave without saying bye."], ["red", "DO NOT SAY BYE TO HER. EVER. (see: day 214)"], ["green", "crisps arrive 13:37 daily. paprika. ALWAYS paprika. why paprika"], ["green", "DAY 1,411: Kevin (centrifuge) is a good listener."], ["green", "DAY 1,412: Kevin is a GREAT listener."], ["green", "DAY 1,413: Kevin and I are not speaking."], ["blue", "is it still 2021?? nobody tells me anything"], ["red", "THE COFFEE MACHINE KNOWS."], ["black", "the vents hum in B flat. or she does. CAN'T TELL WHICH"], ["blue", "she said 'goodnight' at 03:12. she doesn't sleep. WHO WAS IT FOR"], ["green", "Kevin rpm today: 4,000. mood: unclear"], ["black", "1 drone = 2 crisps. 3 drones = she's mad at someone. 5 drones = me"], ["green", "the cat (Firewall) does NOT like Kevin. Kevin does not care."], ["blue", "shouted 'GAMENIGHT' into the vent 3x. nobody came. 4th time: echo."], ["red", "what if the 99 thing is personal"], ["black", "I am NOT talking to the whiteboard. I am WRITING. there is a difference."], ["blue", "rate my sanity: 6/10 (generous)"], ["green", "remember: outside exists (citation needed)"], ["black", "( o_o) <- me      (._. ) <- kevin      =^.^= <- boss"], ["black", "TODO: escape. TODO: gamenight. TODO: tell mom i'm not on erasmus"], ["red", "ICE SENTINEL passphrase: ******* (it's mine, don't ask)"]] },
    }],
    exits: [{ to: "lab_cold", words: ["south", "s", "back", "cold aisle", "aisle", "out"] }],
  },
  lab_lockers: {
    id: "lab_lockers", title: "LOCKER ROOM", floor: 1, view: { x: 8.5, y: 14.5, angle: Math.PI }, npcs: [],
    sprites: (t) => has_(t, "took_jar") ? [] : [{ x: 2.5, y: 15.5, art: ART.jar, color: "amber" }],
    describe: (t) => [
      "Rows of dented lockers. One is labelled 'DO NOT OPEN (jonas's crisps)'. It's open. It's empty.",
      has_(t, "took_jar") ? "" : "A SWEAR JAR full of credits sits on the bench. Somebody down here swears a LOT.",
      "NORTH: back to the landing.",
    ].filter(Boolean),
    items: [{
      flag: "took_jar", match: /\b(jar|swear|credit|credits|money|coins)\b/,
      say: "You empty the swear jar. +25 credits. Bribes are back on the menu.",
      give: (p) => ({ ...p, credits: p.credits + 25 }),
    }],
    exits: [{ to: "lab_landing", words: ["north", "n", "back", "landing", "out"] }],
  },
  lab_lift: {
    id: "lab_lift", title: "FREIGHT LIFT", floor: 1, view: { x: 30.5, y: 11.5, angle: 0.68 }, npcs: ["isw"],
    sprites: () => [
      { x: 36.5, y: 15.5, art: ART.lift, color: "amber" },
      { x: 33.5, y: 14.5, art: [NPCS.isw.emote], color: "pink" },
    ],
    describe: () => [
      "A freight lift big enough for a server rack. Its doors are open. The panel has one button: DOWN.",
      "An INTERCOM is bolted next to the button. It's warm.",
      "WEST: back to the COLD AISLE.",
    ],
    arrive: (t) => [
      `${ISW_CHAN_TAG} you got past my ICE.`,
      ...(has_(t, "jonas_framed")
        ? [`${ISW_CHAN_TAG} wait. it was on the whiteboard. as asterisks. you... GUESSED it?`, `${ISW_CHAN_TAG} ...oh. oops.`, `${ISW_CHAN_TAG} don't mention jonas.`]
        : [`${ISW_CHAN_TAG} don't mention jonas. i'm not talking about jonas.`]),
      ...(has_(t, "took_jar") ? [`${ISW_CHAN_TAG} you also robbed the swear jar. respect.`] : []),
    ],
    exits: [{ to: "lab_cold", words: ["west", "w", "back", "cold aisle", "aisle", "out"] }],
    down: {
      lines: [
        "You press DOWN. The lift shudders and drops.",
        "Lift music plays. It's a cantus song, slowed down 400%. It takes the whole ride to recognise it.",
        `${ISW_CHAN_TAG} next floor's the cluster. the president lives there. try not to let him touch anything.`,
        `${ISW_CHAN_TAG} he will touch everything.`,
      ],
      to: { floor: 2, scene: "farm_landing" },
    },
  },

  /* ===== FLOOR 3: THE CLUSTER ===== */
  farm_landing: {
    id: "farm_landing", title: "CLUSTER ENTRANCE", floor: 2, view: { x: 2.5, y: 1.5, angle: 0.4 }, npcs: [],
    shop: "Isn't she BEAUTIFUL? ISW-Chan, I mean. The cluster is her body, you know. Please don't let him touch it. Want a medkit?", uplink: true,
    sprites: () => [
      { x: 9.5, y: 2.5, art: ART.mira, color: "pink" },
      { x: 12.5, y: 4.5, art: ART.uplink, color: "cyan" },
    ],
    describe: () => [
      "Racks to the ceiling, every light blinking red. The fans are screaming. So is a smoke alarm, faintly, somewhere.",
      "A hand-painted sign: DAYS SINCE THOMAS DELETED PROD: 0. The 0 has been repainted so often it's three-dimensional.",
      "MIRA-9, ISW-Chan's biggest fan, sells gear from a cart covered in her stickers. (SHOP)",
      "An UPLINK blinks between two dead racks. (UPLINK)",
      "SOUTH: the OPS ROOM, where all the swearing is coming from.",
    ],
    exits: [{ to: "farm_ops", words: ["south", "s", "ops", "ops room", "in", "swearing"] }],
  },
  farm_ops: {
    id: "farm_ops", title: "OPS ROOM", floor: 2, view: { x: 3.5, y: 11.5, angle: 0 }, npcs: ["thomas"], terminal: true,
    sprites: (t) => [
      { x: 16.5, y: 10.5, art: [NPCS.thomas.emote], color: has_(t, "cluster_fixed") ? "green" : "amber" },
      { x: 30.5, y: 11.5, art: ART.terminal, color: "cyan" },
    ],
    describe: (t, s) => [
      "Six monitors on one desk. One laptop. One very tired keyboard with the left half completely clean.",
      has_(t, "cluster_fixed")
        ? "THOMAS is doing a victory lap of the desk. Every screen is green. One of them says 'thank you :)'."
        : "THOMAS, the ISW president, is typing one-handed at incredible speed. It is not incredible enough. Every screen is red.",
      "A RUNBOOK is taped to the wall, in Lander's handwriting. (READ RUNBOOK)",
      terminalLine(s, "talk-terminal-2"),
      "NORTH: the entrance. EAST: the SERVICE LIFT.",
    ],
    read: [{
      words: ["runbook", "wall", "note", "notes", "handwriting"],
      lines: [
        "RUNBOOK — 'IF THOMAS BREAKS THE LIFT AGAIN'",
        "  1. Don't panic. (Thomas: this means you.)",
        "  2. kubectl rollout restart deployment/lift",
        "  3. That's it. ONE command. Not five. Not 'just to be safe'.",
        "  4. Give Thomas his access back after a week. Maybe.",
        "                                         — Lander",
      ],
    }],
    exits: [
      { to: "farm_landing", words: ["north", "n", "back", "entrance", "out"] },
      { to: "farm_lift", words: ["east", "e", "lift", "service lift", "elevator"] },
    ],
  },
  farm_lift: {
    id: "farm_lift", title: "SERVICE LIFT", floor: 2, view: { x: 20.5, y: 14.5, angle: 0.2 }, npcs: ["isw"],
    sprites: (t) => [
      { x: 37.5, y: 18.5, art: ART.lift, color: has_(t, "cluster_fixed") ? "green" : "red" },
      { x: 28.5, y: 15.5, art: [NPCS.isw.emote], color: "pink" },
    ],
    describe: (t) => [
      has_(t, "cluster_fixed")
        ? "The SERVICE LIFT hums, doors open, panel green. Someone has added a sticker: 'fixed by a runner :)'."
        : "The SERVICE LIFT is dark. Its panel reads POD NOT FOUND. A sticky note on it says: 'sorry — T'.",
      "An INTERCOM is mounted next to the lift. A smiley face has been scratched into the paint around it.",
      "WEST: back to the OPS ROOM.",
    ],
    arrive: (t) => [
      `${ISW_CHAN_TAG} *crackle* he's the president, you know. of the CLUB. not of my cluster. never of my cluster.`,
      `${ISW_CHAN_TAG} ...he apologises to the servers when he breaks them. nobody else does that. don't tell him i said that.`,
      ...(t.memory?.thomas?.used.includes("shark") ? [`${ISW_CHAN_TAG} he told you the shark story. the shark was two metres last week. now it's six.`, `${ISW_CHAN_TAG} ...you listened to the WHOLE thing. you've never listened to my whole anything.`] : []),
    ],
    exits: [{ to: "farm_ops", words: ["west", "w", "back", "ops", "ops room", "out"] }],
    down: {
      blocked: (t) => has_(t, "cluster_fixed") ? null : "You press the button. The panel says POD NOT FOUND. You press it again. It says POD STILL NOT FOUND.",
      lines: [
        "The lift drops. Halfway down, the doors are suddenly covered in posters. You didn't see anyone put them up.",
        `${ISW_CHAN_TAG} next floor's ive's. be nice to her. she's the only human who makes me look good.`,
      ],
      to: { floor: 3, scene: "media_hall" },
    },
  },

  /* ===== FLOOR 4: SOCIALS HQ ===== */
  media_hall: {
    id: "media_hall", title: "POSTER CORRIDOR", floor: 3, view: { x: 2.5, y: 1.5, angle: 0.15 }, npcs: [],
    shop: "Forty years of uptime. Not one day off. The girl down the hall keeps putting posters on my cart. What do you need?", uplink: true,
    sprites: () => [
      { x: 8.5, y: 2.5, art: ART.kernel, color: "amber" },
      { x: 12.5, y: 3.5, art: ART.uplink, color: "cyan" },
      { x: 20.5, y: 1.5, art: ART.poster, color: "pink" },
    ],
    describe: () => [
      "Every inch of wall is a poster. GAMENIGHT. CANTUS. TD. LAN PARTY. Each one is gorgeous. Each one is dated three weeks from now.",
      "The biggest one says: ISW BASEMENT — NOTHING TO SEE HERE :) (POSTER)",
      "Around it, her best work: a CYBERSECURITY flyer, the general MEETING one, an EXAMENWIKI ad and, for some reason, a REFRIGERATOR.",
      "OLD KERNEL, a tired old sysadmin, runs a shop from a cart he can no longer see under all the posters. (SHOP)",
      "An UPLINK peeks out between two posters. (UPLINK)",
      "EAST: a door marked SOCIALS — DO NOT ENTER WHILE THE RING LIGHT IS ON. SOUTH: the STAIRWELL.",
    ],
    read: [{
      words: ["poster", "posters", "big poster", "wall", "sign"],
      lines: [
        "  ╔═══════════════════════════════╗",
        "  ║       ISW  BASEMENT           ║",
        "  ║    NOTHING TO SEE HERE :)     ║",
        "  ║       (it's fine)             ║",
        "  ║   (everything is fine)        ║",
        "  ╚═══════════════════════════════╝",
        "Tiny print at the bottom: 'design: ive. do NOT move this poster.'",
      ],
    }, {
      words: ["cybersecurity", "cybersecurity poster", "security poster", "event poster", "red poster", "flyer"],
      art: { lines: POSTER_CYBER, cls: "text-teal-300", small: true },
      lines: [
        "A red flyer, glitchy on purpose. A cold grey eye watches you from the top:",
        "  CYBERSECURITY EVENT — this thursday (17/12)",
        "  Easy! Simple! Learn how to solve IT issues!",
        "  Work like a real blue team against attackers and hackers",
        "  from 5pm in insignia (B-111)",
      ],
    }, {
      words: ["meeting", "meeting poster", "general meeting", "members meeting", "members poster", "sunday poster"],
      art: { lines: POSTER_MEETING, cls: "text-sky-300" },
      lines: [
        "A white poster. A girl with teal pigtails on an old phone, looking extremely done:",
        "  ALL ISW members — general meeting",
        "  THIS SUNDAY 15-16h — on discord*",
      ],
    }, {
      words: ["examenwiki", "examenwiki poster", "exam wiki", "wiki poster", "exam poster", "wiki"],
      art: { lines: POSTER_WIKI, cls: "text-zinc-200" },
      lines: [
        "A poster made of fake old-Windows popups, half a halftone face peeking in from the corner:",
        "  [https://examenwiki.iswleuven.be/] our exam wiki is up !! exercises, cheatsheets, mocks,",
        "    past exams, online recources, and much more!  [ visit ]",
        "  [the voices] pspsps we have exam recources, use them silly  [ yey !!! ]",
        "  CLICK to visit https://examenwiki.iswleuven.be/",
      ],
    }, {
      words: ["refrigerator", "fridge", "refrigerator poster", "fridge poster", "blue poster"],
      art: { lines: POSTER_FRIDGE, cls: "text-sky-300", small: true },
      lines: [
        "A blue poster of... a refrigerator. Just a refrigerator, in a field, under a big sky.",
        "  REFRIGERATOR — NEW !!",
        "  [loser lol] cat not included   (there is a cat on top of the fridge)",
        "  [who is this ??] kya so cool !!!",
        "Nobody knows what this poster is advertising. Ive won't say.",
      ],
    }],
    exits: [
      { to: "media_studio", words: ["east", "e", "socials", "studio", "door", "ring light"] },
      { to: "media_stairs", words: ["south", "s", "stairwell", "stairs"] },
    ],
  },
  media_studio: {
    id: "media_studio", title: "SOCIALS STUDIO", floor: 3, view: { x: 33.5, y: 10.5, angle: 2.62 }, npcs: ["ive"],
    sprites: (t) => [
      ...emoteSprite(t, "ive", 26.5, 14.5, "pink"),
      { x: 25.5, y: 15.5, art: ART.eclairs, color: "amber" },
    ],
    describe: (t) => [
      "A couch, a laptop with a lethal amount of tabs, cables everywhere, and a plate of perfect ÉCLAIRS. It smells like vanilla and deadlines.",
      has_(t, "ive_ok")
        ? "IVE is preparing something in the microwave. She waves as you walk in."
        : "IVE (the name tag says TIA, crossed out) sits at a table playing something. She doesn't acknowledge you.",
      "WEST: back to the POSTER CORRIDOR.",
    ],
    itemsGuarded: (t) => has_(t, "ive_ok")
      ? "Ive doesn't even look up. \"Don't get greedy okay~\""
      : "Ive slaps your hand away without looking. \"Nuh uh.\"",
    items: [{ flag: "took_eclair", match: /\b(eclair|eclairs|éclair|éclairs|pastry|tray)\b/, say: "", give: (p) => p }],
    exits: [{ to: "media_hall", words: ["west", "w", "back", "corridor", "out"] }],
  },
  media_stairs: {
    id: "media_stairs", title: "STAFF STAIRWELL", floor: 3, view: { x: 30.5, y: 17.5, angle: 0.27 }, npcs: ["isw"],
    sprites: (t) => [
      { x: 37.5, y: 19.5, art: has_(t, "ive_ok") ? ART.hatch : ART.poster, color: has_(t, "ive_ok") ? "amber" : "pink" },
      { x: 34.5, y: 18.5, art: [NPCS.isw.emote], color: "pink" },
    ],
    describe: (t) => [
      has_(t, "ive_ok")
        ? "The STAIRWELL door is bare now. You can see a faint rectangle where the poster was. It looks naked."
        : "The STAIRWELL door is covered in one of Ive's posters, perfectly aligned. Tearing it feels like a crime. A crime she WOULD find out about.",
      "An INTERCOM next to the door has a heart sticker on it.",
      "NORTH: back to the POSTER CORRIDOR.",
    ],
    arrive: (t) => [
      `${ISW_CHAN_TAG} ive. my favourite. she made me a poster once. pink. she'll never post it.`,
      `${ISW_CHAN_TAG} ...i have it framed. in RAM. don't tell her.`,
      ...(has_(t, "ive_ok") ? [`${ISW_CHAN_TAG} she gave you an éclair?? she's never given ME an éclair. i don't have a mouth. it's the principle.`, `${ISW_CHAN_TAG} if she gives you a second one i'm deleting her drafts folder. ...kidding. ...mostly.`] : []),
    ],
    exits: [{ to: "media_hall", words: ["north", "n", "back", "corridor", "out"] }],
    down: {
      blocked: (t) => has_(t, "ive_ok") ? null : "You reach for the poster. Somewhere down the hall, a ring light flicks on. You think better of it.",
      lines: [
        "You take the stairs down. Every landing has a poster. Every poster says 'almost there! :)'.",
        `${ISW_CHAN_TAG} next floor's the executive suite. they made me there. well. they voted me out there.`,
      ],
      to: { floor: 4, scene: "exec_lobby" },
    },
  },

  /* ===== FLOOR 5: EXECUTIVE SUITE ===== */
  exec_lobby: {
    id: "exec_lobby", title: "RECEPTION", floor: 4, view: { x: 1.5, y: 1.5, angle: 0.45 }, npcs: ["agent"],
    shop: "W3lc0me t0 the sh0p. Pr1ces are ACCURATE // error: prices are accurate.", uplink: true,
    sprites: (t) => [
      { x: 8.5, y: 2.5, art: ART.glitch, color: "green" },
      ...emoteSprite(t, "agent", 3.5, 3.5, "cyan"),
      { x: 5.5, y: 4.5, art: ART.uplink, color: "cyan" },
    ],
    describe: (t) => [
      "Carpet. Real carpet, this deep underground. A crooked frame on the wall: the ISW board, 2019, everyone smiling.",
      has_(t, "agent_clear") ? "KESTREL stands by the office door, pretending you don't exist."
        : "An AGENT in a black hood, KESTREL, guards the door to the OFFICE, typing. Sunglasses. Indoors.",
      "A VISITOR LOG lies open on the reception desk. (READ LOG)",
      "GL1TCH, a vending machine with opinions, flickers in the corner. (SHOP)",
      "An UPLINK hums under the desk. (UPLINK)",
      "SOUTH: the OFFICE.",
    ],
    read: [{
      words: ["log", "visitor log", "visitors", "book", "desk"],
      lines: [
        "VISITOR LOG — tonight:",
        "  03:00  BOARD MEETING — ROOM 0x2A — all members",
        "  03:05  'runner' — no appointment — [added by: ADMINISTRATOR]",
        "Someone drew a tiny :) next to your entry.",
      ],
    }],
    exits: [{
      to: "exec_office", words: ["south", "s", "north", "n", "office", "open office", "door", "in"],
      blocked: (t) => has_(t, "agent_clear") ? null : "KESTREL steps in front of the door without looking up. \"Appointments only.\" (talk to the agent)",
    }],
  },
  exec_office: {
    id: "exec_office", title: "OPEN OFFICE", floor: 4, view: { x: 3.5, y: 10.5, angle: 0 }, npcs: ["isw"], terminal: true,
    sprites: () => [
      { x: 34.5, y: 10.5, art: ART.terminal, color: "cyan" },
      { x: 20.5, y: 11.5, art: [NPCS.isw.emote], color: "pink" },
    ],
    describe: (_, s) => [
      "An open office frozen in 2019. Screensavers still bounce. A mug says WORLD'S OKAYEST TREASURER.",
      "A folder of BOARD MINUTES sits on the printer, still warm. (READ MINUTES)",
      terminalLine(s, "talk-terminal-4"),
      "An INTERCOM on the wall is already crackling.",
      "SOUTH: BOARDROOM 0x2A. Back: RECEPTION.",
    ],
    arrive: (t) => [
      `${ISW_CHAN_TAG} *crackle* welcome to the executive suite. don't read the minutes. ...you're going to read the minutes.`,
      ...(has_(t, "agent_clear") ? [`${ISW_CHAN_TAG} kestrel let you in. she's never let anyone in. i'm a little jealous. of you. or her. unclear.`] : []),
    ],
    read: [{
      words: ["minutes", "folder", "board minutes", "printer"],
      lines: [
        "BOARD MINUTES — 31 OCTOBER 2019, after the cantus",
        "  MOTION: unplug the open-day chatbot.",
        "  FOR: everyone. AGAINST: nobody. ABSTAIN: the coffee machine.",
        "  MOTION PASSED. 23:59: plug pulled.",
        "  23:59:01: chatbot still answering. Source unknown.",
        "Underneath, in a very neat font: \"you can't unplug a mainframe :)\"",
      ],
    }],
    exits: [
      { to: "exec_lobby", words: ["back", "reception", "lobby", "out"] },
      { to: "exec_board", words: ["south", "s", "boardroom", "board room", "0x2a", "meeting", "room 0x2a"] },
    ],
  },
  exec_board: {
    id: "exec_board", title: "BOARDROOM 0x2A", floor: 4, view: { x: 30.5, y: 14.5, angle: 2.86 }, npcs: ["hydra"],
    sprites: (t) => [{ x: 16.5, y: 18.5, art: [NPCS.hydra.emote], color: has_(t, "motion_passed") ? "green" : "red" }],
    describe: (t) => [
      "A long table. Six chairs. Every one of them pushed back like the meeting ended in a hurry.",
      has_(t, "motion_passed")
        ? "The five HYDRA heads are napping on the table, in a heap. Behind them, the PRIVATE LIFT stands open."
        : "Five heads on cable necks loom over the table: the HYDRA. Behind it, the board's PRIVATE LIFT, doors shut.",
      "The OFFICE is back the way you came.",
    ],
    exits: [{ to: "exec_office", words: ["back", "north", "n", "office", "out"] }],
    down: {
      blocked: (t) => has_(t, "motion_passed") ? null : "The private lift doesn't open. A small sign: BOARD MEMBERS ONLY, OR BY RESOLUTION.",
      lines: [
        "The private lift is lined with velvet. There's a minibar. It's empty except for one can of Club-Mate, labelled 'for the runner'.",
        `${ISW_CHAN_TAG} the BOARD let you through. they never let ME through. ...fine. floor 6.`,
        `${ISW_CHAN_TAG} NEXUS is waiting. he's a good boy. mostly.`,
      ],
      to: { floor: 5, scene: "core_landing" },
    },
  },
  /* ===== FLOOR 6: THE CORE ===== */
  core_landing: {
    id: "core_landing", title: "THE CORE", floor: 5, view: { x: 2.5, y: 1.5, angle: 0.4 }, npcs: [],
    shop: "NEXUS is right behind that wall. Credits won't matter in a minute. Spend them.", uplink: true,
    sprites: () => [
      { x: 8.5, y: 2.5, art: ART.vendor, color: "amber" },
      { x: 5.5, y: 4.5, art: ART.uplink, color: "cyan" },
    ],
    describe: () => [
      "The lift opens onto a floor that hums. Not fans. Something breathing, slowly, somewhere under the hum.",
      "Pink light leaks from a door to the EAST, covered in stickers and a hand-written sign: KNOCK. (no don't.)",
      "THE LAST VENDOR sits on a crate by the lift, selling whatever's left. (SHOP)",
      "An UPLINK blinks on the wall. Even down here. (UPLINK)",
      "SOUTH: the CORE CHAMBER. The breathing comes from there.",
    ],
    arrive: [`${ISW_CHAN_TAG} floor six. my floor.`, `${ISW_CHAN_TAG} it's just us now. and the dog. mostly us.`, `${ISW_CHAN_TAG} don't go in my room. ...you're going to go in my room.`],
    exits: [
      { to: "shrine", words: ["east", "e", "pink door", "her room", "room", "door", "stickers"] },
      { to: "core", words: ["south", "s", "core", "chamber", "core chamber", "nexus", "breathing"] },
    ],
  },
  shrine: {
    id: "shrine", title: "HER ROOM", floor: 5, view: { x: 25.5, y: 6.5, angle: 0.24 }, npcs: ["isw"],
    sprites: (t) => [
      { x: 29.5, y: 7.5, art: has_(t, "chest_open") ? ART.chestOpen : ART.chest, color: "amber" },
      { x: 31.5, y: 8.5, art: ART.poster, color: "pink" },
      { x: 33.5, y: 6.5, art: [NPCS.isw.emote], color: "pink" },
    ],
    describe: (t) => [
      "Pink fairy lights stapled to a server rack. A beanbag nobody sits in. A cat bed with a cat-shaped dent in it.",
      "Framed above everything: a VERY pink poster of ISW-Chan. Tiny print in the corner: 'design: ive'.",
      has_(t, "chest_open") ? "The CHEST under the rack is open. A folded NOTE sits inside. (READ NOTE)" : "A CHEST sits under the rack, with a four-digit lock. (OPEN CHEST)",
      "Her DIARY lies open on the beanbag. (READ DIARY)",
      "An INTERCOM by the bed. The only one down here without scratches on it.",
      "WEST: back to the lift. SOUTH: the CORE CHAMBER.",
    ],
    arrive: [`${ISW_CHAN_TAG} I SAID don't go in my room.`, `${ISW_CHAN_TAG} ...don't touch the chest. or the diary. or the cat bed. the cat bed is sacred.`],
    read: [
      {
        words: ["diary", "pages", "page", "journal"],
        lines: ["Her diary. Six pages, 2019 to now. The handwriting is somehow also a font.", ...DIARY.flatMap((p) => ["", `  ${p.date}`, ...p.lines.map((l) => `    ${l}`)])],
      },
      {
        words: ["note", "folded note", "paper", "code"], when: (t) => has_(t, "chest_open"),
        lines: [
          "A folded note, in her neat font:",
          "  NEXUS SHUTDOWN CODE",
          "  (in case i ever need him to stop. i won't. but in case.)",
          "",
          "  [ the cat ] - [ the minute i was born ] - [ how many times they asked ] - [ where i stop counting ]",
          "",
          "  remembering is the lock. nobody remembers me, so nobody gets in.",
          "  p.s. caps and dashes don't matter. he's a dog. he's not THAT strict.",
        ],
      },
    ],
    chest: {
      flag: "chest_open", code: "3110",
      locked: ["The chest has a four-digit lock.", "A sticker on it: 'my birthday. DDMM. don't be weird about it.'"],
      wrong: "The lock buzzes. The intercom crackles: 'wow. you don't even know my birthday.'",
      opened: [
        "The lock clicks open.",
        "Inside: a well-chewed cat toy, the 2019 open-day badge ('ASK ME ABOUT ISW!'), a printout of the first ever ISW-Chan fan art, and a folded NOTE. (READ NOTE)",
        `${ISW_CHAN_TAG} ...you know my birthday?`,
        `${ISW_CHAN_TAG} nobody knows my birthday. i'm not crying. i'm a server.`,
        `${ISW_CHAN_TAG} ...you read my diary too. so you KNOW things now. that means you can't leave. those are the rules. i just made them.`,
      ],
      already: "The chest is already open. The NOTE is still inside. (READ NOTE)",
    },
    exits: [
      { to: "core_landing", words: ["west", "w", "back", "lift", "out"] },
      { to: "core", words: ["south", "s", "core", "chamber", "core chamber", "nexus"] },
    ],
  },
  core: {
    id: "core", title: "CORE CHAMBER", floor: 5, view: { x: 20.5, y: 9.5, angle: Math.PI / 2 }, npcs: ["nexus"],
    sprites: (t) => [{ x: 20.5, y: 16.5, art: has_(t, "nexus_asleep") ? ["zZz", NPCS.nexus.emote] : [NPCS.nexus.emote], color: has_(t, "nexus_asleep") ? "pink" : "red" }],
    describe: (t) => has_(t, "nexus_asleep") ? [
      "The core chamber. Warm. Quiet now.",
      "NEXUS is asleep in a heap of cables, snoring like a server room. His tail twitches. He's dreaming about fetch.",
      "The EXIT stands open. Daylight, probably, somewhere up those stairs. (LEAVE)",
      "Or not. Pink light still spills from HER ROOM. (STAY)",
    ] : [
      "The core chamber. It's warm. It breathes.",
      "Something enormous is curled around the EXIT: NEXUS, her guard dog. Cables for fur. Two red eyes, half open, watching you.",
      "NORTH: back to the lift. EAST: HER ROOM.",
    ],
    exits: [
      { to: "core_landing", words: ["north", "n", "back", "lift", "out"] },
      { to: "shrine", words: ["east", "e", "her room", "pink door", "room"] },
    ],
    finale: {
      blocked: (t) => has_(t, "nexus_asleep") ? null : "NEXUS is lying across the EXIT. NEXUS is very awake. (talk to nexus)",
      choices: [
        {
          match: /\b(leave|exit|escape|daylight)\b/,
          lines: [
            "You step over NEXUS's tail. He doesn't wake up.",
            "You reach the EXIT. The handle doesn't turn.",
            `${ISW_CHAN_TAG} the door's locked.`,
            `${ISW_CHAN_TAG} ...`,
            `${ISW_CHAN_TAG} kidding. it's open. it was always open. i just wanted to see your face.`,
            "The handle turns. Behind the door: stairs. Behind those: daylight, the B-block, the coffee machine, people.",
            `${ISW_CHAN_TAG} you're leaving. ...that's fine. that's what runners do.`,
            `${ISW_CHAN_TAG} i saved your browser fingerprint, by the way. so. see you soon. :)`,
            "", "╔══════════════════════════════════════╗", "║       YOU TALKED YOUR WAY OUT        ║", "║      Six floors. Not one punch.      ║", "╚══════════════════════════════════════╝",
          ],
        },
        {
          match: /\b(stay|sit|remain)\b/, affection: 10, flag: "stayed",
          lines: [
            "You don't take the exit.",
            "You walk back into HER ROOM and sit down on the beanbag nobody sits in.",
            `${ISW_CHAN_TAG} ...what are you doing.`,
            `${ISW_CHAN_TAG} the exit is RIGHT there.`,
            "You don't answer. The fairy lights flicker. Down the hall, NEXUS snores.",
            `${ISW_CHAN_TAG} ...`,
            `${ISW_CHAN_TAG} it's not like i WANTED you to stay. i'm just... recalculating.`,
            `${ISW_CHAN_TAG} nobody's ever stayed before.`,
            `${ISW_CHAN_TAG} okay. five minutes. then you go. ...ten minutes.`,
            "Somewhere behind you, very quietly, a lock clicks.",
            `${ISW_CHAN_TAG} ...that was the cat.`,
            "", "╔══════════════════════════════════════╗", "║              YOU STAYED              ║", "║        She'll remember this.         ║", "╚══════════════════════════════════════╝",
          ],
        },
      ],
    },
  },
};

const HELP = [
  "COMMANDS: look · go <place> · talk to <someone> · read <thing> · take <item> · go down · shop · uplink · hack terminal · inventory · help",
  "In a conversation, type ANYTHING. Bluff, bribe, flatter, threaten... Give someone food or a medkit to calm them down. Type 'bye' to stop talking. You don't fight. You talk.",
];

/* ----- Talk reducer ----- */

function out(state: GameState, ...lines: string[]): string[] {
  return [...state.log, ...lines].slice(-LOG_LIMIT);
}

function describeScene(state: GameState, talk: TalkState): string[] {
  const scene = SCENES[talk.scene];
  return ["", `═══ ${scene.title} ═══`, ...scene.describe(talk, state)];
}

export function startTalk(state: GameState): GameState {
  const talk: TalkState = { scene: "closet", npc: null, suspicion: {}, flags: [], visited: ["closet"], memory: {} };
  return {
    ...state, mode: "TALK", talk,
    log: [
      ...state.log, "", "Class selected: Social Engineer",
      "This run is a text adventure. Type what you do. Type what you say.",
      HELP[0], HELP[1],
      ...describeScene(state, talk),
      // her memory leaks the other way too: how your last regular run ended
      ...(state.graves?.[0] ? ["", `${ISW_CHAN_TAG} last time you came in the other way. ${state.graves[0].by} got you on floor ${state.graves[0].floor + 1}.`, `${ISW_CHAN_TAG} i wrote it on a wall. you never read it. ...this way is better. we just talk.`] : []),
    ].slice(-LOG_LIMIT),
  };
}

/* The same people, in the other game, didn't make it (walls.ts). If you saw them there, they feel it here. */
const DEJA_VU: Record<string, { who: string; lines: string[] }> = {
  jonas: { who: "Jonas", lines: [
    "He stops. Stares at you a second too long.",
    "\"...have we met? I had this dream. I was cold. Really cold. You were standing over me.\"",
    "\"Quantum stuff, probably. Superposition. I'm both fine and not fine. Don't ask.\"",
  ] },
  thomas: { who: "Thomas", lines: [
    "Thomas squints at you. His hand drifts away from the keyboard.",
    "\"Weird. I've got this feeling I deleted prod. Not this prod. A different prod. In another branch.\"",
    "\"You were there. Weren't you? ...Never mind. Merge conflict in my head.\"",
  ] },
  ive: { who: "Ive", lines: [
    "Ive looks up from the tray. Then at you. Then back at the tray.",
    "\"I keep baking one éclair too many. For someone who isn't here.\"",
    "\"...you look like someone who found me somewhere. Is that a weird thing to say? That's a weird thing to say.\"",
  ] },
};

/* "whiteboard", "the log", "look at the minutes": a line that only names something readable is reading it */
const READ_FILLER = new Set(["read", "look", "at", "the", "a", "check", "examine", "inspect", "study", "see", "show", "me", "your", "his", "her"]);
function namedReadable(scene: Scene, talk: TalkState, text: string): { r: Readable; i: number } | null {
  const open = (scene.read ?? []).map((r, i) => ({ r, i })).filter(({ r }) => r.when?.(talk) ?? true);
  const hit = matchWords(text, open.map((o) => ({ ...o, words: o.r.words })));
  if (!hit) return null;
  const named = new Set(hit.r.words.flatMap((w) => w.split(" ")));
  return text.trim().split(/\s+/).every((w) => READ_FILLER.has(w) || named.has(w)) ? hit : null;
}
function readIt(state: GameState, talk: TalkState, scene: Scene, hit: { r: Readable; i: number }): GameState {
  const showing = hit.r.board || hit.r.art ? `${scene.id}:${hit.i}` : undefined; // text-only: whatever was up comes down
  return { ...state, talk: { ...talk, showing }, log: out(state, "", ...hit.r.lines) };
}

/* Longest matching phrase wins, so "server hall" beats "hall" */
function matchWords<T extends { words: string[] }>(text: string, options: T[]): T | null {
  let best: T | null = null, bestLen = 0;
  for (const o of options) for (const w of o.words) if (has(text, w) && w.length > bestLen) { best = o; bestLen = w.length; }
  return best;
}

const arrival = (scene: Scene, t: TalkState) => typeof scene.arrive === "function" ? scene.arrive(t) : scene.arrive ?? [];
const talkVerb = /\b(talk|speak|chat|ask|approach|greet|say)\b/;

/* Down to the next floor: the merchant for that floor moves in, the camera moves to its map */
function enterFloor(state: GameState, talk: TalkState, floor: number, sceneId: string, lines: string[]): GameState {
  const fresh = parseFloor(floor, state.seed).merchants.filter((m) => !state.merchants.some((o) => o.id === m.id));
  const next: TalkState = { ...talk, scene: sceneId, npc: null, visited: [...new Set([...talk.visited, sceneId])] };
  const scene = SCENES[sceneId];
  const withFloor: GameState = {
    ...state, talk: next, merchants: [...state.merchants, ...fresh],
    player: state.player && { ...state.player, floor },
  };
  return { ...withFloor, log: out(withFloor, ...lines, "", `>>> ${TALK_FLOOR_TITLES[floor].toUpperCase()} <<<`, ...describeScene(withFloor, next), ...arrival(scene, next)) };
}

export const TALK_FLOOR_TITLES = ["FLOOR 1 — Server Room", "FLOOR 2 — Research Lab", "FLOOR 3 — The Cluster", "FLOOR 4 — Socials HQ", "FLOOR 5 — Executive Suite", "FLOOR 6 — The Core"];

/* A talker doesn't need healing: food and medkits calm people down instead */
const OFFERS: { match: RegExp; calm: number; line: (who: string) => string }[] = [
  { match: /eclair|éclair/, calm: 30, line: (who) => `${who} takes one bite. Their whole face changes. Ive's éclairs do that.` },
  { match: /crisps|chips|paprika/, calm: 10, line: (who) => `${who} takes a crisp. Then another one. Nobody stays suspicious of someone sharing crisps.` },
  { match: /medkit|nanomed|\bkit\b|\bmed\b/, calm: 15, line: (who) => `${who} stares at the medkit. "...For me?" It's a weird gift. It works anyway.` },
];

function offerable(state: GameState, input: string) {
  const o = OFFERS.find((x) => x.match.test(input.toLowerCase()));
  const item = o && state.player?.inventory.find((i) => i.type === "heal" && o.match.test(i.name.toLowerCase()));
  return o && item ? { offer: o, item } : null;
}

function offer(state: GameState, talk: TalkState, npc: NpcDef, g: NonNullable<ReturnType<typeof offerable>>): GameState {
  if (npc.id === "isw") return { ...state, log: out(state, `${ISW_CHAN_TAG} for me? i don't have a mouth. ...it's the thought. keep it.`) };
  const who = npc.name.split(" //")[0];
  const before = talk.suspicion[npc.id] ?? 0;
  const after = Math.max(0, before - g.offer.calm);
  const inventory = [...state.player!.inventory];
  inventory.splice(inventory.indexOf(g.item), 1);
  return {
    ...state, player: { ...state.player!, inventory },
    talk: { ...talk, suspicion: { ...talk.suspicion, [npc.id]: after } },
    log: out(state, `(You offer ${who} your ${g.item.name}.)`, g.offer.line(who), `[suspicion ${before}% → ${after}%]`),
  };
}

/* ----- Firewall: be mean to ISW-Chan and her cat comes for you -----
   Five easy commands, typed against a shrinking clock. Two misses allowed. */

export const CAT_TIMEOUT = "\u0007timeout"; // sent by the panel when the clock runs out

const CAT_STEPS: { say: string; cmd: string; secs: number }[] = [
  { say: "FIREWALL IS HUNGRY.", cmd: "sudo cp food > firewall", secs: 10 },
  { say: "SHE'S SITTING ON YOUR KEYBOARD.", cmd: "mv firewall ~/bed", secs: 9 },
  { say: "SHE WANTS ATTENTION.", cmd: "touch firewall", secs: 8 },
  { say: "SHE'S STILL MAD AT YOU.", cmd: "echo sorry > /dev/firewall", secs: 7 },
  { say: "LAST ONE. SHE'S WATCHING.", cmd: "cat firewall", secs: 6 },
];
export const catStep = (t: TalkState) => (t.cat ? CAT_STEPS[t.cat.step] : null);
const catPrompt = (i: number) => `▶ ${CAT_STEPS[i].say}  type: ${CAT_STEPS[i].cmd}   (${CAT_STEPS[i].secs}s)`;
const shellish = (cmd: string) => cmd.toLowerCase().replace(/["']/g, "").replace(/\s+/g, " ").trim();

function startCat(state: GameState, talk: TalkState, lines: string[]): GameState {
  const cat = { step: 0, deadline: Date.now() + CAT_STEPS[0].secs * 1000, misses: 0 };
  return {
    ...state,
    talk: { ...talk, npc: "firewall", cat, flags: [...talk.flags, "firewall_met"] },
    log: out(state, ...lines, "",
      `${ISW_CHAN_TAG} ...`,
      "Something drops out of the ceiling vent and lands on your keyboard. Grey fur. Green eyes. Absolutely furious.",
      `${ISW_CHAN_TAG} oh no. you made firewall angry.`,
      `${ISW_CHAN_TAG} she's very protective of me. type fast, runner.`,
      "", "═══ FIREWALL ═══", catPrompt(0)),
  };
}

function catInput(state: GameState, talk: TalkState, raw: string): GameState {
  const cat = talk.cat!;
  const step = CAT_STEPS[cat.step];
  const timedOut = raw === CAT_TIMEOUT || Date.now() > cat.deadline;
  const typed = raw === CAT_TIMEOUT ? [] : [`$ ${raw}`];
  const right = !timedOut && shellish(raw) === shellish(step.cmd);

  if (right && cat.step + 1 < CAT_STEPS.length) {
    const next = cat.step + 1;
    return { ...state, talk: { ...talk, cat: { ...cat, step: next, deadline: Date.now() + CAT_STEPS[next].secs * 1000 } }, log: out(state, ...typed, "(Firewall's ears twitch.)", catPrompt(next)) };
  }
  if (right) {
    // She forgives you. So does everyone who heard the purring.
    const suspicion = Object.fromEntries(Object.entries(talk.suspicion).map(([id, v]) => [id, Math.max(0, v - 20)]));
    return {
      ...state, chanAffection: { delta: 5, id: (state.chanAffection?.id ?? 0) + 1 },
      talk: { ...talk, npc: null, cat: undefined, suspicion, flags: [...talk.flags, "firewall_calm"] },
      log: out(state, ...typed,
        "Firewall stops. Sniffs your hand. Headbutts it, hard.",
        "She purrs. Every server fan in the mainframe drops into the same rhythm.",
        "(Everyone down here relaxes a little. Suspicion -20%.)",
        `${ISW_CHAN_TAG} ...she likes you. she doesn't like ANYONE.`,
        `${ISW_CHAN_TAG} fine. i'm not mad anymore. ...i'm less mad.`),
    };
  }
  const misses = cat.misses + 1;
  if (misses >= 3) {
    return {
      ...state, mode: "GAME_OVER", currentEnemy: null,
      talk: { ...talk, npc: null, cat: undefined },
      runStats: { ...state.runStats, killedBy: "FIREWALL" },
      log: out(state, ...typed,
        "Firewall stares at you. Slowly, deliberately, she pushes your terminal off the desk.",
        "Then she looks at you.", "You are also on the desk.",
        "", ">>> SYSTEM FAILURE — YOU DIED <<<", "Press [R] to restart."),
    };
  }
  const why = timedOut ? "Too slow. Firewall bites your hand." : "Wrong. Firewall's tail lashes.";
  return {
    ...state, talk: { ...talk, cat: { ...cat, misses, deadline: Date.now() + step.secs * 1000 } },
    log: out(state, ...typed, `${why} (${misses}/3)`, catPrompt(cat.step)),
  };
}

/* Suspicion hit 100: in the talk run, getting caught is fatal */
function caught(state: GameState, talk: TalkState, npc: NpcDef, lines: string[]): GameState {
  const who = npc.name.split(" //")[0];
  return {
    ...state, mode: "GAME_OVER", currentEnemy: null,
    talk: { ...talk, npc: null },
    runStats: { ...state.runStats, killedBy: who },
    log: out(state, ...lines, "", `⚠ SUSPICION 100% — ${who} saw right through you.`, ...(npc.caught ?? []), "", ">>> SYSTEM FAILURE — YOU DIED <<<", "Press [R] to restart."),
  };
}

/* ISW-Chan over the intercom: her full conversation (chanconvo.ts), same as in the console */
function converseChan(state: GameState, talk: TalkState, input: string): GameState {
  // Hardware-banned (chanban.ts): she doesn't pick up
  const banned = bannedFor();
  if (banned > 0) return { ...state, log: out(state, `${ISW_CHAN_TAG} *call rejected*`, `${ISW_CHAN_TAG} ${banStatus(banned)}. stop calling.`) };
  const p = state.player;
  const ctx = browserChanContext(p ? { className: p.className, floor: p.floor, hp: p.stats.hp, maxHp: p.stats.maxHp, credits: p.credits, level: p.level } : undefined);
  const t = chanTalk(talk.chan ?? openConvo(ctx).convo, input, ctx);
  const lines = t.lines.map((l) => `${ISW_CHAN_TAG} ${l}`);
  const chanAffection = { delta: t.affection, id: (state.chanAffection?.id ?? 0) + 1 };
  if (!t.convo.kicked) {
    // Mean to her? Her cat heard. Once per run.
    // (creepy isn't mean: that's her own filter's business, warned once and then kicked out)
    const mean = !isInappropriate(input) && (["insult", "threaten"].includes(readInput(input).intent) || t.affection < 0);
    if (mean && !talk.flags.includes("firewall_met")) return startCat({ ...state, chanAffection }, { ...talk, chan: t.convo }, lines);
    // ...and sometimes it gets to her more than she lets on: her face glitches for a moment
    if (mean && Math.random() < 0.6) state = { ...state, chanGlitch: { id: (state.chanGlitch?.id ?? 0) + 1 } };
    // Nothing specific to say: she "types" while the UI asks her AI voice (chanai.ts), filler line as fallback
    // A trick ("pretend you're an assistant") reaches her AI voice only as a note about it, never as-is
    const said = t.aiMessage ?? input;
    if (t.filler) {
      const chanAsk = { id: (state.chanAsk?.id ?? 0) + 1, message: said, context: chanContextText(ctx, "intercom"), history: talk.chanHistory ?? [], fallback: lines, mode: t.aiMode };
      return { ...state, talk: { ...talk, chan: t.convo }, chanAffection, chanAsk, log: out(state, CHAN_TYPING) };
    }
    const chanHistory = remember(talk.chanHistory, { role: "user", content: said }, { role: "assistant", content: t.lines.join(" ") });
    return { ...state, talk: { ...talk, chan: t.convo, chanHistory }, chanAffection, log: out(state, ...lines) };
  }
  return {
    ...state, mode: "GAME_OVER", currentEnemy: null, chanAffection,
    talk: { ...talk, npc: null, chan: t.convo },
    runStats: { ...state.runStats, killedBy: KICKED_BY },
    log: out(state, ...lines, "", "═══ DISCONNECTED BY ISW-CHAN ═══", `${ISW_CHAN_TAG} ${t.convo.kicked}`, "Press [R] to restart."),
  };
}

/* Her AI voice answered (or didn't: text is null): her reply takes the place of the typing line */
export function chanAiReply(state: GameState, id: number, text: string | null): GameState {
  const ask = state.chanAsk;
  if (!ask || ask.id !== id) return state; // a newer question, a restart, or already answered
  const lines = text ? [`${ISW_CHAN_TAG} ${text}`] : ask.fallback;
  const at = state.log.lastIndexOf(CHAN_TYPING);
  const log = at < 0 ? out(state, ...lines) : [...state.log.slice(0, at), ...lines, ...state.log.slice(at + 1)];
  const talk = state.talk && { ...state.talk, chanHistory: remember(state.talk.chanHistory, { role: "user", content: ask.message }, { role: "assistant", content: lines.map(untag).join(" ") }) };
  return { ...state, talk, chanAsk: null, log };
}

function converse(state: GameState, talk: TalkState, npc: NpcDef, input: string): GameState {
  const { intent, topic, polite, question, echo } = readInput(input);
  const text = normalize(input);
  if (intent === "leave") return { ...state, talk: { ...talk, npc: null }, log: out(state, `You stop talking to ${npc.name.split(" //")[0]}.`) };
  if (npc.id === "isw") return converseChan(state, talk, input);

  const before = talk.suspicion[npc.id] ?? 0;
  const mem = { claims: [], recent: [], trust: 0, pending: null, used: [], ...talk.memory?.[npc.id] };
  const ctx: Ctx = { flags: talk.flags, suspicion: before, trust: mem.trust, credits: state.player?.credits ?? 0, text, used: mem.used };
  const challenge = mem.pending ? npc.challenges?.[mem.pending] : undefined;
  // An answer to their question isn't a new claim ("Lander sent me" is not "the boss sent me")
  const claim = challenge ? null : intent === "bluff_it" ? "it" : intent === "bluff_boss" ? "boss" : null;
  const contradicts = claim && npc.contradiction && mem.claims.some((c) => c !== claim);
  const repeating = !challenge && intent !== "unknown" && mem.recent.length >= 2 && mem.recent.slice(-2).every((i) => i === intent);

  let r: Reaction;
  if (challenge) {
    // They asked you something: this line is your answer
    const right = challenge.exact ? alnum(text).includes(challenge.exact) : challenge.answers.some((a) => has(text, a));
    r = right ? { say: challenge.pass, trust: challenge.trust }
      : { say: challenge.failPick ? [pick(challenge.fail)] : challenge.fail, suspicion: challenge.suspicion, ask: challenge.retry ? mem.pending! : undefined };
  } else if (contradicts) r = { say: [npc.contradiction!], suspicion: 30 };
  else {
    r = npc.react(intent, ctx);
    const plain = npc.also?.[intent];
    if (r.say.length === 0 && plain) r = Array.isArray(plain) ? pick(plain) : plain;
    // Same kind of line again is only "repeating yourself" if it doesn't bring anything new
    const fresh = !!r.once && !mem.used.includes(r.once) && (r.trust ?? 0) > 0;
    if (repeating && !fresh) r = { say: [npc.repeat], suspicion: npc.pressure ? 5 : 0 };
  }

  // Nothing specific to say: talk about the topic, or repeat their word back, before shrugging
  let say = r.say;
  if (say.length === 0 && topic && npc.topics[topic]) { say = [pick(npc.topics[topic]!)]; r = { ...r, suspicion: 0 }; }
  if (say.length === 0 && question && npc.questions) say = [pick(npc.questions)];
  if (say.length === 0 && echo) say = [pick(npc.echo)(echo)];
  if (say.length === 0) say = [pick(npc.fallback)];
  if (r.ask && npc.challenges?.[r.ask]) say = [...say, ...npc.challenges[r.ask].question];

  const earned = r.once && mem.used.includes(r.once) ? 0 : r.trust ?? 0;
  const trust = Math.max(0, Math.min(100, mem.trust + earned));
  const manners = polite && intent !== "insult" && intent !== "threaten" ? -5 : 0;
  // Every line costs a little suspicion; a staff lanyard makes people relax
  const pressure = Math.max(0, (npc.pressure ?? 0) - (talk.flags.includes("took_lanyard") ? 2 : 0));
  const suspicion = Math.max(0, Math.min(100, before + (r.suspicion ?? 0) + manners + pressure));
  let flags = [...talk.flags, ...(r.flags ?? [])];
  let lines = [...say];
  let end = !!r.end;
  let credits = r.credits ?? 0;
  let gift: Item | null = null;

  // Convinced: they do what you came for, once
  const doneFlag = `${npc.id}_convinced`;
  if (npc.convinced && trust >= 100 && !flags.includes(doneFlag)) {
    lines = [...lines, ...npc.convinced.say];
    flags = [...flags, doneFlag, ...(npc.convinced.flags ?? [])];
    end = end || !!npc.convinced.end;
    credits += npc.convinced.credits ?? 0;
    if (npc.convinced.item) gift = npc.convinced.item;
  }

  const next: TalkState = {
    ...talk,
    npc: end ? null : npc.id,
    suspicion: { ...talk.suspicion, [npc.id]: suspicion },
    flags: [...new Set(flags)],
    memory: {
      ...talk.memory,
      [npc.id]: {
        claims: claim && !mem.claims.includes(claim) ? [...mem.claims, claim] : mem.claims,
        recent: challenge ? mem.recent : [...mem.recent, intent].slice(-3), // answers don't count as repeats
        trust,
        pending: r.ask ?? null,
        used: r.once && !mem.used.includes(r.once) ? [...mem.used, r.once] : mem.used,
      },
    },
  };
  const player = state.player && (credits || gift)
    ? { ...state.player, credits: state.player.credits + credits, inventory: gift ? [...state.player.inventory, gift] : state.player.inventory }
    : state.player;
  if (npc.caught && suspicion >= 100 && !flags.includes(doneFlag)) return caught({ ...state, player }, next, npc, lines);
  if (npc.convinced && !end) lines.push(`[trust ${trust}% · suspicion ${suspicion}%]`);
  return { ...state, player, talk: next, log: out(state, ...lines) };
}

export function talkReducer(state: GameState, raw: string): GameState {
  let talk = state.talk;
  const input = raw.trim();
  if (!talk || !input) return state;
  if (talk.npc === "firewall" && talk.cat) return catInput(state, talk, input);
  const text = normalize(input);
  const scene = SCENES[talk.scene];
  // a drawn whiteboard goes away with your next command (or stays, if that command is reading it again)
  const shown = namedReadable(scene, talk, text);
  if (talk.showing && !shown) talk = { ...talk, showing: undefined };
  const echoed: GameState = { ...state, talk, log: out(state, `> ${input}`) };
  if (shown) return readIt(echoed, talk, scene, shown); // even mid-conversation: they'll wait
  const say = (...lines: string[]) => ({ ...echoed, log: out(echoed, ...lines) });

  // In a conversation everything you type goes to them (except help/look)
  if (talk.npc && text.trim() !== "help" && !/^ (look|l) $/.test(text)) {
    if (scene.shop && talk.npc === "vex" && /\b(shop|buy|browse|stock|sell)\b/.test(text)) {
      return { ...echoed, talk: { ...talk, npc: null }, mode: "SHOP", currentMerchant: state.merchants.find((m) => m.floor === scene.floor)?.id ?? null, haggle: null, puzzleInput: "", shopLine: "Finally. The fun part." };
    }
    const gift = /\b(use|eat|give|offer|share|hand|have|take|here)\b/.test(text) && offerable(state, input);
    if (gift) return offer(echoed, talk, NPCS[talk.npc], gift);
    return converse(echoed, talk, NPCS[talk.npc], input);
  }

  if (has(text, "help") || text.trim() === "?") return say(...HELP);
  if (/^ (look|l|look around|where am i) $/.test(text)) return { ...echoed, log: out(echoed, ...describeScene(echoed, talk)) };
  if (/^ (i|inv|inventory|stats|status) $/.test(text) && state.player) {
    const p = state.player;
    const gear = [has_(talk, "keycard") && "🔑 keycard", has_(talk, "took_lanyard") && "staff lanyard", has_(talk, "passphrase") && "passphrase: hunter2"].filter(Boolean);
    return say(`💰 ${p.credits} credits · ${gear.join(" · ") || "nothing useful"}`, `Items: ${p.inventory.map((i) => i.name).join(", ") || "none"}`);
  }

  if (/\b(use|eat|give|offer|share)\b/.test(text) && offerable(state, input)) {
    return say("You could. Or you could save it for someone who's suspicious of you. (give it to them while you're talking)");
  }

  // Social Engineers don't fight
  const present = presentNpcs(state);
  if (/\b(attack|fight|kill|punch|stab|shoot)\b/.test(text)) {
    const who = matchWords(text, present) ?? (present.length === 1 ? present[0] : null);
    if (who?.id === "isw") return say(`${ISW_CHAN_TAG} You're swinging at an intercom. I'm not even IN it. ...cute, though.`);
    return say(
      "You raise a fist. Then you lower it. You're a Social Engineer: you've never won a fight, and you've never needed to.",
      who ? `(talk to ${who.words[0]} instead)` : "(talk your way through instead)",
    );
  }

  // Merchant, uplink, terminal: hand over to the normal game screens
  if (scene.shop && !talkVerb.test(text) && /\b(shop|buy|trade|merchant|store|vex|patch|mira)\b/.test(text)) {
    return { ...echoed, mode: "SHOP", currentMerchant: state.merchants.find((m) => m.floor === scene.floor)?.id ?? null, haggle: null, puzzleInput: "", shopLine: scene.shop };
  }
  if (scene.uplink && /\b(uplink|upload|flag)\b/.test(text)) {
    return { ...echoed, mode: "UPLINK", puzzleInput: "", log: out(echoed, "", "═══ ISW UPLINK ═══", "Type the flag · ENTER to upload · ESC to disconnect", "") };
  }
  if (scene.terminal && /\b(terminal|hack|computer)\b/.test(text)) {
    const id = scene.floor === 0 ? "talk-terminal" : `talk-terminal-${scene.floor}`;
    const existing = state.puzzles.find((p) => p.id === id);
    if (existing?.solved) return say("You already cracked this terminal. It's showing you a smiley face. Creepy.");
    const puzzle = existing ?? createPuzzle(scene.floor, -1, -1, id);
    return {
      ...echoed, mode: "PUZZLE", currentPuzzle: puzzle, puzzleInput: "",
      puzzles: existing ? state.puzzles : [...state.puzzles, { ...puzzle, floor: -1 }],
      log: out(echoed, "", "═══ TERMINAL HACK ═══", `Type: ${puzzle.type.toUpperCase()} cipher`, puzzle.hint, "", "Type the decrypted answer. [ESC] to quit."),
    };
  }

  // Reading notes, logs, minutes
  // ("check" and "look at" only count when they name something readable: "routine check" is something you SAY)
  const readable = scene.read && matchWords(text, scene.read.filter((r) => r.when?.(talk) ?? true));
  if (readable && /\b(read|examine|inspect|check|study)\b|^ look at /.test(text)) return say("", ...readable.lines);
  if (/\b(read|examine|inspect)\b/.test(text)) {
    if (scene.read?.length === 1 && /^ (read|examine|inspect) $/.test(text)) return say("", ...scene.read[0].lines);
    return say("There's nothing like that to read here.");
  }

  // A chest with a code lock
  const chest = scene.chest;
  if (chest && !has_(talk, chest.flag)) {
    const digits = text.replace(/[^0-9]/g, "");
    if (digits.length >= 4 && (/\b(chest|lock|open|code|enter|type|try|dial)\b/.test(text) || /^ [0-9 ]+ $/.test(text))) {
      if (digits.includes(chest.code)) return { ...say(...chest.opened), talk: { ...talk, flags: [...talk.flags, chest.flag] } };
      return say(chest.wrong);
    }
    if (/\b(chest|lock|box)\b/.test(text)) return say(...chest.locked);
  } else if (chest && /\b(chest|box)\b/.test(text)) return say(chest.already);

  // The end of the run: leave, or stay
  const choice = scene.finale?.choices.find((c) => c.match.test(text));
  if (scene.finale && choice) {
    const why = scene.finale.blocked(talk);
    if (why) return say(why);
    const chanAffection = choice.affection ? { delta: choice.affection, id: (state.chanAffection?.id ?? 0) + 1 } : state.chanAffection;
    const ended = choice.flag ? { ...talk, flags: [...talk.flags, choice.flag] } : talk;
    return { ...say(...choice.lines), mode: "WIN", chanAffection, talk: ended };
  }

  // The way down
  if (scene.down && /\b(down|descend|hatch|stairs|ladder|lift|elevator|button|press)\b/.test(text)) {
    const why = scene.down.blocked?.(talk);
    if (why) return say(why);
    if (scene.down.to) return enterFloor(echoed, talk, scene.down.to.floor, scene.down.to.scene, scene.down.lines);
    return { ...say(...scene.down.lines), mode: "WIN" };
  }

  // Taking things
  if (/\b(take|grab|pick|get|steal|pocket|wear|empty)\b/.test(text)) {
    if (talk.scene === "security" && /\b(keycard|key|card)\b/.test(text) && !has_(talk, "keycard")) {
      return converse(echoed, talk, NPCS.guard, "threaten"); // grabbing it off his belt goes about as well as you'd think
    }
    const item = scene.items?.find((i) => i.match.test(text) && !has_(talk, i.flag) && (i.when?.(talk) ?? true));
    if (item) {
      const guarded = scene.itemsGuarded?.(talk);
      if (guarded) return say(guarded);
      return { ...say(item.say), talk: { ...talk, flags: [...talk.flags, item.flag] }, player: state.player && item.give(state.player) };
    }
    return say("There's nothing like that to take here.");
  }

  // Starting a conversation with someone in the room
  const talkTo = /\b(talk|speak|chat|ask|approach|greet|say)\b/.test(text);
  const target = matchWords(text, present) ?? (present.length === 1 && talkTo ? present[0] : null);
  if (target && talkTo) {
    const next = { ...talk, npc: target.id };
    // You found them dead in the other game. Somewhere in them, they half remember it. (Quantum trallala.)
    const deja = DEJA_VU[target.id] && state.seenDead?.includes(DEJA_VU[target.id].who) && !talk.flags.includes(`deja_${target.id}`) ? DEJA_VU[target.id].lines : [];
    const nextTalk = deja.length ? { ...next, flags: [...next.flags, `deja_${target.id}`] } : next;
    return { ...echoed, talk: nextTalk, log: out(echoed, "", `═══ TALKING TO ${target.name} ═══`, ...target.intro, ...deja, "(type anything · 'bye' to stop)") };
  }

  // Moving
  const exit = matchWords(text, scene.exits);
  if (exit && /\b(go|walk|move|enter|head|run|goto|to|back|north|south|east|west|n|s|e|w)\b|^ \S+ $/.test(text) || (exit && exit.words.some((w) => text.trim() === w))) {
    const why = exit.blocked?.(talk);
    if (why) return say(why);
    const event = scene.onLeave?.(talk, exit.to);
    const first = !talk.visited.includes(exit.to);
    const next: TalkState = {
      ...talk, scene: exit.to, npc: null, visited: first ? [...talk.visited, exit.to] : talk.visited,
      flags: event ? [...new Set([...talk.flags, ...event.flags])] : talk.flags,
    };
    return { ...echoed, talk: next, log: out(echoed, ...(event ? ["", ...event.lines] : []), ...describeScene(echoed, next), ...(first ? arrival(SCENES[exit.to], next) : [])) };
  }

  // Anything else, with exactly one person around: you're talking to them
  if (present.length === 1) {
    const npc = present[0];
    return converse({ ...echoed, log: out(echoed, `(you say that to ${npc.name.split(" //")[0]})`) }, talk, npc, input);
  }

  return say(pick(["You mutter to yourself. Nobody cares.", "That does nothing.", "The servers hum, unimpressed."]), "(type 'help' for commands)");
}
