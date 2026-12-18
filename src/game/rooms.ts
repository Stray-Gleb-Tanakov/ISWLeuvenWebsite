/* ====================================================
   Hand-built rooms, shuffled onto a grid per run (mapgen.ts).
   Every room is 13 wide x 9 tall. Its doorways sit in the
   middle of each side (x 6 on the top and bottom rows, y 4
   on the left and right), so any two rooms line up. Those
   four spots are always floor; mapgen opens the wall beyond
   them only where it wants a door. Rooms may be mirrored
   (the doorways are centred, so they still line up).
   Big rooms take two slots side by side: 27 x 9, doorways
   at x 6 and 20 on the top and bottom.
   "#" inside a room is a rack, a desk, a planter...: wall.
   ==================================================== */

export interface RoomDef { name: string; rows: string[] }

export const ROOM_W = 13;
export const ROOM_H = 9;
export const BIG_W = ROOM_W * 2 + 1;

/* corridor slots, on every floor (named for the floor): their layout is a fresh thin-walled maze each
   time (mazeRoom, below). This many of them go in each floor's pool. */
const CORRIDOR_SHARE = 2;
export const CORRIDOR_NAME = ["Service Duct", "Decon Corridor", "Back Hallway", "Root Tunnel", "Waveguide"];

const POOLS: RoomDef[][] = [
  /* floor 1: the server room */
  [
    { name: "Rack Row A", rows: [
      ".............",
      ".###.###.###.",
      ".###.###.###.",
      ".............",
      ".............",
      ".###.###.###.",
      ".###.###.###.",
      ".............",
      ".............",
    ] },
    { name: "Cold Aisle", rows: [
      ".............",
      ".#####.#####.",
      ".#.........#.",
      ".#.#######.#.",
      ".............",
      ".#.#######.#.",
      ".#.........#.",
      ".#####.#####.",
      ".............",
    ] },
    { name: "Hot Aisle", rows: [
      "....##.##....",
      ".##.##.##.##.",
      ".##.......##.",
      ".##.#####.##.",
      "....#...#....",
      ".##.##.##.##.",
      ".##.......##.",
      ".##.##.##.##.",
      "....##.##....",
    ] },
    { name: "Cable Vault", rows: [
      "#####.......#",
      "#...#.#####.#",
      "#.#.#.#...#.#",
      "#.#...#.#.#.#",
      "..#####.#....",
      "#.#.....####.",
      "#.#.###....#.",
      "#...#.#.##.#.",
      "#####........",
    ] },
    { name: "Patch Bay", rows: [
      ".............",
      ".#.#.#.#.#.#.",
      ".............",
      ".#.#.#.#.#.#.",
      ".............",
      ".#.#.#.#.#.#.",
      ".............",
      ".#.#.#.#.#.#.",
      ".............",
    ] },
    { name: "UPS Room", rows: [
      ".............",
      ".##.##.##.##.",
      ".............",
      "...###.###...",
      "...#.....#...",
      "...#######...",
      ".............",
      ".##.##.##.##.",
      ".............",
    ] },
  ],
  /* floor 2: the labs */
  [
    { name: "Clean Room", rows: [
      ".............",
      ".####...####.",
      ".............",
      ".####...####.",
      ".............",
      ".####...####.",
      ".............",
      ".####...####.",
      ".............",
    ] },
    { name: "Sample Storage", rows: [
      ".............",
      ".#.#.#.#.#.#.",
      ".#.#.#.#.#.#.",
      ".#.#.#.#.#.#.",
      ".............",
      ".#.#.#.#.#.#.",
      ".#.#.#.#.#.#.",
      ".#.#.#.#.#.#.",
      ".............",
    ] },
    { name: "Centrifuge Bay", rows: [
      "####.....####",
      "##.........##",
      "#...##.##...#",
      "#..#.....#..#",
      "....#.#.#....",
      "#..#.....#..#",
      "#...##.##...#",
      "##.........##",
      "####.....####",
    ] },
    { name: "Prototype Lab", rows: [
      ".............",
      ".###.....###.",
      ".#.........#.",
      ".#..#####..#.",
      "....#...#....",
      ".#..##.##..#.",
      ".#.........#.",
      ".###.....###.",
      ".............",
    ] },
    { name: "Cryo Lockers", rows: [
      "#.#.#...#.#.#",
      "#.#.#...#.#.#",
      "#...........#",
      "#.#.#...#.#.#",
      ".............",
      "#.#.#...#.#.#",
      "#...........#",
      "#.#.#...#.#.#",
      "#.#.#...#.#.#",
    ] },
  ],
  /* floor 3: the offices */
  [
    { name: "Reception", rows: [
      ".............",
      ".##.......##.",
      ".#.........#.",
      "....#####....",
      ".............",
      "....#####....",
      ".#.........#.",
      ".##.......##.",
      ".............",
    ] },
    { name: "Open-Plan Hell", rows: [
      ".............",
      ".##.##.##.##.",
      ".#..#..#..#..",
      ".............",
      ".............",
      ".##.##.##.##.",
      ".#..#..#..#..",
      ".............",
      ".............",
    ] },
    { name: "Corner Office", rows: [
      ".............",
      ".#########...",
      ".#.......#...",
      ".#.......#...",
      ".#.......#...",
      ".#.......#...",
      ".####.####...",
      ".............",
      ".............",
    ] },
    { name: "Archive", rows: [
      "######.######",
      "#...........#",
      "#.#########.#",
      "#...........#",
      "..#########..",
      "#...........#",
      "#.#########.#",
      "#...........#",
      "######.######",
    ] },
    { name: "Private Lift Hall", rows: [
      "#####...#####",
      "#####...#####",
      "##.........##",
      "##.#.#.#.#.##",
      ".............",
      "##.#.#.#.#.##",
      "##.........##",
      "#####...#####",
      "#####...#####",
    ] },
  ],
  /* floor 4: biotech */
  [
    { name: "Airlock", rows: [
      "######.######",
      "######.######",
      "####.....####",
      "####.#.#.####",
      "......#......",
      "####.#.#.####",
      "####.....####",
      "######.######",
      "######.######",
    ] },
    { name: "Greenhouse", rows: [
      ".............",
      ".###########.",
      ".............",
      ".#####.#####.",
      ".............",
      ".#####.#####.",
      ".............",
      ".###########.",
      ".............",
    ] },
    { name: "Gene Bank", rows: [
      ".............",
      ".#...#...#...",
      "...#...#...#.",
      ".#...#...#...",
      ".............",
      ".#...#...#...",
      "...#...#...#.",
      ".#...#...#...",
      ".............",
    ] },
    { name: "Incubators", rows: [
      "..#.#...#.#..",
      "..#.#...#.#..",
      ".............",
      "##.##...##.##",
      ".............",
      "##.##...##.##",
      ".............",
      "..#.#...#.#..",
      "..#.#...#.#..",
    ] },
    { name: "Containment", rows: [
      ".............",
      ".###########.",
      ".#.........#.",
      ".#.#######.#.",
      "...#.....#...",
      ".#.###.###.#.",
      ".#.........#.",
      ".#####.#####.",
      ".............",
    ] },
    { name: "Specimen Tanks", rows: [
      ".............",
      ".##..##..##..",
      ".##..##..##..",
      ".............",
      ".............",
      "..##..##..##.",
      "..##..##..##.",
      ".............",
      ".............",
    ] },
  ],
  /* floor 5: quantum */
  [
    { name: "Coolant Plant", rows: [
      ".............",
      "#####.#######",
      ".............",
      "#######.#####",
      ".............",
      "#####.#######",
      ".............",
      "#######.#####",
      ".............",
    ] },
    { name: "Qubit Array", rows: [
      ".............",
      ".#.#.#.#.#.#.",
      ".............",
      "..#.#.#.#.#..",
      ".............",
      "..#.#.#.#.#..",
      ".............",
      ".#.#.#.#.#.#.",
      ".............",
    ] },
    { name: "Entanglement Lab", rows: [
      "#####...#####",
      "#...#...#...#",
      "#.#.#...#.#.#",
      "#.#.......#.#",
      "..#.##.##.#..",
      "#.#.......#.#",
      "#.#.#...#.#.#",
      "#...#...#...#",
      "#####...#####",
    ] },
    { name: "Cryostat", rows: [
      "####.....####",
      "###.......###",
      "##..#####..##",
      "##.#.....#.##",
      "...#.....#...",
      "##.#.....#.##",
      "##..##.##..##",
      "###.......###",
      "####.....####",
    ] },
    { name: "Decoherence Pit", rows: [
      ".............",
      "..#.....#..#.",
      ".##..#..##...",
      "....###......",
      ".#.........#.",
      "......###....",
      "..##..#..##..",
      ".#..#.....#..",
      ".............",
    ] },
  ],
];

/* the big two-slot rooms, one kind per floor */
const BIG: RoomDef[] = [
  { name: "Server Hall", rows: [
    "...........................",
    ".###.###.###...###.###.###.",
    ".###.###.###...###.###.###.",
    "...........................",
    "...........................",
    ".###.###.###...###.###.###.",
    ".###.###.###...###.###.###.",
    "...........................",
    "...........................",
  ] },
  { name: "Test Chamber", rows: [
    "...........................",
    "..#####.............#####..",
    "..#...................#....",
    "..#....###.....###....#....",
    "...........................",
    "..#....###.....###....#....",
    "..#...................#....",
    "..#####.............#####..",
    "...........................",
  ] },
  { name: "Boardroom", rows: [
    "...........................",
    "...........................",
    "...#.#.#.#.#.#.#.#.#.#.#...",
    "....###################....",
    "....###################....",
    "....###################....",
    "...#.#.#.#.#.#.#.#.#.#.#...",
    "...........................",
    "...........................",
  ] },
  { name: "Greenhouse Dome", rows: [
    "...........................",
    ".####.####.....####.####...",
    "...........................",
    ".####.####..#..####.####...",
    "...........###.............",
    ".####.####..#..####.####...",
    "...........................",
    ".####.####.....####.####...",
    "...........................",
  ] },
  { name: "Superposition Hall", rows: [
    "...........................",
    "...#.....#.....#.....#.....",
    "...........................",
    "......#.....#.....#.....#..",
    "...........................",
    "...#.....#.....#.....#.....",
    "...........................",
    "......#.....#.....#.....#..",
    "...........................",
  ] },
];

export function roomPool(floor: number): RoomDef[] {
  const f = Math.min(floor, POOLS.length - 1);
  return [...POOLS[f], ...Array.from({ length: CORRIDOR_SHARE }, () => ({ name: CORRIDOR_NAME[f], rows: [] as string[] }))];
}
export const bigRoom = (floor: number): RoomDef => BIG[Math.min(floor, BIG.length - 1)];

/* mirror a room left-right and/or top-bottom */
export function mirror(rows: string[], h: boolean, v: boolean): string[] {
  const out = h ? rows.map((r) => [...r].reverse().join("")) : [...rows];
  return v ? out.reverse() : out;
}

/* A corridor slot: a little maze with thin (1-tile) walls, new every time. Cells sit on even coordinates
   (7 x 5 of them), walls on the odd ones, so the four doorways (6,0) (6,8) (0,4) (12,4) are cells.
   A random depth-first maze, then a few extra gaps so it has small loops. */
export function mazeRoom(rng: () => number): string[] {
  const g = Array.from({ length: ROOM_H }, (_, y) => Array.from({ length: ROOM_W }, (_, x) => (x % 2 === 0 && y % 2 === 0 ? "." : "#")));
  const seen = new Set(["0,0"]);
  const stack = [[0, 0]];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = [[2, 0], [-2, 0], [0, 2], [0, -2]]
      .map(([dx, dy]) => [x + dx, y + dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < ROOM_W && ny < ROOM_H && !seen.has(`${nx},${ny}`));
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny] = next[Math.floor(rng() * next.length)];
    g[(y + ny) / 2][(x + nx) / 2] = ".";
    seen.add(`${nx},${ny}`);
    stack.push([nx, ny]);
  }
  // a few extra gaps: loops, so it's not one long thread
  for (let i = 0; i < 4; i++) {
    const horizontal = rng() < 0.5;
    const x = horizontal ? 1 + 2 * Math.floor(rng() * 6) : 2 * Math.floor(rng() * 7);
    const y = horizontal ? 2 * Math.floor(rng() * 5) : 1 + 2 * Math.floor(rng() * 4);
    g[y][x] = ".";
  }
  return g.map((r) => r.join(""));
}

/* Rooms that take more than one slot, built per floor: a tall room (two slots stacked) and an L (three
   slots of a 2 x 2 block). An edge walkway all the way round (so every doorway connects), the floor's own
   furniture pattern inside: obstacles always separated by full rows/columns of floor, so it's all reachable.
   Cells outside the shape (the L's missing quarter) are " ": not stamped. */
export const TALL_NAME = ["Server Spine", "Long Lab", "Cubicle Farm", "Nursery Rows", "Qubit Stack"];
export const L_NAME = ["Cooling Loop", "Lab Wing", "Executive Wing", "Glasshouse", "Interference Hall"];
const FURNITURE: ((x: number, y: number) => boolean)[] = [
  (x, y) => x % 4 !== 0 && y % 3 !== 0,  // server racks, 3 x 2 blocks
  (x, y) => y % 2 === 0 && x % 5 !== 0,  // lab benches in rows
  (x, y) => x % 3 !== 0 && y % 3 === 1,  // desks
  (x, y) => y % 3 === 1 && x % 6 !== 0,  // planters
  (x, y) => x % 3 === 1 && y % 3 === 1,  // pillars
];
/* slots: which of a cols x rows block of slots the room covers (row-major) */
export function shapeRoom(floor: number, cols: number, rows: number, covers: boolean[]): string[] {
  const W = cols * (ROOM_W + 1) - 1, H = rows * (ROOM_H + 1) - 1;
  // a cell belongs to every slot whose area (with the wall between slots) contains it
  const slotsOf = (x: number, y: number) => {
    const cs = x % (ROOM_W + 1) === ROOM_W ? [Math.floor(x / (ROOM_W + 1)), Math.floor(x / (ROOM_W + 1)) + 1] : [Math.floor(x / (ROOM_W + 1))];
    const rs = y % (ROOM_H + 1) === ROOM_H ? [Math.floor(y / (ROOM_H + 1)), Math.floor(y / (ROOM_H + 1)) + 1] : [Math.floor(y / (ROOM_H + 1))];
    return rs.flatMap((r) => cs.map((c) => r * cols + c));
  };
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && slotsOf(x, y).every((i) => covers[i]);
  const furniture = FURNITURE[Math.min(floor, FURNITURE.length - 1)];
  const out: string[] = [];
  for (let y = 0; y < H; y++) {
    let row = "";
    for (let x = 0; x < W; x++) {
      if (!inside(x, y)) { row += slotsOf(x, y).some((i) => covers[i]) ? "#" : " "; continue; }
      let edge = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!inside(x + dx, y + dy)) edge = true;
      row += edge ? "." : furniture(x, y) ? "#" : ".";
    }
    out.push(row);
  }
  return out;
}

/* Floor 4 always has the staff kitchen (Ive is in it, in the regular game) */
export const KITCHEN: RoomDef = { name: "Staff Kitchen", rows: [
  ".............",
  ".###.....###.",
  ".#.........#.",
  ".#..##.##..#.",
  ".............",
  ".#..##.##..#.",
  ".#.........#.",
  ".###.....###.",
  ".............",
] };

/* every room, for the tests */
export const ALL_ROOMS = (): RoomDef[] => [...POOLS.flat(), ...BIG, KITCHEN];
