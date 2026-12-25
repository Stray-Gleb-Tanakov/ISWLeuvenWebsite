/* What the player says to themselves in the snow, where ISW-Chan can't hear them. */

import type { GameEvent, SnowPlace } from "./types";

const PLACES: Record<SnowPlace["id"], string> = {
  crash: "that's the bridge. most of it.",
  busStop: "a bus stop. the next one comes in 412 minutes.",
  lake: "ice. something down there still has its lights on. i'll walk. slowly.",
  racks: "server racks. somebody left them outside. they're still running.",
  generator: "a generator. there's a cord on it.",
  door: "a door! ...no power. a line of dead lamps goes back into the snow.",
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
const CORD = ["come on.", "come ON."];

/* Remembers what has been said, so nothing is said twice. */
export class SnowVoice {
  private gusts = 0;
  private pulls = 0;
  private hasWarnedAboutIce = false;

  /* Null if there is nothing to say. */
  react(event: GameEvent): string | null {
    const line = this.lineFor(event);
    return line ? `[you] ${line}` : null;
  }

  private lineFor(event: GameEvent): string | null {
    switch (event.type) {
      case "placeFound":
        return PLACES[event.id];
      case "snowmanSeen":
        return SNOWMAN[event.times - 1] ?? null;
      case "busSeen":
        return "...that's a bus. why does it have LEGS.";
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
