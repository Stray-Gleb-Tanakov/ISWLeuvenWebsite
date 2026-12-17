/* ====================================================
   Who you're fighting, as a picture. Most enemies reuse
   the talk run's portraits; the ones that only exist in
   the regular game get their own small drawings here.
   ==================================================== */

import { PORTRAITS } from "@/game/portraits";
import type { Enemy } from "@/game/types";

export type ArtSize = "big" | "mid" | "small";
export interface EnemyArt { art: string[]; color: string; size: ArtSize }

const FIREWALL_DAEMON = [
  "     (        )       (        (    ) ",
  "      )\\  (   (  )    )\\   )   )\\  (  ",
  "     ((_)) )\\  )\\(   ((_) (   ((_)  ) ",
  "   _/\\____/\\__/\\___/\\____/\\___/\\__/\\_ ",
  "  |______|______|______|______|______|",
  "  |___|______|___/\\____/\\___|______|_|",
  "  |______|______/ ◣    ◢ \\______|____|",
  "  |___|______|_|   ▄▄▄▄   |_|______|_|",
  "  |______|______\\ \\VVVV/ /______|____|",
  "  |___|______|___\\______/___|______|_|",
  "  |______|______|______|______|______|",
  "  |___|___  PORT 443 :: DENIED  ___|_|",
  "  |______|______|______|______|______|",
];

const VIRUS = [
  "               \\     |     /             ",
  "            .   \\  .-+-.  /   .          ",
  "        o    '-. \\/  |  \\/ .-'    o      ",
  "         \\  .---. \\  |  / .---.  /       ",
  "      o---+( ◉ ◉ )--( ◉ )--( ◉ ◉ )+---o  ",
  "         /  '---' /  |  \\ '---'  \\       ",
  "        o    .-' /\\  |  /\\ '-.    o      ",
  "            '   /  '-+-'  \\   '          ",
  "               /     |     \\             ",
  "        .---.        |        .---.      ",
  "    o--( ◉ ◉ )-------O-------( ◉ ◉ )--o  ",
  "        '---'                 '---'      ",
  "        [ 4,218,903 copies :: spreading ]",
];

const SPLICER = [
  "          .-.        .-.        .-.        ",
  "         /   \\      /   \\      /   \\       ",
  "  ====  | A=T |    | G=C |    | T=A |  ====",
  "         \\   /      \\   /      \\   /       ",
  "          \\ /        \\ /        \\ /        ",
  "           X     ✂    X          X         ",
  "          / \\        / \\        / \\        ",
  "         /   \\      /   \\      /   \\       ",
  "        | C=G |    | A=T |    | G=C |      ",
  "         \\   /      \\   /      \\   /       ",
  "          '-'        '-'        '-'        ",
  "      [ CUT ] -> [ PASTE ] -> [ AGAIN ]    ",
];

const GHOST = [
  "             .-''''''''-.       ",
  "          .-'            '-.    ",
  "         /    ▄▄▄    ▄▄▄    \\   ",
  "        |    █████  █████    :  ",
  "        |    ▀███▀  ▀███▀    .  ",
  "        |                    :  ",
  "        |        .--.        .  ",
  "        |       (    )       :  ",
  "        |        '--'        .  ",
  "        |                    :  ",
  "         \\  /\\   /\\   /\\   /\\ . ",
  "          \\/  \\ /  \\ /  \\ /  :  ",
  "          . :  .  :  .  :  .    ",
  "        |here> + |gone> = |both>",
];

const WORM = [
  "                     .---------.               ",
  "                  .-'  ◣     ◢  '-.            ",
  "                 /     ▄▄▄▄▄▄▄     \\           ",
  "                |     /VVVVVVV\\     |          ",
  "                 \\    \\^^^^^^^/    /           ",
  "         .-.      '-._________.-'              ",
  "        ( █ )--------'                         ",
  "         '-'\\                                  ",
  "            .-.      .-.      .-.              ",
  "           ( █ )----( ▓ )----( : )----  .   .  ",
  "            '-'      '-'      '-'    .         ",
  "                       :   .     .      .      ",
  "          everything ends. it just starts here.",
];

const ORACLE = [
  "              \\     |     |     /           ",
  "          \\    \\    |     |    /    /       ",
  "            .-''''''''''''''''''''-.        ",
  "        _.-'      .----------.      '-._    ",
  "     <-'         /  .------.  \\         '-> ",
  "     <-.         \\  | ( ◉ ) |  /         .->",
  "        '-._      '----------'      _.-'    ",
  "            '-......................-'      ",
  "          /    /    |     |    \\    \\       ",
  "              /     |     |     \\           ",
  "     > PREDICTION: you press [A]. 97.3%     ",
];

const PHANTOM = [
  "               .--------.           ",
  "             .'  .----.  '.         ",
  "            /   /      \\   \\        ",
  "           |   |  ◣  ◢  |   |       ",
  "           |    \\  __  /    |       ",
  "            \\    '----'    /        ",
  "        _____'.__________.'_____    ",
  "       /  ___/ :        : \\___  \\   ",
  "      / /      :  .  .  :      \\ \\  ",
  "     ◢◤       :   ....   :       ◥◣ ",
  "              : .      . :          ",
  "               :  .  .  :           ",
  "                ' .  . '            ",
  "           (you never saw it coming)",
];

const fromTalk = (key: string, color: string): EnemyArt => ({
  art: PORTRAITS[key], color,
  size: key === "leech" || key === "process" || key === "sentinel" ? "mid" : "big",
});

export function enemyArt(e: Enemy): EnemyArt {
  const n = e.name.replace(/^ISW-Chan \/\/ /, "").replace(/ swarm$/, ""); // possessed: still the same body (the panel tints it pink); a swarm: lots of the same
  if (e.behavior === "leech" || n.startsWith("Leech")) return fromTalk("leech", "text-green-300");
  if (n.startsWith("NEXUS")) return fromTalk("nexus", "text-red-400");
  if (n.startsWith("HYDRA")) return fromTalk("hydra", "text-green-300");
  if (n === "Courier Bot") return fromTalk("drone", "text-yellow-300"); // a floor event (events.ts): carrying credits
  if (n === "Security Drone") return fromTalk("drone", "text-sky-300");
  if (n === "Biohazard Drone") return fromTalk("drone", "text-lime-300");
  if (n === "Corrupt Process") return fromTalk("process", "text-pink-200");
  // not the Firewall cat: she's a friend of ISW-Chan's, this is just a burning wall with opinions
  if (n === "Firewall Daemon") return { art: FIREWALL_DAEMON, color: "text-orange-300", size: "small" };
  if (n === "ICE Sentinel") return fromTalk("sentinel", "text-cyan-300");
  if (n === "Rogue Agent") return fromTalk("agent", "text-slate-200");
  if (n === "Virus Cluster") return { art: VIRUS, color: "text-lime-400", size: "small" };
  if (n === "Gene Splicer") return { art: SPLICER, color: "text-emerald-300", size: "small" };
  if (n === "Quantum Ghost") return { art: GHOST, color: "text-violet-300", size: "small" };
  if (n === "Entropy Worm") return { art: WORM, color: "text-orange-300", size: "small" };
  if (n.startsWith("ORACLE")) return { art: ORACLE, color: "text-amber-300", size: "small" };
  if (n.startsWith("PHANTOM")) return { art: PHANTOM, color: "text-zinc-300", size: "small" };
  return { art: VIRUS, color: "text-red-300", size: "small" };
}

/* "██████░░░░" style bar */
export function bar(cur: number, max: number, width: number): string {
  const full = max > 0 ? Math.max(0, Math.min(width, Math.round((cur / max) * width))) : 0;
  return "█".repeat(full) + "░".repeat(width - full);
}

export const barColor = (cur: number, max: number) =>
  cur / max > 0.5 ? "text-green-400" : cur / max > 0.25 ? "text-amber-300" : "text-red-400";
