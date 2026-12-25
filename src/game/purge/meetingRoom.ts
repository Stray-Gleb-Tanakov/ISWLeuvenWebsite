/* On the way up: the room where OFF used to be. Somebody fixed the light, and the robots had their last
   meeting in here. A place to catch your breath. */

import { createMeetingRoom, ROOM_ENDS } from "./off";
import type { Game, ItemKind, Point } from "./types";
import { WAY_UP } from "./config";
import { dropItem } from "./spawn";

const BOARD: Point = { x: 12.5, y: 1.6 };
const CHAIRS: Point[] = [
  { x: 9.2, y: 3.6 },
  { x: 10.6, y: 4.2 },
  { x: 14.4, y: 4.2 },
  { x: 15.8, y: 3.6 },
  { x: 9.8, y: 5.4 },
  { x: 15.2, y: 5.4 },
];
const LAST_MEETING = [
  "ABOUT THE INTRUDER",
  "- walks UP now. nobody wrote down what to do when it walks up",
  "- maybe it only wants to go home",
  "- (crossed out: the whole list)",
  "any questions? (one. can we come)",
];
const LEFT_BEHIND: { kind: ItemKind; x: number; y: number }[] = [
  { kind: "heal", x: 11.5, y: 8.8 },
  { kind: "heal", x: 13.5, y: 8.8 },
  { kind: "heal", x: 12.5, y: 9.4 },
  { kind: "battery", x: 7.5, y: 6.5 },
  { kind: "staples", x: 17.5, y: 8.5 },
  { kind: "toner", x: 6.5, y: 8.5 },
  { kind: "plate", x: 12.5, y: 12.5 },
];

export function setUpMeeting(game: Game) {
  game.level = createMeetingRoom(WAY_UP.meetingLight);
  const { lift, door } = ROOM_ENDS;
  Object.assign(game.player, { x: lift.x + 0.5, y: lift.y + 0.5, angle: Math.PI });
  game.exit = door;
  game.liftPowered = true;
  game.props = [
    { kind: "whiteboard", ...BOARD },
    { kind: "mug", x: BOARD.x + 1.5, y: BOARD.y + 1.2 },
    ...CHAIRS.map((chair) => ({ kind: "chair" as const, ...chair })),
  ];
  game.notes.board = LAST_MEETING;
  for (const { kind, x, y } of LEFT_BEHIND) dropItem(game, kind, { x, y });
}
