/* What happened in a run, place by place, as a short text. It shows where the game is too hard, too long or too
   empty. It stays in the browser, unless the player copies it and gives it to somebody. */

import { formatTime } from "./formatTime";
import type { Flat, Game, GameEvent, SpecialFloor } from "./types";

export interface DiaryPage {
  place: string;
  /* Game time. */
  arrivedAt: number;
  /* Seconds after arriving. */
  fusesAt: number[];
  hurtBy: Record<string, number>;
  counts: Partial<Record<Counted, number>>;
  /* The doors the player knocked on, in this order. */
  doors: string[];
}

const COUNTED = {
  robotKilled: "broke",
  batteryPulled: "batteries pulled",
  clockedOut: "clocked out",
  lockerShuts: "hid in a locker",
  draggedOut: "dragged out of it",
} satisfies Partial<Record<GameEvent["type"], string>>;
type Counted = keyof typeof COUNTED;

const PLACES: Record<SpecialFloor, string> = {
  lift: "stuck lift",
  shaft: "bridge and fall",
  snow: "snow",
  panelki: "courtyard",
  quiet: "quiet floor",
  duel: "OFF",
  archive: "archive",
  meeting: "meeting room",
  herRoom: "below",
  bus: "line 2",
  morning: "morning",
};

function placeOf({ floor, special, wayUp, day }: Game): string {
  const name = special ? PLACES[special] : `floor ${floor + 1}`;
  const again = day > 1 ? `, day ${day}` : "";
  return `${name}${wayUp && !special ? ", going up" : ""}${again}`;
}

/* ---------- writing ---------- */

/* A fall is always the end, so how much it hurt says nothing. */
const SURVIVABLE = 1000;

/* Called every step, before the events are thrown away. */
export function keepDiary(game: Game) {
  const page = currentPage(game);
  for (const event of game.events) note(game, page, event);
}

function note(game: Game, page: DiaryPage, event: GameEvent) {
  switch (event.type) {
    case "playerHurt": {
      if (event.damage > SURVIVABLE) return;
      /* "the Day Shift. you were breathing" */
      const [killer] = event.by.split(". ");
      page.hurtBy[killer] = (page.hurtBy[killer] ?? 0) + event.damage;
      return;
    }
    case "pickup":
      if (event.kind === "fuse") page.fusesAt.push(game.time - page.arrivedAt);
      return;
    case "knocks":
      if (game.panelki?.talk) page.doors.push(nameOfDoor(game.panelki.talk.flat));
      return;
    case "flatOpens":
      noteOpenDoor(page, game.panelki?.talk?.flat, event.isDark);
      return;
    case "robotKilled":
    case "batteryPulled":
    case "clockedOut":
    case "lockerShuts":
    case "draggedOut":
      page.counts[event.type] = (page.counts[event.type] ?? 0) + 1;
  }
}

function currentPage(game: Game): DiaryPage {
  const place = placeOf(game);
  const last = game.diary[game.diary.length - 1];
  if (last?.place === place) return last;
  const page = { place, arrivedAt: game.time, fusesAt: [], hurtBy: {}, counts: {}, doors: [] };
  game.diary.push(page);
  return page;
}

/* Mostly right after a knock, but not always. */
function noteOpenDoor({ doors }: DiaryPage, flat: Flat | undefined, isDark: boolean) {
  const name = flat ? nameOfDoor(flat) : "somebody";
  if (doors[doors.length - 1] === name) doors.pop();
  doors.push(`${name} (${isDark ? "robots" : "opened"})`);
}

const nameOfDoor = ({ kind, isLit, neighbour }: Flat) => neighbour ?? (isLit ? kind : "dark");

/* ---------- reading ---------- */

export function describeRun(game: Game): string {
  const mode = game.dayOff ? ", easy mode" : "";
  const pages = game.diary.map((page, index) => {
    const leftAt = game.diary[index + 1]?.arrivedAt ?? game.time;
    return describePage(page, leftAt - page.arrivedAt);
  });
  return [`run diary, seed ${game.seed}${mode}`, ...pages, describeEnd(game)].join("\n");
}

function describePage({ place, fusesAt, hurtBy, counts, doors }: DiaryPage, seconds: number): string {
  const facts: string[] = [];
  if (fusesAt.length > 0) facts.push(`fuses at ${fusesAt.map(formatTime).join(", ")}`);
  const hits = Object.entries(hurtBy).sort(([, first], [, second]) => second - first);
  if (hits.length > 0) facts.push(`hurt by ${hits.map(([by, damage]) => `${by} ${Math.round(damage)}`).join(", ")}`);
  for (const [type, name] of Object.entries(COUNTED)) {
    const count = counts[type as Counted];
    if (count) facts.push(`${name} ${count}`);
  }
  if (doors.length > 0) facts.push(`doors: ${doors.join(", ")}`);
  return [`${place} ${formatTime(seconds)}`, ...facts].join(" · ");
}

function describeEnd(game: Game): string {
  const { status, killer, ending, player, time } = game;
  const at = `after ${formatTime(time)}`;
  if (status === "won") return `ended: ${ending}, ${at}`;
  const spot = `${placeOf(game)} at ${Math.floor(player.x)},${Math.floor(player.y)}`;
  if (status === "dead") return `ended: ${killer}, ${spot}, ${at}`;
  return `stopped playing: ${spot} with ${Math.ceil(player.health)} health, ${at}`;
}
