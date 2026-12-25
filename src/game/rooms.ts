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
   The rules every room follows (rooms.test.ts checks them): a 2-tile walkway all round the edge, every
   gap at least 2 wide (no 1-tile hallways; a 1-tile gap between short pillars is fine: a pillar grid stays
   open because its gaps cross), furniture as clean blocks and straight lines: no single-tile stubs,
   nothing that only touches at a corner.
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
      ".............",
      "..###...###..",
      "..###...###..",
      ".............",
      ".............",
      "..#########..",
      ".............",
      ".............",
    ] },
    { name: "Cold Aisle", rows: [
      ".............",
      ".............",
      "..##.....##..",
      "..##.....##..",
      "..##.....##..",
      "..##.....##..",
      "..##.....##..",
      ".............",
      ".............",
    ] },
    { name: "Hot Aisle", rows: [
      ".............",
      ".............",
      "..#########..",
      ".............",
      ".............",
      "..#########..",
      ".............",
      ".............",
      ".............",
    ] },
    { name: "Cable Vault", rows: [
      ".............",
      ".............",
      "...##...##...",
      "...##...##...",
      ".............",
      ".............",
      "...##...##...",
      ".............",
      ".............",
    ] },
    { name: "Patch Bay", rows: [
      ".............",
      ".............",
      "..##.##.##...",
      "..##.##.##...",
      ".............",
      "..##.##.##...",
      "..##.##.##...",
      ".............",
      ".............",
    ] },
    { name: "UPS Room", rows: [
      ".............",
      ".............",
      "..#########..",
      ".............",
      ".............",
      "..###...###..",
      ".............",
      ".............",
      ".............",
    ] },
  ],
  /* floor 2: the labs */
  [
    { name: "Clean Room", rows: [
      ".............",
      ".............",
      "..###...###..",
      ".............",
      ".............",
      "..###...###..",
      ".............",
      ".............",
      ".............",
    ] },
    { name: "Sample Storage", rows: [
      ".............",
      ".............",
      "..#...#...#..",
      "..#...#...#..",
      "..#...#...#..",
      "..#...#...#..",
      "..#...#...#..",
      ".............",
      ".............",
    ] },
    { name: "Centrifuge Bay", rows: [
      ".............",
      ".............",
      ".....###.....",
      "....#####....",
      "....#####....",
      ".....###.....",
      ".............",
      ".............",
      ".............",
    ] },
    { name: "Prototype Lab", rows: [
      ".............",
      ".............",
      "..#######....",
      "..#..........",
      "..#..........",
      "..#....###...",
      ".............",
      ".............",
      ".............",
    ] },
    { name: "Cryo Lockers", rows: [
      ".............",
      ".............",
      "..#########..",
      "..#.......#..",
      "..#.......#..",
      ".............",
      ".............",
      ".............",
      ".............",
    ] },
  ],
  /* floor 3: the offices */
  [
    { name: "Reception", rows: [
      ".............",
      ".............",
      ".............",
      "...#######...",
      "...#.........",
      ".............",
      ".............",
      ".............",
      ".............",
    ] },
    { name: "Open-Plan Hell", rows: [
      ".............",
      ".............",
      "...##..##....",
      "...##..##....",
      ".............",
      ".............",
      "...##..##....",
      ".............",
      ".............",
    ] },
    { name: "Corner Office", rows: [
      ".............",
      ".............",
      "..#######....",
      "..#.....#....",
      "..#.....#....",
      "..##...##....",
      ".............",
      ".............",
      ".............",
    ] },
    { name: "Archive", rows: [
      ".............",
      ".............",
      "...##...##...",
      "...##...##...",
      "...##...##...",
      "...##...##...",
      "...##...##...",
      ".............",
      ".............",
    ] },
    { name: "Private Lift Hall", rows: [
      ".............",
      ".............",
      "..##.....##..",
      "..##.....##..",
      ".............",
      ".............",
      "..##.....##..",
      ".............",
      ".............",
    ] },
  ],
  /* floor 4: the biotech */
  [
    { name: "Airlock", rows: [
      ".............",
      ".............",
      "....#...#....",
      "....#...#....",
      "....#...#....",
      "....#...#....",
      "....#...#....",
      ".............",
      ".............",
    ] },
    { name: "Greenhouse", rows: [
      ".............",
      ".............",
      "..#########..",
      ".............",
      ".............",
      "..#########..",
      ".............",
      ".............",
      ".............",
    ] },
    { name: "Gene Bank", rows: [
      ".............",
      ".............",
      "..##.....##..",
      "..##.....##..",
      ".............",
      ".............",
      ".....###.....",
      ".............",
      ".............",
    ] },
    { name: "Incubators", rows: [
      ".............",
      ".............",
      "..##..##..#..",
      "..##..##..#..",
      ".............",
      ".............",
      ".............",
      ".............",
      ".............",
    ] },
    { name: "Containment", rows: [
      ".............",
      ".............",
      "...#######...",
      "...#.....#...",
      "...#.....#...",
      "...##...##...",
      ".............",
      ".............",
      ".............",
    ] },
    { name: "Specimen Tanks", rows: [
      ".............",
      ".............",
      "...##...##...",
      "...##...##...",
      ".............",
      ".............",
      "...##...##...",
      ".............",
      ".............",
    ] },
  ],
  /* floor 5: the quantum */
  [
    { name: "Coolant Plant", rows: [
      ".............",
      ".............",
      "..#########..",
      ".............",
      ".............",
      ".............",
      "..#########..",
      ".............",
      ".............",
    ] },
    { name: "Qubit Array", rows: [
      ".............",
      ".............",
      "..##.##.##...",
      "..##.##.##...",
      ".............",
      "..##.##.##...",
      "..##.##.##...",
      ".............",
      ".............",
    ] },
    { name: "Entanglement Lab", rows: [
      ".............",
      ".............",
      "..####.......",
      "..#..........",
      "..#.......#..",
      "..........#..",
      ".......####..",
      ".............",
      ".............",
    ] },
    { name: "Cryostat", rows: [
      ".............",
      ".............",
      "...#######...",
      "...#.........",
      "...#.........",
      "...#######...",
      ".............",
      ".............",
      ".............",
    ] },
    { name: "Decoherence Pit", rows: [
      ".............",
      ".............",
      "..###........",
      "..###...##...",
      "........##...",
      ".............",
      "....##.......",
      ".............",
      ".............",
    ] },
  ],
];

/* the big two-slot rooms, one kind per floor */
const BIG: RoomDef[] = [
  { name: "Server Hall", rows: [
    "...........................",
    "...........................",
    "..###..###..###..###..###..",
    "..###..###..###..###..###..",
    "...........................",
    "...........................",
    "..###..###..###..###..###..",
    "...........................",
    "...........................",
  ] },
  { name: "Test Chamber", rows: [
    "...........................",
    "...........................",
    "..#####.............#####..",
    "..#.....................#..",
    "..#.........###.........#..",
    "..#.....................#..",
    "..#####.............#####..",
    "...........................",
    "...........................",
  ] },
  { name: "Boardroom", rows: [
    "...........................",
    "...........................",
    "...........................",
    "....###################....",
    "....###################....",
    "...........................",
    "...........................",
    "...........................",
    "...........................",
  ] },
  { name: "Greenhouse Dome", rows: [
    "...........................",
    "...........................",
    "..#####..#####..#####......",
    "...........................",
    "...........................",
    "..#####..#####..#####......",
    "...........................",
    "...........................",
    "...........................",
  ] },
  { name: "Superposition Hall", rows: [
    "...........................",
    "...........................",
    "..##.##.##.##.##.##.##.##..",
    "..##.##.##.##.##.##.##.##..",
    "...........................",
    "..##.##.##.##.##.##.##.##..",
    "..##.##.##.##.##.##.##.##..",
    "...........................",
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

/* A corridor slot: a little maze with 2-wide passages and thin (1-tile) walls, new every time. The room is
   split into 4 x 3 cells (columns 0-1, 3-4, 6-7, 9-12; rows 0-1, 3-5, 7-8) with walls between them; a random
   depth-first maze knocks out walls between cells, then a couple more go so it has loops. The four
   doorways (6,0) (6,8) (0,4) (12,4) are inside cells, so they're always floor. */
const MAZE_COLS: [number, number][] = [[0, 1], [3, 4], [6, 7], [9, 12]];
const MAZE_ROWS: [number, number][] = [[0, 1], [3, 5], [7, 8]];
export function mazeRoom(rng: () => number): string[] {
  const g = Array.from({ length: ROOM_H }, () => Array(ROOM_W).fill("#"));
  const fill = (x0: number, x1: number, y0: number, y1: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = "."; };
  MAZE_ROWS.forEach(([y0, y1]) => MAZE_COLS.forEach(([x0, x1]) => fill(x0, x1, y0, y1)));
  // knock out the wall between two neighbouring cells (the whole shared stretch: 2 wide or more)
  const open = (c: number, r: number, c2: number, r2: number) => {
    if (r === r2) { const x = MAZE_COLS[Math.min(c, c2)][1] + 1; const [y0, y1] = MAZE_ROWS[r]; fill(x, x, y0, y1); }
    else { const y = MAZE_ROWS[Math.min(r, r2)][1] + 1; const [x0, x1] = MAZE_COLS[c]; fill(x0, x1, y, y); }
  };
  const C = MAZE_COLS.length, R = MAZE_ROWS.length;
  const seen = new Set(["0,0"]);
  const stack = [[0, 0]];
  while (stack.length) {
    const [c, r] = stack[stack.length - 1];
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dc, dr]) => [c + dc, r + dr]).filter(([nc, nr]) => nc >= 0 && nr >= 0 && nc < C && nr < R && !seen.has(`${nc},${nr}`));
    if (!next.length) { stack.pop(); continue; }
    const [nc, nr] = next[Math.floor(rng() * next.length)];
    open(c, r, nc, nr);
    seen.add(`${nc},${nr}`);
    stack.push([nc, nr]);
  }
  for (let i = 0; i < 2; i++) { // a couple of loops
    const c = Math.floor(rng() * C), r = Math.floor(rng() * R);
    if (rng() < 0.5 && c + 1 < C) open(c, r, c + 1, r); else if (r + 1 < R) open(c, r, c, r + 1);
  }
  // pillars left standing alone where walls met (and the edge of the room stays: it meets the walls between rooms)
  return tidyRows(g.map((r) => r.join("")));
}

/* Rooms that take more than one slot, built per floor: a tall room (two slots stacked) and an L (three
   slots of a 2 x 2 block). An edge walkway all the way round (so every doorway connects), the floor's own
   furniture pattern inside: obstacles always separated by full rows/columns of floor, so it's all reachable.
   Cells outside the shape (the L's missing quarter) are " ": not stamped. */
export const TALL_NAME = ["Server Spine", "Long Lab", "Cubicle Farm", "Nursery Rows", "Qubit Stack"];
export const L_NAME = ["Cooling Loop", "Lab Wing", "Executive Wing", "Glasshouse", "Interference Hall"];
// clean blocks and lines with 2-wide gaps between them (x, y count from the room's corner)
const FURNITURE: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x - 2) % 3 < 2 && (y - 2) % 3 < 2,   // server racks: a grid of 2 x 2 blocks (the gaps cross, so it stays open)
  (x, y) => (y - 2) % 3 === 0 && (x - 2) % 6 < 4, // lab benches: lines of 4
  (x, y) => (x - 2) % 4 < 2 && (y - 2) % 3 === 0, // desks, 2 x 1
  (x, y) => (y - 2) % 3 === 0 && (x - 2) % 7 < 5, // planters: lines of 5
  (x, y) => (x - 2) % 3 < 2 && (y - 2) % 3 < 2,   // pillars: the same grid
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
      // a 2-tile walkway all round the edge
      let edge = false;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (!inside(x + dx, y + dy)) edge = true;
      row += edge ? "." : furniture(x, y) ? "#" : ".";
    }
    out.push(row);
  }
  return tidyRows(out);
}

/* No single-tile stubs and nothing touching only at a corner: those go (it only ever removes wall, so it
   can't cut anything off). keep(x, y): walls never to touch (the walls between rooms). */
export function tidy(g: string[][], keep: (x: number, y: number) => boolean = () => false) {
  const H = g.length, W = g[0]?.length ?? 0;
  const wall = (x: number, y: number) => g[y]?.[x] === "#";
  const can = (x: number, y: number) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && !keep(x, y);
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!wall(x, y) || !can(x, y)) continue;
      // a stub: no wall next to it, up/down/left/right
      if (!wall(x + 1, y) && !wall(x - 1, y) && !wall(x, y + 1) && !wall(x, y - 1)) { g[y][x] = "."; changed = true; }
    }
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      // touching only at a corner: #. / .#  or  .# / #.
      const a = wall(x, y), b = wall(x + 1, y), c = wall(x, y + 1), d = wall(x + 1, y + 1);
      if (a && d && !b && !c) { if (can(x + 1, y + 1)) g[y + 1][x + 1] = "."; else if (can(x, y)) g[y][x] = "."; else continue; changed = true; }
      else if (b && c && !a && !d) { if (can(x, y + 1)) g[y + 1][x] = "."; else if (can(x + 1, y)) g[y][x + 1] = "."; else continue; changed = true; }
    }
    if (!changed) break;
  }
}
const tidyRows = (rows: string[]) => { const g = rows.map((r) => [...r]); tidy(g, (x, y) => g[y][x] === " " || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx] === " ")); return g.map((r) => r.join("")); };

/* Floor 4 always has the staff kitchen (Ive is in it, in the regular game) */
export const KITCHEN: RoomDef = { name: "Staff Kitchen", rows: [
  ".............",
  ".............",
  "..#########..",
  ".............",
  ".............",
  "....##..##...",
  ".............",
  ".............",
  ".............",
] };

/* every room, for the tests */
export const ALL_ROOMS = (): RoomDef[] => [...POOLS.flat(), ...BIG, KITCHEN];
