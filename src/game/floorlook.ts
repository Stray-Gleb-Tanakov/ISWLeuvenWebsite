/* ====================================================
   Every floor of the regular game looks like itself:
   its own wall and floor characters and colours, and
   names for the parts of it you're walking through.
   Only characters the self-hosted JetBrains Mono has
   (index.css), so the grid never shifts.
   ==================================================== */

export interface FloorLook {
  wall: string;      // what "#" is drawn as
  wallCls: string;
  floor: string;     // what "." is drawn as
  floorCls: string;
  accent: string;    // room name, stairs, footprints
  bg: string;        // a faint tint behind the map
  zones: [string, string, string, string, string, string]; // top-left, top-right, middle-left, middle-right, bottom-left, bottom-right
}

export const FLOOR_LOOKS: FloorLook[] = [
  { // Server Room
    wall: "█", wallCls: "text-emerald-700", floor: "·", floorCls: "text-emerald-600/70", accent: "text-emerald-400", bg: "bg-emerald-950/20",
    zones: ["Rack Row A", "Cable Vault", "Cold Aisle", "Hot Aisle", "Patch Bay", "UPS Room"],
  },
  { // Research Lab: icy. Walls stay █ so ISW-Chan's worn ▓ wall still stands out (only a little)
    wall: "█", wallCls: "text-cyan-700", floor: "·", floorCls: "text-cyan-500/70", accent: "text-cyan-300", bg: "bg-cyan-950/25",
    zones: ["Clean Room", "Sample Storage", "Centrifuge Bay", "Prototype Lab", "Decon Corridor", "Cryo Lockers"],
  },
  { // Executive Suite: wood panelling and carpet
    wall: "▓", wallCls: "text-amber-700", floor: ":", floorCls: "text-amber-700/70", accent: "text-amber-300", bg: "bg-amber-950/20",
    zones: ["Reception", "Corner Office", "Open-Plan Hell", "Boardroom", "Archive", "Private Lift Hall"],
  },
  { // Biotech Lab: something is growing on the walls
    wall: "▒", wallCls: "text-lime-600", floor: ",", floorCls: "text-lime-600/70", accent: "text-lime-300", bg: "bg-lime-950/25",
    zones: ["Airlock", "Greenhouse", "Gene Bank", "Incubators", "Containment", "Specimen Tanks"],
  },
  { // Quantum Core: the walls can't decide where they are
    wall: "▚", wallCls: "text-violet-600", floor: "·", floorCls: "text-violet-400/70", accent: "text-violet-300", bg: "bg-violet-950/25",
    zones: ["Coolant Plant", "Qubit Array", "Superposition Hall", "Entanglement Lab", "Cryostat", "Decoherence Pit"],
  },
  { // NEXUS Chamber: hers
    wall: "█", wallCls: "text-rose-700", floor: "·", floorCls: "text-pink-500/70", accent: "text-pink-300", bg: "bg-rose-950/25",
    zones: ["Threshold", "Antechamber", "The Long Floor", "Signal Well", "Her Garden", "NEXUS"],
  },
];

export const floorLook = (floor: number): FloorLook => FLOOR_LOOKS[floor] ?? FLOOR_LOOKS[0];

/* Which part of the floor you're in: three bands top to bottom, left or right half */
export function zoneName(floor: number, x: number, y: number, width: number, height: number): string {
  const band = y < height * 0.27 ? 0 : y < height * 0.65 ? 1 : 2;
  const side = x < width / 2 ? 0 : 1;
  return floorLook(floor).zones[band * 2 + side];
}
