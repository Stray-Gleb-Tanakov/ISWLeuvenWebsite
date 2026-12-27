/* Where everything stands inside line 2. */

import { HIS_SEAT, INSIDE, isOnSeat, SEATS, STOP_BUTTON } from "./busRide";
import { isDoneTalking } from "./busTalk";
import type { PlacedModel } from "./modelOf";
import { moved, resized, type Model } from "./model";
import { busPole, busSeat, driversPlace, partition, straps } from "./modelsBus";
import { offDutyModel } from "./robotModels";
import { BUS_RIDE } from "./specialConfig";
import type { Game } from "./types";

/* All seats look to the front. */
const FRONT = -Math.PI / 2;
const RAIL = 0.93;
/* He's too tall for a bus, so he has folded his legs under the seat. */
const HIM = { size: 0.92, down: -0.2 };

/* These never change. */
const POLE = busPole(BUS_RIDE.ceiling, false, false);
const PARTITION = partition();
const SEAT_LOOKS = 3;
const SEAT_MODELS = Array.from({ length: SEAT_LOOKS }, (_, look) => busSeat(look));

const sitting = (model: Model): Model => ({ parts: moved(resized(model.parts, HIM.size), [0, -0.02, HIM.down]) });

export function placeInBus(game: Game): PlacedModel[] {
  const ride = game.busRide;
  if (!ride) return [];
  const { time } = game;
  const place = (x: number, y: number, bottom: number, model: () => Model, isFurniture = false): PlacedModel => {
    return { x, y, bottom, angle: FRONT, model, isFurniture };
  };
  const seats = [...SEATS, HIS_SEAT];
  const middle = INSIDE.middle;
  const isPressed = isDoneTalking(ride) || ride.phase === "kneeling";
  return [
    ...seats.map(({ x, y }, index) => place(x, y, 0, () => SEAT_MODELS[index % SEAT_LOOKS], !isOnSeat(game))),
    place(HIS_SEAT.x, HIS_SEAT.y, 0, () => sitting(offDutyModel(game))),
    place(1.45, 1.75, 0, () => driversPlace(Math.sin(ride.walked * 0.21) * 0.7, time), true),
    place(1.45, 2.25, 0, () => PARTITION),
    place(STOP_BUTTON.x, STOP_BUTTON.y, 0, () => busPole(BUS_RIDE.ceiling, true, isPressed)),
    ...[5, 7].map((y) => place(1.56, y, 0, () => POLE)),
    ...[1.62, 2.38].map((x) => place(x, middle.y + 0.6, RAIL, () => straps(5.4, ride.leanX, ride.leanY))),
  ];
}
