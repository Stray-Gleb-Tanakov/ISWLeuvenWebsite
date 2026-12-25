/* The emergency phone in the lift. */

import type { Game } from "./types";
import { STUCK_LIFT as LIFT } from "./specialConfig";

const FIRST_CALL =
  "lift service, good evening. are you stuck? ...yes. we can see that. " +
  "stay calm. our technician is on his way down to you. he's very thorough.";
const HE_IS_GONE =
  "our technician isn't answering his phone. never mind. " +
  "we're letting go of the brakes now. please hold the rail.";
const HE_COMPLAINED =
  "our technician says that you keep hitting him. we don't do that here. " +
  "we're letting go of the brakes now. please hold the rail.";

export function ringLiftPhone(game: Game) {
  const [phone] = game.phones;
  phone.isDead = false;
  phone.ringsFor = LIFT.ringTime;
}

export function answerLiftPhone(game: Game, isTechnicianThere: boolean) {
  const secondCall = isTechnicianThere ? HE_COMPLAINED : HE_IS_GONE;
  const line = game.stuckLift!.calls === 1 ? FIRST_CALL : secondCall;
  game.events.push({ type: "phoneAnswered", line });
}
