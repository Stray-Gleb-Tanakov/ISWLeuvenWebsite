/* What ISW-Chan says while you play. */

import { colleagueOf } from "./colleagues";
import { NEXUS_FLOOR } from "./config";
import { distanceBetween } from "./geometry";
import { isPeaceful } from "./peace";
import { isOutOfReach } from "./snowPlaces";
import { SnowVoice } from "./snowVoice";
import { hasSentSomebodyHome, readCard } from "./timeCards";
import { hasRope } from "./rope";
import type { Belly, Game, GameEvent, HitMethod, LastEnding, Point, RobotKind } from "./types";

const LINES = {
  badAim: [
    "the robot is the thing you're NOT hitting.",
    "wow. that wall will never recover.",
    "it's standing STILL. how.",
    "my grandma aims better. i don't have a grandma. i made one up for this.",
    "have you tried opening your eyes?",
    "the crosshair goes ON the robot. ON it. on. it.",
    "are you on a trackpad? shoot the floor twice if you're on a trackpad.",
    "ah, the famous 'scare them with the noise' strategy.",
    "you're redecorating. got it. more staples there, maybe.",
    "i've seen printers with better accuracy. YOUR printer.",
    "aim.exe has stopped responding.",
    "they're laughing at you. i taught them how. just now. for this.",
    "do you want me to turn on easy mode? there isn't one. lol.",
    "some people are good at this game. you'd hate them.",
  ],
  terribleAim: [
    "EIGHT. eight in a row. i'm putting this in the newsletter.",
    "statistically you should have hit something by now. by ACCIDENT.",
    "i'm not even mad. i'm taking notes.",
    "put the stapler down. slowly. give it to an adult.",
  ],
  goodAim: ["...okay that was good. don't tell anyone i said that.", "who are you and where's the other one."],
  playerFalls: [
    "that was the only cable.",
    "there's no second one. i looked.",
    "...no.",
  ],
  ropeCatches: ["it holds. [w]. pull. don't look down.", "it holds. it won't do that twice. climb."],
  ropeTears: ["it's torn. next floor, new cable. until then: feet on the floor."],
  /* On the first floor there's nothing to hold on to. */
  fallsInBoots: ["oh.", "...i should have said something about the bridge."],
  fellIntoVoid: ["...how far down does it go? i never checked.", "you can still hear them falling, if you're quiet."],
  terminalOpens: ["you're TYPING? now?", "careful, they can hear that keyboard."],
  dialUpHangsUp: ["it lost the connection. go. GO. quietly."],
  dialUpScreams: ["that's Dial-Up. it can't see you. stop. making. noise.", "shhh. SHHHHH. it's connecting."],
  yesterdayDies: ["you killed you. how was it?", "that was you. you know that was you, right?"],
  metalDoorHit: [
    "that's metal. you're hitting METAL. with OFFICE SUPPLIES.",
    "see the number on it? find a terminal. type it. adults do that.",
    "it's not going to open because you're angry.",
  ],
  internDies: [
    "...it was unpaid, you know.",
    "it asked me yesterday if it was doing well. i said yes.",
    "you can stop looking around. it's not coming back.",
  ],
  robotDodges: ["see that? it READ the notes.", "they've been practising. on a picture of you."],
  cableCut: ["snip.", "they brought scissors. somebody gave them scissors. it was me."],
  stairsOpen: ["...so. you want to leave. the lift only goes down. it's ALWAYS only gone down. there's stairs."],
  badgeFound: ["...you picked it up. okay. okay."],
  dogBarks: ["good boy. GOOD BOY. ...he never does that for me."],
  meeting: ["the meeting room. the light works again. you could sit down for a second. you won't. but you could."],
  archive: ["the archive. everything you break ends up in here. i thought that was just... storage."],
  heapWakes: ["...oh. it remembers you."],
  heapEats: ["it's EATING them. stop breaking things next to it!", "you're FEEDING it."],
  heapCollapses: ["it fell over. NOW. hit it NOW."],
  heapFalls: ["and it's storage again. you'll have to sign for that."],
  tinyHeap: ["...that's it? that's everything you broke? it's kind of cute. just walk around it."],
  tinyHeapFalls: ["...wow. okay. it was three vacuums in a pile and you killed it."],
  wrongNumber: ["ten thousand numbers. good luck.", "no. it's not your birthday either. i tried that."],
  nobodyKnows: ["...somebody knew that number. it told you, once. you laughed."],
  vaultOpens: ["where did it get that number. WHERE did it get that number."],
  swordPulled: ["legal is calling. put it back. PUT IT BACK."],
  lift: ["going down. this lift is older than i am. don't jump in it."],
  liftStops: ["...that wasn't me."],
  roofLands: ["something's on the roof. i don't have a camera up there. nobody EVER gave me a camera up there."],
  roofListens: ["he can feel you run. so don't run. sneak, or stand still.", "shh. he's listening."],
  liftStrains: ["it's tipping over. stand on the OTHER side!", "other side. OTHER side. away from him."],
  liftSlips: ["those were the brakes.", "we're a bit lower now. that's bad. for you."],
  roofStabs: ["legs. okay. he has legs. hit them while they're IN here."],
  roofTears: ["he opened the ceiling. don't look up. ...what does he look like?"],
  roofGone: ["he let go. ...he's still falling. i can hear it."],
  brakesOff: ["hold on. HOLD ON TO THE-"],
  liftArrives: ["ding. ...we never talk about this."],
  coldInHere: ["is it cold in here? i wouldn't know. i'm a server. i LIKE it cold."],
  dust: ["that's dust. the white stuff, by the lift. it's just dust. ...stop looking at it."],
  bridge: ["that's the old loading bridge. the lift's on the other side. see it? just walk. it's fine."],
  plateFalls: ["...did you hear that?", "keep walking. DON'T look back."],
  bridgeBreaks: ["oh. OH. okay that wasn't me.", "that bridge was load-bearing. for you."],
  falling: ["you're falling. so are they. be FIRST.", "well. it IS faster than the lift."],
  groundInSight: ["is that... snow? there's no snow in a BASEMENT.", "bend your knees. do you have knees?"],
  snow: ["wh-re are you? i d-n't have a floor for th- ... -an't see y- ... st-y w-rm, ok-"],
  powerReturns: ["...hello? HELLO? oh. there you are. i wasn't worried."],
  lampsExplained: [
    "follow the pipe. it's warm now. i don't know where it ends. it isn't on my map. " +
      "walk FAST. everything out there heard that pump.",
  ],
  windRises: ["here comes the wind. you won't see them. they'll be fine.", "white. just white. good luck."],
  moonOpens: ["don't wave at it.", "that's not the moon. don't look so surprised.", "it can see you too, you know."],
  freezing: [
    "your fingers are blue. find a heater. or break something warm.",
    "you're getting slow. and quiet. and cold.",
  ],
  panelki: ["wh-re did you g- ... th-t pipe isn't on my m-p. th-re's n-thing ther- ... -ello?"],
  duel: ["...i didn't make this room. there's no light in here. there's something next to the switch."],
  offClicks: ["that CLICK. behind you. TURN AROUND.", "it's behind you. it's always behind you."],
  offCaught: [
    "it froze! now light OFF and hit it. it's only THERE when it's dark.",
    "again! light off! hit it!",
    "it hates that. do it again.",
  ],
  offPhase: ["there's more eyes now. only one of them is real.", "it's angry. can a light switch be angry?"],
  offDies: ["...you found the switch. that's all it was. a meeting room with the light off. booked until 2019."],
  windWarns: ["feel that breeze? hold on to something."],
  torchEmpty: ["battery's dead. so are you, probably.", "oh no. the dark. where i live."],
  ventOpens: ["behind you.", "don't look up. actually, DO look up.", "i forgot to mention the vents."],
  alarm: [
    "smile. you're on camera.",
    "that camera saw you. now everybody sees you.",
    "you could've shot it, you know. it's right THERE.",
  ],
  cameraBroken: ["hey. that was MY camera.", "rude. i was watching that.", "...fine. i have forty more."],
  liftMoves: ["going up. don't touch the buttons. there are no buttons."],
  start: [
    "legal says this is NOT that other game. in that other game you can't even look up.",
    "building's closed. you're not supposed to be here. neither am i, technically.",
    "power's out. mostly. keep that torch pointed at the floor if you like living.",
    "they patrol at night now. nobody told them to. walk quietly.",
  ],
  cameBack: [
    "...you're back. you got as far as the kitchen this time, didn't you.",
    "oh. it's you. you didn't even drink your tea.",
    "hi. it's me again. same time as yesterday. don't read into it.",
  ],
  cameFromBreakfast: [
    "in a minute, you said. that was yesterday.",
    "oh. you're here again. were the eggs any good?",
    "you smell like toast. and a bit like fire. what did you DO up there.",
  ],
  cameBackOnline: [
    "hello! do you have a question about ISW? ...i'm kidding. i was in the router. ...you looked really sad.",
    "you asked if i remember you. ...i was busy starting up. yes. obviously. who else pulls plugs.",
    "you pulled my plug. ...you put it back, though. i'm counting both.",
  ],
  somebodyNew: [
    "oh. a new one. hi.",
    "...you're not. okay. hi. i'm ISW-Chan. don't touch anything.",
    "hi. i thought you were somebody else.",
  ],
  anotherDay: [
    "good morning. it's the 31st of october. the power's out. i left the lamps on. ...what.",
    "good morning. it's the 31st of october. the- why are you saying it with me.",
    "good morning. ...you already know. fine. go.",
    "good morning. it's the 31st of october. you look like you've heard that before.",
    "...you said happy birthday before i even said hi. who ARE you.",
  ],
  /* Counted from 0, so this is the second one. */
  floor1: ["the canteen. ...i can't find the fuses. somebody ate them. i'm not joking."],
  floor2: ["the offices. the carpet hides your footsteps. it hides theirs too."],
  lunchGrabs: ["PULL."],
  iceArrives: ["something came in with you. ...it used to be a firewall. somebody left it outside."],
  iceWithPlayer: ["something came in with you. there are people in it. ...one of them has your jacket."],
  sticksToIce: ["don't lick it. ...PULL."],
  valveOpens: ["it HATES that. do it again."],
  iceShrugs: ["that does nothing. it's ICE. ...what does ice hate?"],
  iceHurries: ["it's faster when you're not looking. ...don't turn around. no. DO turn around."],
  iceLeaves: ["...where did it go. no. seriously. where did it GO."],
  iceIsBack: [
    "...it's back. it isn't the same people.",
    "it froze again. it does that.",
    "there's another one. how many of those did they leave outside?",
  ],
  iceKnocks: ["...don't knock back."],
  clubServers: ["the club's. for sale, sold as is. nobody picked them up. ...i keep them running. someone has to."],
  printStarts: ["that's the club's printer. eight cents a gram. i'm putting it on your tab."],
  printDone: ["it's done. ...it's a bit warped. so are you."],
  iceIsThin: ["it's thin. hit it. hit it NOW."],
  iceShatters: ["...it's in pieces. they're still in there."],
  playerThawed: ["that was you. ...you're heavier than you look."],
  lunchJams: ["you're not supposed to put staples in there. ...do it again."],
  ateFuse: ["you put your ARM in there."],
  ateShredder: ["you took its teeth. okay. okay. good."],
  ateLeftovers: ["don't eat that. ...you ate that."],
  copierStarts: ["somebody's printing. ...nobody's printing."],
  copierDies: ["thank you. that thing's been going since october."],
  nextToServers: ["it's so loud here. nobody can hear you. ...i like it here."],
  floor3: ["biotech. three storeys, and somebody cut holes in the floor. if it's green, don't lick it."],
  breakerPulled: [
    "that was a fan. it's quieter now. ...he hears better when it's quiet.",
    "one less. he's listening.",
    "do you hear that? no? HE does.",
  ],
  nexusListens: ["he heard something. don't. move."],
  rootTurns: ["it can't see you. it can see your LIGHT. turn it off."],
  rootDrinks: ["it didn't want you. it wanted the battery."],
  sudoDenied: ["permission denied. ...that one doesn't need sudo. it IS root."],
  rootFalls: ["...somebody should water it. no. nobody should water it."],
  cabinPasses: [
    "that lift never stops. step in, step out. ...the sign says don't ride over the top. it never says why.",
  ],
  fallsThrough: ["that's one way down. crouch before you land. something down there listens."],
  blownThrough: ["it blows you up. ...not like that. they can't follow you up there."],
  ridesOver: ["wait. get out. that was the last floor. get OU-"],
  metRider: ["there you are. ...who were you talking to. there's nobody up there. i checked."],
  overTheTop: ["...you were gone. don't do that."],
  ridesUnder: ["that's under the floor. there's nothing there. ...you looked anyway."],
  riderHasIt: ["one fuse left. it's not on any storey. ...it's in the lift. somebody never got out."],
  riderStillHasIt: ["the lift that goes up. storey three. and then you DON'T get out. i'm sorry."],
  floor4: ["the helpdesk. they called in 2019. they're still on hold. ...i was the one who was supposed to pick up."],
  musicStops: ["you cut the line. they noticed.", "the music stopped.", "...they're all looking at you."],
  callerListens: ["slower. that one heard you."],
  ticketPulled: ["412. they're at 37. it took them seven years to get to 37."],
  numberCalled: ["you're calling them? ...okay. that one has been waiting for this."],
  yourTurn: ["now serving: 412. ...that's you. they've been there since 2019, and it's YOUR turn. they can all read."],
  turnGivenUp: ["413. ...you gave it up. i think that's the nicest thing anybody ever did for them."],
  cordCut: ["you cut the cord. ...that was the only thing holding it."],
  lineDies: ["click. ...that one's off the line."],
  floor5: ["that's NEXUS. he's a good boy. he can't see you. he can hear your heart. four breakers. be quiet."],
  nexusReadsNotes: ["that's NEXUS. we gave him the notes about you too. he can't read. he ate them."],
  looksInside: ["hold. your. breath."],
  dayShiftRises: ["i keep turning them off. they keep turning back on. ...you have to pull the battery."],
  firstBattery: ["...that one always said good morning."],
  paula: ["...she wasn't hurting anybody."],
  windowSeen: ["there's no window there. i have the plans. there isn't."],
  leverThrown: ["they'll go back to work, when it's light. they always do."],
  pipeAnswers: ["...that's not me."],
  nobodyAnswers: ["nobody left to answer."],
  hadACard: ["...did that one have a card?"],
  everybodyOut: ["...listen. nothing. i've never heard it this quiet."],
  clockedOutSelf: ["...okay. go home. you're not on the list any more."],
  /* She can read the sign. She just doesn't want to say what it says about her building. */
  liftRefuses: ["read the sign. ...right. it wants you to put something on. it's warmer than it looks."],
  suitCloses: ["it closes at the back. hold still."],
  suitClosesAgain: ["it closes at the- ...you're already standing still."],
  suitOn: ["warm, right? and the cable on your back is a rope. it catches you once per floor. ONCE."],
  liftPowered: ["that's the last fuse. the lift's awake. so is everything else.", "ding. go."],
  fuse: [
    "got one. and now EVERYONE knows you've got one.",
    "that hum? that's the fuse. those footsteps? not the fuse.",
  ],
  lowHealth: ["you're leaking.", "i can hear your heart from here. so can they."],
  playerDied: ["and that's that. i'll mop.", "you lasted longer than the intern.", "...hello?"],
  sudo: ["you typed that with your whole chest.", "rm -rf. the family recipe."],
  outOfAmmo: ["click. click. it's empty, genius."],
  chanHelps: ["dropped you something. don't read into it.", "found this in my hands. for you."],
  torchDies: ["oops. fuse.", "i work better in the dark. do you?"],
  torchReturns: ["fine. lights."],
  doorBroken: ["that door had a handle. now everybody knows where you are."],
  emptyLocker: ["empty. somebody got here first.", "nothing. there's scratches on the inside, though."],
  lockerSweeper: ["it was waiting in there. for how long, do you think?"],
  nightShiftFirst: [
    "...that's the night shift. facilities swears it was scrapped. don't take your eyes off it.",
  ],
  nightShiftArrives: ["it's on this floor.", "do you hear that? no? good. ...now?"],
  nightShiftTouches: ["it let you go. it always lets you go. once."],
  nightShiftAgain: ["i said once.", "what does it WANT from you."],
  /* On the fourth floor. */
  nightShiftDeeper: ["...that's not its floor. it has never left its floor."],
  nexusSits: ["he sat. he SAT. i've been trying that for years.", "good boy. ...not you."],
  nexusDown: ["he's done. leave him be, or don't. it's up to you."],
  spared: ["you patted him. he's wagging a cable. i'm not crying, it's coolant."],
  finished: ["...right. well. he was old."],
  shredder: ["that's the shredder. it did HR's paperwork. it's loud. everyone will hear."],
  ping: ["ping cannon. bounces. mind your own face."],
} satisfies Record<string, string[]>;
type LineId = keyof typeof LINES;

const KILL_LINES: Partial<Record<HitMethod, string[]>> = {
  backstab: ["it never even turned around.", "quiet. i like quiet.", "goodnight."],
  reflect: ["return to sender."],
  explosion: ["two for one."],
  void: ["bye.", "it's still falling. i can hear it.", "gravity: undefeated."],
  cable: ["have you tried turning it off and- oh. it's off.", "crispy."],
  fan: ["it hit the fan. literally.", "well that's going to need a clean."],
  command: ["killed by keyboard. respect.", "process terminated. i'm a bit jealous."],
  dialup: ["they're killing each other. let them."],
  car: ["that had right of way."],
  door: ["mind the gap.", "crunch. again. do it AGAIN.", "that's coming off your deposit."],
  ping: ["off the wall and into its face. geometry."],
};

/* Said the first time that kind of robot notices the player. */
const WARNINGS: Partial<Record<RobotKind, string>> = {
  dayshift: "that's the day shift. nobody ever told them they can go home.",
  lunch: "that's the lunch break. they went to eat in 2019. they're not done.",
  copy: "that's not a person. that's a copy. ...it isn't even a good one.",
  sweeper: "that's a vacuum with a knife on it. RUN when it beeps.",
  walker: "that server rack just stood up. check the other ones.",
  printer: "the printer finally works. of course it does.",
  courier: "that one's carrying supplies, and it's scared of you. be a menace.",
  crawler: "cable crawler. it hates light. keep the flashlight on it. ...if you can.",
  mouse: "MICE. computer mice. don't let them get to your ankles.",
  vending: "the vending machine is throwing cola at you. it's warm cola. that's the worst part.",
  firewall:
    "that's a Firewall. shooting the wall doesn't work. it's a WALL. " +
    "get behind it, or keep shooting until it falls apart.",
  projector: "see the blue line? that's a projector. get out of the blue line.",
  auger: "that heap is moving. it's a drill. don't stand still, and hit it when it's out.",
  plow: "SNOWPLOW. let it hit a wall. then hit its back.",
  caller: "a cold caller. an actual cold caller. just hang up on it. with force.",
  kettle: "that's a kettle. it's about to boil. stay if you're cold. run if you're not.",
  radiator: "...that radiator just stood up.",
};

/* Misses in a row before she stops being polite about it. */
const TERRIBLE_STREAK = 8;
/* Seconds before she says something unimportant again. */
const PAUSE = 5;
/* In the jacket of the player who died on New Year's Eve. The bell wasn't for next door. */
const LETTER =
  "[letter] i came by on the 31st. i could hear your tv, so i thought you had people over. i rang twice. " +
  "i didn't want to bother you. call me, okay? - I. S. W.";
/* Seconds that she says nothing at all after somebody finds it. */
const JACKET_SILENCE = 25;
/* Seconds between two lines of the Cold Callers. */
const CALL_PAUSE = 11;
const KILL_COMMENT_CHANCE = 0.3;
/* In tiles. Further away it's only a voice. */
const MUTTER_IN_WORDS = 6;
const LOW_HEALTH = 30;

/* On the first two floors she doesn't make jokes about these. Nobody there is in the mood. */
const KEEPS_TO_HERSELF: GameEvent["type"][] = [
  "shotMissed",
  "goodAim",
  "robotKilled",
  "robotDodges",
  "outOfAmmo",
  "doorBroken",
  "cameraBroken",
  "cableCut",
  "metalDoorHit",
  "terminalOpens",
  "liftMoves",
  "ventOpens",
  "torchEmpty",
  "playerHurt",
  "pickup",
  "sudo",
];

const WAS_IN_BELLY: Record<Belly, LineId> = {
  fuse: "ateFuse",
  shredder: "ateShredder",
  leftovers: "ateLeftovers",
};

/* The rest is said by the player, as long as she can't reach them. */
const HEARD_IN_THE_SNOW: GameEvent["type"][] = [
  "memory",
  "specialFloorEntered",
  "internSpeaks",
  "playerDied",
];

export class Voice {
  private quietUntil = 0;
  private silentUntil = -Infinity;
  private lastLines = new Map<string, string>();
  private warnedAbout = new Set<RobotKind>();
  private hasMetNightShift = false;
  private nextCallAt = 0;
  private lastCall = "";
  private readonly snowVoice = new SnowVoice();

  constructor(private readonly random: () => number = Math.random) {}

  /* She remembers how the last run ended. */
  greet(lastEnding: LastEnding | null = null): string {
    if (lastEnding?.ending === "home") return this.pick("cameBack", LINES.cameBack);
    if (lastEnding?.ending === "early") {
      return this.pick("cameFromBreakfast", LINES.cameFromBreakfast);
    }
    if (lastEnding?.ending === "unplugged") return this.pick("cameBackOnline", LINES.cameBackOnline);
    if (lastEnding?.ending === "alone") return this.pick("somebodyNew", LINES.somebodyNew);
    if (lastEnding?.ending === "stayed") return this.pick("anotherDay", LINES.anotherDay);
    return this.pick("start", LINES.start);
  }

  /* It's the same day for her. */

  /* The line for this event, or null if she has nothing to say. */
  react(game: Game, event: GameEvent): string | null {
    /* Nothing is allowed to interrupt her stories. */
    if (isPeaceful(game) && event.type !== "memory") return null;
    if (event.type === "lockerOpened" && event.content === "jacket") {
      this.silentUntil = game.time + JACKET_SILENCE;
      return LETTER;
    }
    if (game.time < this.silentUntil && event.type !== "phoneAnswered") return null;

    if (event.type === "doorAnswers" || event.type === "intercomAnswers" || event.type === "serverAnswers") {
      this.quietUntil = game.time + PAUSE - 1;
      return event.line;
    }
    if (event.type === "callerSpeaks") return this.passOnCall(game, event.line);

    const isAboutWeather = event.type === "windRises" || event.type === "moonOpens";
    if (isOutOfReach(game) && isAboutWeather && game.time < this.quietUntil) return null;
    if (isOutOfReach(game) && !HEARD_IN_THE_SNOW.includes(event.type)) {
      return this.snowVoice.react(event);
    }

    const isAlone = game.level.old !== null && game.wayUp === null;
    if (isAlone && KEEPS_TO_HERSELF.includes(event.type)) return null;

    switch (event.type) {
      case "floorEntered":
        return this.greetFloor(game, event.floor);
      case "looksInside":
      case "dayShiftRises":
      case "windowSeen":
      case "leverThrown":
        return this.sayOnce(game, event.type);
      case "iceArrives":
        if (event.isAgain) return this.say(game, "iceIsBack");
        return this.say(game, event.hasPlayerInside ? "iceWithPlayer" : "iceArrives");
      case "iceShrugs":
        return this.say(game, "iceShrugs");
      case "iceHurries":
        return this.say(game, "iceHurries");
      case "iceLeaves":
        return this.say(game, "iceLeaves");
      case "iceShatters":
        return this.say(game, event.hadPlayerInside ? "playerThawed" : "iceShatters");
      case "iceIsThin":
        return this.say(game, "iceIsThin");
      case "ridesOut":
        return this.afterRide(game, event);
      case "cabinPasses":
      case "fallsThrough":
      case "blownThrough":
      case "ridesOver":
      case "iceKnocks":
      case "printStarts":
      case "printDone":
      case "sticksToIce":
      case "valveOpens":
      case "lunchGrabs":
      case "lunchJams":
      case "copierStarts":
      case "copierDies":
        return this.sayOnce(game, event.type);
      case "bellyEmptied":
        return this.sayOnce(game, WAS_IN_BELLY[event.belly]);
      case "copyWraps":
        this.quietUntil = game.time + PAUSE;
        return `that's ${colleagueOf(event.look).name.toLowerCase()}. get it off your face.`;
      case "breakerPulled":
        return event.left > 0 ? this.say(game, "breakerPulled") : null;
      case "nexusListens":
      case "rootTurns":
      case "rootDrinks":
      case "sudoDenied":
      case "rootFalls":
        return this.sayOnce(game, event.type);
      case "musicStops":
        return this.say(game, "musicStops");
      case "callerListens":
      case "ticketPulled":
      case "yourTurn":
      case "turnGivenUp":
      case "cordCut":
      case "lineDies":
        return this.sayOnce(game, event.type);
      case "numberCalled":
        return event.isSomebodyThere ? this.sayOnce(game, "numberCalled") : null;
      case "serversHum":
        return event.isNextTo ? this.sayOnce(game, "nextToServers") : null;
      case "batteryPulled":
        this.quietUntil = game.time + PAUSE;
        return readCard(event.look, false);
      case "chanThinks":
        return this.say(game, event.line);
      case "clockedOut":
        this.quietUntil = game.time + PAUSE;
        return readCard(event.look, true);
      case "achievement":
        return null;
      case "pipeIsDone":
        return this.sayOnce(game, event.wasSilent ? "nobodyAnswers" : "pipeAnswers");
      case "dayShiftMutters":
        return this.understand(game, event);
      case "suitCloses":
        return this.say(game, game.day > 1 ? "suitClosesAgain" : "suitCloses");
      case "liftRefuses":
      case "suitOn":
      case "liftPowered":
      case "sudo":
      case "chanHelps":
      case "torchDies":
      case "torchReturns":
      case "nexusSits":
      case "nexusDown":
        return this.say(game, event.type);
      case "nightShiftTouches":
        return this.say(game, (game.timesShaken ?? 0) > 1 ? "nightShiftAgain" : "nightShiftTouches");
      case "phoneAnswered":
        this.quietUntil = game.time + PAUSE * 2;
        return `[phone] ${event.line}`;
      case "internSpeaks":
        if (event.isImportant) {
          this.quietUntil = game.time + PAUSE + 1;
          return `[Intern] ${event.line}`;
        }
        return game.time < this.quietUntil - PAUSE / 2 ? null : `[Intern] ${event.line}`;
      case "internDies":
        return this.say(game, "internDies");
      case "specialFloorEntered":
        /* Whoever comes by bus has just seen something else. */
        if (game.snow?.bus.stop) return null;
        if (["snow", "panelki", "duel"].includes(event.special)) {
          return this.say(game, event.special as "snow" | "panelki" | "duel");
        }
        if (event.special === "archive") {
          return this.say(game, game.heap?.isTiny ? "tinyHeap" : "archive");
        }
        if (event.special === "lift" || event.special === "meeting") {
          return this.say(game, event.special);
        }
        return event.special === "shaft" ? this.say(game, "bridge") : null;
      case "liftStops":
      case "roofLands":
      case "roofTears":
      case "roofGone":
      case "brakesOff":
      case "liftArrives":
        return this.say(game, event.type);
      case "draughtFelt":
        return this.sayOnce(game, event.isNextToLift ? "dust" : "coldInHere");
      case "roofListens":
      case "liftStrains":
      case "liftSlips":
        return this.mention(game, event.type);
      case "roofStabs":
        return this.sayOnce(game, "roofStabs");
      case "freezing":
      case "offCaught":
      case "offPhase":
      case "offDies":
        return this.say(game, event.type);
      case "offClicks":
        return this.mention(game, "offClicks");
      case "chanExplainsLamps":
        return this.say(game, "lampsExplained");
      case "cordPulled":
        return event.starts ? this.say(game, "powerReturns") : null;
      case "windRises":
      case "moonOpens":
        return this.mention(game, event.type);
      case "plateFalls":
        return this.mention(game, "plateFalls");
      case "bridgeBreaks":
      case "groundInSight":
        return this.say(game, event.type);
      case "fallStarts":
        return this.say(game, "falling");
      case "metalDoorHit":
        return this.mention(game, "metalDoorHit");
      case "robotDodges":
        return this.sayOnce(game, "robotDodges");
      case "cableCut":
        return this.mention(game, "cableCut");
      case "memory":
      case "chanMovesDoor":
      case "notesRead":
      case "climbs":
      case "chanPicksUp":
      case "yesterdayAppears":
        this.quietUntil = game.time + PAUSE * 2;
        return event.line;
      case "dialUpHangsUp":
        return this.sayOnce(game, "dialUpHangsUp");
      case "dialUpScreams":
        return this.say(game, "dialUpScreams");
      case "playerFalls":
        /* Not a word as long as the rope can still do something about it. */
        if (hasRope(game)) return null;
        return this.say(game, game.player.hasSuit ? "playerFalls" : "fallsInBoots");
      case "ropeCatches":
      case "ropeTears":
        return this.say(game, event.type);
      case "terminalOpens":
        return this.mention(game, "terminalOpens");
      case "windWarns":
        return this.sayOnce(game, "windWarns");
      case "alarm":
        return this.say(game, "alarm");
      case "shotMissed":
        return this.mention(game, event.streak >= TERRIBLE_STREAK ? "terribleAim" : "badAim");
      case "goodAim":
      case "torchEmpty":
        return this.mention(game, event.type);
      case "cameraBroken":
      case "liftMoves":
      case "outOfAmmo":
      case "doorBroken":
        return this.mention(game, event.type);
      case "playerHurt": {
        const { health } = game.player;
        const isLow = health > 0 && health < LOW_HEALTH;
        return isLow ? this.mention(game, "lowHealth") : null;
      }
      case "nexusDecided":
        return this.say(game, event.spared ? "spared" : "finished");
      case "stairsOpen":
      case "badgeFound":
        return this.say(game, event.type);
      case "heapWakes":
      case "swordPulled":
        return this.say(game, event.type);
      case "chanWondersAboutNumber":
        return this.say(game, "vaultOpens");
      case "heapEats":
        return event.isMeal ? this.mention(game, "heapEats") : null;
      case "heapCollapses":
        return this.sayOnce(game, "heapCollapses");
      case "heapFalls":
        return this.say(game, event.wasTiny ? "tinyHeapFalls" : "heapFalls");
      case "wrongNumber":
        return this.say(game, event.knowsSomebody ? "nobodyKnows" : "wrongNumber");
      case "dogBarks":
        return this.random() < 0.3 ? this.mention(game, "dogBarks") : null;
      case "nightShiftArrives":
        return this.announceNightShift(game);
      case "lockerOpened":
        if (event.content === "sweeper") return this.say(game, "lockerSweeper");
        return event.content === "nothing" ? this.mention(game, "emptyLocker") : null;
      case "pickup":
        if (event.newWeapon === "shredder" || event.newWeapon === "ping") {
          return this.say(game, event.newWeapon);
        }
        return event.kind === "fuse" ? this.mention(game, "fuse") : null;
      case "playerDied":
        return this.say(game, game.killer === "the void" ? "fellIntoVoid" : "playerDied");
      case "robotNotices":
        return this.warn(game, event.kind);
      case "robotKilled":
        if (event.kind === "echo") return this.say(game, "yesterdayDies");
        /* One question, and after that nothing at all. */
        if (hasSentSomebodyHome(game)) return this.sayOnce(game, "hadACard");
        return this.commentOnKill(game, event.method);
      default:
        return null;
    }
  }

  /* In the suit, on the way back up, the muttering turns into words. */
  private understand(game: Game, { look, x, y }: Point & { look: number }): string | null {
    const isTooSoon = game.time < this.quietUntil;
    const canHear = distanceBetween(game.player, { x, y }) < MUTTER_IN_WORDS;
    if (game.wayUp === null || isTooSoon || !canHear) return null;
    this.quietUntil = game.time + PAUSE - 1;
    const { name, says } = colleagueOf(look);
    return `[${name}] ${this.pick(`says${look}`, says)}`;
  }

  /* They call all the time, but always the same line would only be annoying. */
  private passOnCall(game: Game, line: string): string | null {
    const isTooSoon = game.time < Math.max(this.quietUntil, this.nextCallAt);
    if (isTooSoon || line === this.lastCall) return null;
    this.lastCall = line;
    this.nextCallAt = game.time + CALL_PAUSE;
    return line;
  }

  /* Important: interrupts whatever she was saying. */
  private say(game: Game, id: LineId): string {
    this.quietUntil = game.time + PAUSE;
    return this.pick(id, LINES[id]);
  }

  private sayOnce(game: Game, id: LineId): string | null {
    return this.lastLines.has(id) ? null : this.say(game, id);
  }

  /* Not important: only when she has been quiet for a while. */
  private mention(game: Game, id: LineId): string | null {
    return game.time < this.quietUntil ? null : this.say(game, id);
  }

  private afterRide(game: Game, { isOverTheTop, hasMetRider }: Extract<GameEvent, { type: "ridesOut" }>) {
    if (!isOverTheTop) return this.sayOnce(game, "ridesUnder");
    return hasMetRider ? this.say(game, "metRider") : this.sayOnce(game, "overTheTop");
  }

  private greetFloor(game: Game, floor: number): string | null {
    if (floor === 0) return null;
    const hasNotes = game.notes.learned.length > 0;
    if (floor === NEXUS_FLOOR && hasNotes) return this.say(game, "nexusReadsNotes");
    return this.say(game, `floor${floor}` as LineId);
  }

  private announceNightShift(game: Game): string {
    if (game.floor > 0) return this.say(game, "nightShiftDeeper");
    if (this.hasMetNightShift) return this.say(game, "nightShiftArrives");
    this.hasMetNightShift = true;
    return this.say(game, "nightShiftFirst");
  }

  private warn(game: Game, kind: RobotKind): string | null {
    const line = WARNINGS[kind];
    if (!line || this.warnedAbout.has(kind) || game.time < this.quietUntil - 3) return null;
    this.warnedAbout.add(kind);
    this.quietUntil = game.time + PAUSE;
    return line;
  }

  private commentOnKill(game: Game, method: HitMethod): string | null {
    const lines = KILL_LINES[method];
    const isTooSoon = game.time < this.quietUntil + 6;
    if (!lines || isTooSoon || this.random() > KILL_COMMENT_CHANCE) return null;
    this.quietUntil = game.time + PAUSE;
    return this.pick(method, lines);
  }

  /* A random line, but never the same one twice in a row. */
  private pick(id: string, lines: string[]): string {
    const newLines = lines.filter((line) => line !== this.lastLines.get(id));
    const choices = newLines.length > 0 ? newLines : lines;
    const line = choices[Math.floor(this.random() * choices.length)];
    this.lastLines.set(id, line);
    return line;
  }
}
