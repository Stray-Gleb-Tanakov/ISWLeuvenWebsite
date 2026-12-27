/* Draws 3D models. For every cell of the screen that a part could be in, this works out where the player's look runs
   into it. That's slow for a whole room, but these are small things, and it makes everything really round. */

import { columnAtSide, columnOfSide, rowAtHeight, rowOfSlope, type Camera } from "./camera";
import type { Face, Model, Part, Skin, Vector } from "./model";
import { COLUMNS, packColor, ROWS, unpackColor, type Color, type Screen } from "./screen";

/* Nothing closer than this is drawn. */
const NEAREST = 0.12;
/* Something that lies against a wall is still in front of it. */
const TOLERANCE = 0.004;

/* Where a model stands. */
export interface ModelPlace {
  x: number;
  y: number;
  z: number;
  /* The way its front looks. */
  angle: number;
  scale: number;
}

export interface ModelLight {
  /* Nobody gets any electricity. */
  areLampsOut: boolean;
  /* How much light falls on something in this cell, at this distance. */
  at: (cell: number, distance: number) => number;
  /* The last step: the finished colour, for example with fog in front of it. */
  finish: (color: Color, brightness: number, distance: number, isLamp: boolean) => Color;
}

/* A part in the space of the camera. Every number is a distance along one of the axes of the part. */
interface SeenPart {
  part: Part;
  size: Vector;
  /* The camera, and how fast a look moves along the axes: straight ahead, per column to the right, and per row up. */
  origin: Vector;
  ahead: Vector;
  right: Vector;
  up: Vector;
  /* How much every axis points up, and at the camera. */
  upness: Vector;
}

/* What the last look ran into. There is only one of these, because making a new one for every cell would keep the
   browser busy with throwing them away. */
const hit = {
  distance: 0,
  face: "front" as Face,
  across: 0,
  down: 0,
  /* The way the surface looks, along the axes of the part. */
  normalX: 0,
  normalY: 0,
  normalZ: 0,
};

/* Math.hypot() is many times slower, and this runs for every cell. */
const lengthOf = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z);

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* A ball around the whole model, as big as it needs to be. */
const balls = new WeakMap<Model, { height: number; radius: number }>();

function ballAround(model: Model) {
  if (model.special) return model.special;
  let found = balls.get(model);
  if (found) return found;
  let low = Infinity;
  let high = -Infinity;
  let wide = 0;
  for (const { shape, at, size, axes } of model.parts) {
    const reach = shape === "tube" ? Math.max(size[0], size[1]) : Math.hypot(...size);
    const end = shape === "tube" ? size[2] : 0;
    for (const along of [0, end]) {
      const [x, y, z] = [0, 1, 2].map((axis) => at[axis] + axes[2][axis] * along);
      low = Math.min(low, z - reach);
      high = Math.max(high, z + reach);
      wide = Math.max(wide, Math.hypot(x, y) + reach);
    }
  }
  found = { height: (low + high) / 2, radius: Math.hypot(wide, (high - low) / 2) };
  balls.set(model, found);
  return found;
}

/* Looks at every third cell. Whatever fits between those can stay hidden. */
const LOOKS_EVERY = 3;

/* Is there any cell where the wall is further away than the model? */
function canBeSeen(screen: Screen, camera: Camera, model: Model, place: ModelPlace): boolean {
  if (model.parts.length === 0 && !model.special) return false;
  const { height, radius } = ballAround(model);
  const reach = radius * place.scale;
  const x = place.x - camera.x;
  const y = place.y - camera.y;
  const depth = x * camera.directionX + y * camera.directionY;
  if (depth < -reach) return false;
  const nearest = depth - reach;
  if (nearest < NEAREST * 2) return true;
  const side = x * camera.rightX + y * camera.rightY;
  const z = place.z + height * place.scale;
  /* Things that are further away are closer to the middle of the picture, so both ends count. */
  const ends = [nearest, depth + reach];
  const columns = ends.flatMap((end) => [side - reach, side + reach].map((edge) => columnAtSide(camera, edge, end)));
  const rows = ends.flatMap((end) => [z - reach, z + reach].map((edge) => rowAtHeight(camera, edge, end)));
  const left = Math.max(0, Math.floor(Math.min(...columns)));
  const right = Math.min(COLUMNS - 1, Math.ceil(Math.max(...columns)));
  const top = Math.max(0, Math.floor(Math.min(...rows)));
  const bottom = Math.min(ROWS - 1, Math.ceil(Math.max(...rows)));
  for (let row = top; row <= bottom; row += LOOKS_EVERY) {
    for (let column = left; column <= right; column += LOOKS_EVERY) {
      if (screen.depths[row * COLUMNS + column] > nearest) return true;
    }
  }
  return false;
}

export function drawModel(screen: Screen, camera: Camera, model: Model, place: ModelPlace, light: ModelLight) {
  if (!canBeSeen(screen, camera, model, place)) return;
  if (model.shadow) drawShadow(screen, camera, place, model.shadow * place.scale);
  for (const part of model.parts) drawPart(screen, camera, part, place, light);
  model.special?.draw(screen, camera, place, light);
}

/* From the space of the model to that of the level, without the position. */
function inLevel([x, y, z]: Vector, { angle }: ModelPlace): Vector {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  return [x * sin + y * cos, y * sin - x * cos, z];
}

function drawPart(screen: Screen, camera: Camera, part: Part, place: ModelPlace, light: ModelLight) {
  const { scale } = place;
  const axes = part.axes.map((axis) => inLevel(axis, place));
  const offset = inLevel(part.at, place);
  const at: Vector = [place.x + offset[0] * scale, place.y + offset[1] * scale, place.z + offset[2] * scale];
  const size: Vector = [part.size[0] * scale, part.size[1] * scale, part.size[2] * scale];
  const area = areaOnScreen(camera, part, at, axes, size);
  if (!area) return;

  const fromPart: Vector = [camera.x - at[0], camera.y - at[1], camera.z - at[2]];
  const alongAxes = (vector: Vector): Vector => [dot(vector, axes[0]), dot(vector, axes[1]), dot(vector, axes[2])];
  const seen: SeenPart = {
    part,
    size,
    origin: alongAxes(fromPart),
    ahead: alongAxes([camera.directionX, camera.directionY, 0]),
    right: alongAxes([camera.rightX, camera.rightY, 0]),
    up: alongAxes([0, 0, 1]),
    upness: [axes[0][2], axes[1][2], axes[2][2]],
  };
  for (let column = area.left; column <= area.right; column++) {
    const side = camera.sides[column];
    const x = seen.ahead[0] + seen.right[0] * side;
    const y = seen.ahead[1] + seen.right[1] * side;
    const z = seen.ahead[2] + seen.right[2] * side;
    for (let row = area.top; row <= area.bottom; row++) {
      const slope = camera.slopes[row];
      const cell = row * COLUMNS + column;
      if (screen.depths[cell] < area.nearest) continue;
      const lookX = x + seen.up[0] * slope;
      const lookY = y + seen.up[1] * slope;
      const lookZ = z + seen.up[2] * slope;
      if (!runsInto(seen, lookX, lookY, lookZ)) continue;
      if (hit.distance <= screen.depths[cell] + TOLERANCE) paintHit(screen, cell, seen, lookX, lookY, lookZ, light);
    }
  }
}

/* ---------- where it is on the screen ---------- */

interface Area {
  left: number;
  right: number;
  top: number;
  bottom: number;
  /* The distance of its closest corner. */
  nearest: number;
}

/* Which corners of a box are joined by an edge: those where only one of the three bits is different. */
const EDGES = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((from) => {
  return [1, 2, 4].filter((bit) => (from & bit) === 0).map((bit) => [from, from | bit]);
});
/* Seen from the camera: how far ahead every corner is, how far to the right, and how far up. There is only one of
   these lists, because this happens for every part of every model. */
const corners = { depth: new Float64Array(8), side: new Float64Array(8), up: new Float64Array(8) };
/* How far the part reaches to every side of the picture, one tile ahead. */
const reaches = { nearest: 0, left: 0, right: 0, low: 0, high: 0 };

function includePoint(depth: number, side: number, up: number) {
  const across = side / depth;
  const slope = up / depth;
  if (depth < reaches.nearest) reaches.nearest = depth;
  if (across < reaches.left) reaches.left = across;
  if (across > reaches.right) reaches.right = across;
  if (slope < reaches.low) reaches.low = slope;
  if (slope > reaches.high) reaches.high = slope;
}

/* The corners of a box around the part. Null if it's behind the player or beside the picture. */
function areaOnScreen(camera: Camera, part: Part, at: Vector, axes: Vector[], size: Vector): Area | null {
  const isTube = part.shape === "tube";
  const radius = Math.max(size[0], size[1]);
  const halfX = isTube ? radius : size[0];
  const halfY = isTube ? radius : size[1];
  const halfZ = isTube ? size[2] / 2 : size[2];
  const lift = isTube ? size[2] / 2 : 0;
  const { depth, side, up } = corners;
  let inFront = 0;
  for (let corner = 0; corner < 8; corner++) {
    const a = corner & 1 ? halfX : -halfX;
    const b = corner & 2 ? halfY : -halfY;
    const c = (corner & 4 ? halfZ : -halfZ) + lift;
    const x = at[0] + axes[0][0] * a + axes[1][0] * b + axes[2][0] * c - camera.x;
    const y = at[1] + axes[0][1] * a + axes[1][1] * b + axes[2][1] * c - camera.y;
    depth[corner] = x * camera.directionX + y * camera.directionY;
    side[corner] = x * camera.rightX + y * camera.rightY;
    up[corner] = at[2] + axes[0][2] * a + axes[1][2] * b + axes[2][2] * c - camera.z;
    if (depth[corner] >= NEAREST) inFront++;
  }
  if (inFront === 0) return null;
  Object.assign(reaches, { nearest: Infinity, left: Infinity, right: -Infinity, low: Infinity, high: -Infinity });
  for (let corner = 0; corner < 8; corner++) {
    if (depth[corner] >= NEAREST) includePoint(depth[corner], side[corner], up[corner]);
  }
  /* Somebody stands in the middle of it: only the part in front of them counts. */
  if (inFront < 8) {
    for (const [from, to] of EDGES) {
      if (depth[from] < NEAREST === depth[to] < NEAREST) continue;
      const share = (NEAREST - depth[from]) / (depth[to] - depth[from]);
      const between = (list: Float64Array) => list[from] + (list[to] - list[from]) * share;
      includePoint(NEAREST, between(side), between(up));
    }
  }
  const left = Math.max(0, Math.floor(columnOfSide(camera, reaches.left)));
  const right = Math.min(COLUMNS - 1, Math.ceil(columnOfSide(camera, reaches.right)));
  const top = Math.max(0, Math.floor(rowOfSlope(camera, reaches.high)));
  const bottom = Math.min(ROWS - 1, Math.ceil(rowOfSlope(camera, reaches.low)));
  return left > right || top > bottom ? null : { left, right, top, bottom, nearest: reaches.nearest };
}

/* ---------- running into it ---------- */

/* Returns true if this look runs into the part, and says in hit where. */
function runsInto(seen: SeenPart, lookX: number, lookY: number, lookZ: number): boolean {
  switch (seen.part.shape) {
    case "box":
      return runsIntoBox(seen, lookX, lookY, lookZ);
    case "ball":
      return runsIntoBall(seen, lookX, lookY, lookZ);
    case "tube":
      return runsIntoTube(seen, lookX, lookY, lookZ);
  }
}

/* A look that is almost level with a side would never reach it. */
const notZero = (speed: number) => (Math.abs(speed) < 1e-9 ? 1e-9 : speed);

function runsIntoBox({ origin, size }: SeenPart, lookX: number, lookY: number, lookZ: number): boolean {
  /* When it comes in and when it goes out again, for each of the three directions. */
  const speedX = notZero(lookX);
  const speedY = notZero(lookY);
  const speedZ = notZero(lookZ);
  const inX = ((speedX > 0 ? -size[0] : size[0]) - origin[0]) / speedX;
  const inY = ((speedY > 0 ? -size[1] : size[1]) - origin[1]) / speedY;
  const inZ = ((speedZ > 0 ? -size[2] : size[2]) - origin[2]) / speedZ;
  const near = Math.max(inX, inY, inZ);
  if (near < NEAREST) return false;
  const outX = ((speedX > 0 ? size[0] : -size[0]) - origin[0]) / speedX;
  const outY = ((speedY > 0 ? size[1] : -size[1]) - origin[1]) / speedY;
  const outZ = ((speedZ > 0 ? size[2] : -size[2]) - origin[2]) / speedZ;
  if (near > Math.min(outX, outY, outZ)) return false;

  const x = (origin[0] + lookX * near) / size[0] / 2 + 0.5;
  const y = (origin[1] + lookY * near) / size[1] / 2 + 0.5;
  const z = (origin[2] + lookZ * near) / size[2] / 2 + 0.5;
  hit.distance = near;
  hit.normalX = 0;
  hit.normalY = 0;
  hit.normalZ = 0;
  /* Somebody who walks around it always reads from left to right. */
  if (near === inZ) {
    hit.normalZ = speedZ < 0 ? 1 : -1;
    hit.face = speedZ < 0 ? "top" : "bottom";
    hit.across = x;
    hit.down = y;
  } else if (near === inY) {
    hit.normalY = speedY < 0 ? 1 : -1;
    hit.face = speedY < 0 ? "front" : "back";
    hit.across = speedY < 0 ? x : 1 - x;
    hit.down = 1 - z;
  } else {
    hit.normalX = speedX < 0 ? 1 : -1;
    hit.face = speedX < 0 ? "right" : "left";
    hit.across = speedX < 0 ? 1 - y : y;
    hit.down = 1 - z;
  }
  return true;
}

function runsIntoBall({ origin, size }: SeenPart, lookX: number, lookY: number, lookZ: number): boolean {
  /* Squeezed into a ball with a radius of 1. */
  const fromX = origin[0] / size[0];
  const fromY = origin[1] / size[1];
  const fromZ = origin[2] / size[2];
  const alongX = lookX / size[0];
  const alongY = lookY / size[1];
  const alongZ = lookZ / size[2];
  const a = alongX * alongX + alongY * alongY + alongZ * alongZ;
  const b = fromX * alongX + fromY * alongY + fromZ * alongZ;
  const root = b * b - a * (fromX * fromX + fromY * fromY + fromZ * fromZ - 1);
  if (root < 0) return false;
  const distance = (-b - Math.sqrt(root)) / a;
  if (distance < NEAREST) return false;
  const x = fromX + alongX * distance;
  const y = fromY + alongY * distance;
  const z = fromZ + alongZ * distance;
  const length = lengthOf(x / size[0], y / size[1], z / size[2]);
  hit.distance = distance;
  hit.face = "side";
  hit.across = 0.5 + Math.atan2(x, y) / (Math.PI * 2);
  hit.down = 0.5 - z / 2;
  hit.normalX = x / size[0] / length;
  hit.normalY = y / size[1] / length;
  hit.normalZ = z / size[2] / length;
  return true;
}

/* A cone with a flat top, or a cylinder if both ends are equally wide. */
function runsIntoTube({ origin, size, part }: SeenPart, lookX: number, lookY: number, lookZ: number): boolean {
  const [radius, endRadius, length] = size;
  const growth = (endRadius - radius) / length;
  const width = radius + growth * origin[2];
  const a = lookX * lookX + lookY * lookY - growth * growth * lookZ * lookZ;
  const b = origin[0] * lookX + origin[1] * lookY - growth * lookZ * width;
  const c = origin[0] * origin[0] + origin[1] * origin[1] - width * width;
  const root = b * b - a * c;
  if (root < 0) return false;
  const isOnTube = (distance: number) => {
    const z = origin[2] + lookZ * distance;
    return distance >= NEAREST && z >= 0 && z <= length && radius + growth * z >= 0;
  };
  let distance = Infinity;
  let isInside = false;
  if (Math.abs(a) > 1e-9) {
    const spread = Math.sqrt(root);
    const first = (-b - spread) / a;
    const second = (-b + spread) / a;
    if (isOnTube(first)) distance = first;
    if (second < distance && isOnTube(second)) {
      distance = second;
      isInside = a > 0;
    }
  }

  let end: Face | null = null;
  const toStart = -origin[2] / lookZ;
  if (toStart >= NEAREST && toStart < distance) {
    if (lengthOf(origin[0] + lookX * toStart, origin[1] + lookY * toStart, 0) <= radius) {
      distance = toStart;
      end = "bottom";
    }
  }
  const toEnd = (length - origin[2]) / lookZ;
  if (!part.isOpen && toEnd >= NEAREST && toEnd < distance) {
    if (lengthOf(origin[0] + lookX * toEnd, origin[1] + lookY * toEnd, 0) <= endRadius) {
      distance = toEnd;
      end = "top";
    }
  }
  if (distance === Infinity) return false;

  const x = origin[0] + lookX * distance;
  const y = origin[1] + lookY * distance;
  hit.distance = distance;
  if (end) {
    const widest = Math.max(radius, endRadius) * 2;
    hit.face = end;
    hit.across = x / widest + 0.5;
    hit.down = y / widest + 0.5;
    hit.normalX = 0;
    hit.normalY = 0;
    hit.normalZ = end === "top" ? 1 : -1;
    return true;
  }
  const around = lengthOf(x, y, 0) || 1;
  const tilt = lengthOf(1, growth, 0) * (isInside ? -1 : 1);
  hit.face = "side";
  hit.across = 0.5 + Math.atan2(x, y) / (Math.PI * 2);
  hit.down = 1 - (origin[2] + lookZ * distance) / length;
  hit.normalX = x / around / tilt;
  hit.normalY = y / around / tilt;
  hit.normalZ = -growth / tilt;
  return true;
}

/* ---------- colours ---------- */

/* Light from the player's side, a bit from above, and never completely black. */
const SHADE = { least: 0.36, facing: 0.5, above: 0.2 };

function paintHit(
  screen: Screen,
  cell: number,
  { part, upness }: SeenPart,
  lookX: number,
  lookY: number,
  lookZ: number,
  light: ModelLight,
) {
  const { distance, normalX, normalY, normalZ } = hit;
  const skin: Skin | null = part.paint?.(hit.face, hit.across, hit.down) ?? null;
  const isLamp = skin ? skin.glows === true : part.glow > 0;
  const glows = isLamp && !light.areLampsOut;
  const color = skin?.color ?? part.color;
  let brightness = skin?.brightness ?? (glows ? part.glow : 1);
  if (isLamp && !glows) brightness = 0.25;
  if (!glows) {
    const towards = -(normalX * lookX + normalY * lookY + normalZ * lookZ);
    const facing = Math.max(0, towards / lengthOf(lookX, lookY, lookZ));
    const above = Math.max(0, normalX * upness[0] + normalY * upness[1] + normalZ * upness[2]);
    brightness *= (SHADE.least + SHADE.facing * facing + SHADE.above * above) * light.at(cell, distance);
  }
  const [red, green, blue] = light.finish(color, brightness, distance, glows);
  screen.fill(cell, red, green, blue);
  screen.depths[cell] = distance;
}

/* ---------- the dark spot under it ---------- */

const DARKEST = 0.45;
/* A shadow lies on the floor, and not on the table in front of it. */
const ON_THE_FLOOR = 0.06;

function drawShadow(screen: Screen, camera: Camera, place: ModelPlace, radius: number) {
  const x = place.x - camera.x;
  const y = place.y - camera.y;
  const depth = x * camera.directionX + y * camera.directionY;
  const side = x * camera.rightX + y * camera.rightY;
  const below = place.z - camera.z;
  if (depth < radius + NEAREST || below >= 0) return;
  const left = Math.max(0, Math.floor(columnAtSide(camera, side - radius, depth - radius)));
  const right = Math.min(COLUMNS - 1, Math.ceil(columnAtSide(camera, side + radius, depth - radius)));
  const top = Math.max(0, Math.floor(rowAtHeight(camera, place.z, depth + radius)));
  const bottom = Math.min(ROWS - 1, Math.ceil(rowAtHeight(camera, place.z, depth - radius)));
  for (let row = top; row <= bottom; row++) {
    const distance = below / camera.slopes[row];
    for (let column = left; column <= right; column++) {
      const cell = row * COLUMNS + column;
      if (Math.abs(screen.depths[cell] - distance) > ON_THE_FLOOR * distance) continue;
      const fromMiddle = lengthOf(distance - depth, camera.sides[column] * distance - side, 0) / radius;
      if (fromMiddle >= 1) continue;
      const share = DARKEST + (1 - DARKEST) * fromMiddle * fromMiddle;
      for (const colors of [screen.ink, screen.paper]) {
        const [red, green, blue] = unpackColor(colors[cell]);
        colors[cell] = packColor(red * share, green * share, blue * share);
      }
    }
  }
}
