/* What the club has left down here. All of it is really on the website: the workshops, the 3D printer, the
   servers that are for sale, and the arrows that lead to the room in the basement. No names of anybody. */

import type { ItemKind } from "./types";

export const CLUB = {
  /* On every floor. */
  posters: 3,
  arrows: 5,
  /* On the floors with server racks. */
  servers: 3,
  firstFloorWithServers: 2,
  /* In tiles. */
  apart: 5,
  elbowRoom: 0.75,
  posterHeight: 0.36,
  arrowHeight: 0.7,
  labelHeight: 0.55,
  readsWithin: 1.15,
  /* In seconds. */
  printTime: 9,
  printerHumsEvery: 0.9,
  thinksAfter: 4.5,
};

/* In tiles. How close somebody gets to its middle is chosen so that the middle of the tile stays free. */
export const PRINTER = { toWall: 0.33, toFront: 0.32, toSide: 0.46, dropsInFront: 0.6 };

/* It prints whatever was in the queue. */
export const PRINTS: ItemKind[] = ["plate", "staples", "plate", "pings"];

export type PosterPicture = "branches" | "dice" | "film" | "target" | "server" | "question";

export interface Poster {
  title: string[];
  below: string;
  picture: PosterPicture;
  color: "red" | "blue" | "green" | "yellow";
}

export const POSTERS: Poster[] = [
  { title: ["GIT", "WORKSHOP"], below: "C106", picture: "branches", color: "red" },
  { title: ["GAME", "NIGHT"], below: "WITH YOU", picture: "dice", color: "blue" },
  { title: ["MOVIE", "NIGHT"], below: "POPCORN", picture: "film", color: "yellow" },
  { title: ["LASER", "SHOOTING"], below: "BLOCK D", picture: "target", color: "green" },
  { title: ["SERVERS", "FOR SALE"], below: "AS IS", picture: "server", color: "red" },
  { title: ["WHAT", "IS ISW?"], below: "2019", picture: "question", color: "blue" },
];

/* ---------- the servers ---------- */

export interface ClubServer {
  host: string;
  answer: string;
}

/* They still do what somebody once asked them to do. */
export const SERVERS: ClubServer[] = [
  { host: "examenwiki", answer: "4112 visitors. all of them the night before the exam." },
  { host: "doorsensor", answer: "the door is open. somebody is in the room. it's been saying that since 2019." },
  { host: "notmariokart", answer: "1 player is waiting for 3 more. since 31 october." },
  { host: "backup", answer: "backup ok. nobody has ever tried to put one back." },
  { host: "backup-final-2", answer: "contains: backup. contains: backup-final. contains: a picture of a cat." },
  { host: "git", answer: "your branch is 2613 commits behind. somebody tried to explain rebase and never came back." },
  { host: "helpdesk", answer: "tickets: 412. now serving: 37." },
  { host: "leaderboard", answer: "you're not on it." },
  { host: "signup", answer: "10 euro a year. 1 new member today. ...is that you?" },
  { host: "for-sale", answer: "72 GB of RAM. cheap. nobody came to pick it up." },
];
