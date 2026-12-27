/* The way back out of the helpdesk. When the third fuse is in, the display behind the counter jumps to the
   number of the player. There are eleven people in front of it who have been waiting since 2019, and all of
   them can read.

   They only sit down again when the player presses the button for the next number, and gives up their turn. */

import { HELPDESK } from "./helpdeskConfig";
import { lightWaitingRoom } from "./helpdeskPlan";
import type { Game } from "./types";

/* They don't mind any more what somebody does who let them go first. Except for running and breaking things. */
export const isForgiven = ({ helpdesk }: Pick<Game, "helpdesk">): boolean => helpdesk?.turn === "givenUp";

export const isYourTurn = ({ helpdesk }: Pick<Game, "helpdesk">): boolean => helpdesk?.turn === "now";

/* Called every step. The lift isn't enough: it takes a moment before the display notices. */
export function updateYourTurn(game: Game, seconds: number) {
  const { helpdesk, liftPowered, wayUp } = game;
  if (!helpdesk || !liftPowered || wayUp || helpdesk.turn !== "waiting") return;
  helpdesk.untilYourTurn -= seconds;
  if (helpdesk.untilYourTurn > 0) return;
  helpdesk.turn = "now";
  lightWaitingRoom(game.level, HELPDESK.lightWhenCalled);
  helpdesk.serving = HELPDESK.yourNumber;
  game.events.push({ type: "yourTurn", hasTicket: helpdesk.hasTicket });
}

export function giveUpTurn({ helpdesk, events }: Game) {
  if (helpdesk?.turn !== "now") return;
  helpdesk.turn = "givenUp";
  events.push({ type: "turnGivenUp" });
}
