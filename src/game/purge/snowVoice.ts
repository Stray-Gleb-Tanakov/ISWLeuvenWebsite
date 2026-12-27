/* What the player says to themselves in the snow, where ISW-Chan can't hear them. */

import { LAST_STOP, lineOnSign, SIGN } from "./busTexts";
import type { BasementThing, GameEvent, RobotKind, SnowPlace } from "./types";

/* Somebody is in there, behind all the biscuits. */
const KIOSK_LINE = "[kiosk] we're closed. ...wait, did you cross the STREET for this? take it. just take it.";
const PLACES: Record<Exclude<SnowPlace["id"], "busStop">, string> = {
  crash: "that's the bridge. most of it.",
  lake: "ice. something down there still has its lights on. i'll walk. slowly.",
  racks: "server racks. somebody left them outside. they're still running.",
  generator: "a boiler house. the fire's out. there's a cord on the pump.",
  courtyard: "apartment blocks. somebody still lives here. look at the windows.",
  swing: "a swing. it's moving. ...it's the wind. it's just the wind.",
  street: "a street. there's nobody in those cars. and they're not slowing down.",
  kiosk: KIOSK_LINE,
  pipe: "a heating pipe. it has to end at somebody's house. ...it's ice cold.",
};
const LOCKED = [
  "the way down. it's locked. one of the neighbours must have the key.",
  "still locked.",
];
/* What the player says when they see it, and when they touch it. */
const THINGS: Record<BasementThing, { seen: string; used: string }> = {
  laundry: {
    seen: "somebody's washing. it's still warm. ...it's moving. there's no wind down here.",
    used: "i folded one of the shirts. it's my size.",
  },
  train: {
    seen: "a model railway. it's running. somebody built all of it. even the bus stop.",
    used: "i stopped it. ...it started again.",
  },
  cinema: {
    seen: "five chairs and a bedsheet. it's showing somebody with a flashlight. from behind.",
    used: "i'm not turning around.",
  },
  piano: {
    seen: "a piano. somebody practises down here, so the others can sleep.",
    used: "i only know the beginning.",
  },
  cats: {
    seen: "cats. eleven of them. all on the warm pipe.",
    used: "okay. OKAY. i can't feel my fingers any more, but in a good way.",
  },
  suitcase: {
    seen: "that's my name on this one. a sled, two cups, and a suitcase.",
    used: "it's heavy. it's packed. ...when did i pack it?",
  },
};
const SOMEBODY_ELSES = {
  seen: "somebody's things. a sled, two cups, and a suitcase.",
  used: "it's packed. whoever it was, they didn't take it with them.",
};
/* The first time, the second time, and so on. After that it isn't news any more. */
const SNOWMAN = [
  "a snowman. it's wearing a lanyard.",
  "is that the same snowman?",
  "it keeps pointing over there.",
  "okay. OKAY. i'm going.",
];
const GUSTS = [
  "all that wind has to come from somewhere.",
  "can't see my own hands.",
  "it's always from the same side, this wind.",
];
/* For every door where nobody answers. After that the player stops talking about it. */
const NOBODY_HOME = [
  "nobody.",
  "nobody home.",
  "i can hear a clock in there. that's all.",
  "the light's off. what did i expect.",
  "there's snow coming out from under this one.",
];
/* The first time the player sees one of them. */
const ROBOTS: Partial<Record<RobotKind, string>> = {
  auger: "something's moving. UNDER the snow.",
  plow: "headlights. that's a snowplow. that's not stopping.",
  caller: "a phone. it's flying. it's calling ME.",
  kettle: "is something whistling?",
  radiator: "okay. that radiator just stood up.",
};
const STAIRS = [
  "it's not warm in here either. but there's no wind.",
  "same stairs. same smell. am i in a different house?",
];
const CORD = ["come on.", "come ON."];

/* The cage with a name on it isn't the name of somebody who is new here. */
function textsFor({ id, isNewHere }: { id: BasementThing; isNewHere: boolean }) {
  return id === "suitcase" && isNewHere ? SOMEBODY_ELSES : THINGS[id];
}

/* Remembers what has been said, so nothing is said twice. */
export class SnowVoice {
  private gusts = 0;
  private pulls = 0;
  private hasWarnedAboutIce = false;
  private readonly robotsSeen = new Set<RobotKind>();
  private emptyFlats = 0;
  private houses = 0;
  private lockedDoors = 0;
  private basements = 0;
  private hasSeenDoorkeeper = false;

  /* Null if there is nothing to say. */
  react(event: GameEvent): string | null {
    const line = this.lineFor(event);
    if (!line || line.startsWith("[")) return line;
    return `[you] ${line}`;
  }

  private enterOwnHouse(isNewHere: boolean): string | null {
    if (this.hasSeenDoorkeeper) return null;
    this.hasSeenDoorkeeper = true;
    const doorkeeper = "there's a man in the doorway. he's got a mug.";
    return isNewHere ? doorkeeper : `i know this one. ${doorkeeper}`;
  }

  private noticeRobot(kind: RobotKind): string | null {
    if (this.robotsSeen.has(kind)) return null;
    this.robotsSeen.add(kind);
    return ROBOTS[kind] ?? null;
  }

  private lineFor(event: GameEvent): string | null {
    switch (event.type) {
      case "placeFound":
        /* The sign there is always different. */
        return event.id === "busStop" ? null : PLACES[event.id];
      case "busSignRead":
        return lineOnSign(event.minutes, event.isFirstTime);
      case "busComes":
        return SIGN.comes;
      case "busWaits":
        return SIGN.here;
      case "busLeaves":
        return SIGN.missed;
      case "busAtHome":
        return LAST_STOP;
      case "snowmanSeen":
        return SNOWMAN[event.times - 1] ?? null;
      case "busSeen":
        return "...that's a bus. why does it have LEGS.";
      case "houseEntered":
        if (event.isHome) return this.enterOwnHouse(event.isNewHere);
        return STAIRS[this.houses++] ?? null;
      case "nobodyAnswers":
        return NOBODY_HOME[this.emptyFlats++] ?? null;
      case "flatOpens":
        return event.isDark ? "it's open. why's it open." : null;
      case "ownDoorSeen":
        return event.isNewHere
          ? "there's letters sticking out of this one. weeks of them."
          : "that's my name on the door. there's another one under it. i can't read it.";
      case "soupSmelled":
        return "it smells like soup here. ...i haven't eaten since when.";
      case "visitorsCome":
        return "the door downstairs. somebody's coming up.";
      case "intercomSilent":
        return "it just rings.";
      case "basementLocked":
        return LOCKED[Math.min(LOCKED.length - 1, this.lockedDoors++)];
      case "basementEntered":
        return this.basements++ === 0 ? "it's warm down here. mind your head." : null;
      case "basementThingSeen":
        return textsFor(event).seen;
      case "basementThingUsed":
        return textsFor(event).used;
      case "blockLiftRefused":
        return "no. no more lifts today.";
      case "robotNotices":
        return this.noticeRobot(event.kind);
      case "windRises":
        return GUSTS[this.gusts++] ?? null;
      case "freezing":
        return "can't feel my fingers.";
      case "moonOpens":
        return "did the moon just blink?";
      case "iceCracks":
        if (this.hasWarnedAboutIce) return null;
        this.hasWarnedAboutIce = true;
        return "don't run. don't RUN.";
      case "iceBreaks":
        return "COLD. cold cold cold cold.";
      case "cordPulled":
        return event.starts ? null : CORD[this.pulls++ % CORD.length];
      default:
        return null;
    }
  }
}
