/* What line 2 is doing right now: getting up, walking, or getting down on its knees. */

import type { BusRide } from "./types";

export function startPhase(ride: BusRide, phase: BusRide["phase"]) {
  Object.assign(ride, { phase, time: 0 });
}
