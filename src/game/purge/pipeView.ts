/* Draws the heating pipe and its stands over the snow. The rest of the snow is flat triangles and flat
   pictures, but a pipe has to look round from every side, also from on top of it. So for every cell of the
   screen this works out where the player's look runs into the tube. */

import { columnAtSide, columnDirection, project, rowAtHeight } from "./camera";
import { floorAt, tileIndex, type Level, type Pipe, type Post } from "./level";
import { isPipeWarm } from "./pipes";
import { COLUMNS, ROWS, type Color } from "./screen";
import { paletteOf } from "./snowPalette";
import { sightDistance } from "./snowSight";
import { fogAt, mixWithFog, type SnowView } from "./snowView";
import { roomLightAt } from "./torch";
import { hashTile, SNOW } from "./walls";

const NEAREST = 0.06;
const WRAPPING: Color = [172, 176, 182];
const WOOL: Color = [198, 164, 92];
const CLAMP: Color = [84, 88, 96];
const CONCRETE: Color = [128, 126, 122];

export function drawPipes(view: SnowView) {
  const { level } = view.game;
  if (level.pipes.length === 0) return;
  const isWarm = isPipeWarm(view.game);
  for (const post of level.posts) drawPost(view, post);
  for (const pipe of level.pipes) drawPipe(view, pipe, isWarm && !isFrozen(level, pipe));
}

/* Only on the first floor. */
function isFrozen(level: Level, { from, to }: Pipe): boolean {
  const middle = tileIndex(level, (from.x + to.x) / 2, from.y);
  return (level.old?.frost[middle] ?? 0) > 0.3;
}

/* The columns between two depths and sides, or all of them when a part is behind the player. */
function columnsBetween(view: SnowView, pipe: Pipe): [first: number, last: number] | null {
  const { camera, game } = view;
  const ends = [project(camera, pipe.from), project(camera, pipe.to)];
  const { radius } = pipe;
  if (ends.every(({ depth }) => depth < -radius)) return null;
  if (ends.every(({ depth }) => depth > sightDistance(game))) return null;
  if (ends.some(({ depth }) => depth < 0.6)) return [0, COLUMNS - 1];
  const left = Math.min(...ends.map(({ side, depth }) => columnAtSide(camera, side - radius * 1.5, depth)));
  const right = Math.max(...ends.map(({ side, depth }) => columnAtSide(camera, side + radius * 1.5, depth)));
  return [Math.max(0, Math.floor(left)), Math.min(COLUMNS - 1, Math.ceil(right))];
}

function drawPipe(view: SnowView, pipe: Pipe, isWarm: boolean) {
  const { camera, screen, glass } = view;
  const { from, to, radius } = pipe;
  const columns = columnsBetween(view, pipe);
  if (!columns) return;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const alongX = (to.x - from.x) / length;
  const alongY = (to.y - from.y) / length;
  const rise = (to.z - from.z) / length;
  const offsetX = camera.x - from.x;
  const offsetY = camera.y - from.y;
  /* Where the player is, compared to the pipe: how far along it, and how far beside it. */
  const alongAtStart = offsetX * alongX + offsetY * alongY;
  const besideAtStart = offsetY * alongX - offsetX * alongY;
  const light = roomLightAt(view.game, { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });

  for (let column = columns[0]; column <= columns[1]; column++) {
    const nearest = Math.max(NEAREST, glass?.[column] ?? 0);
    if (nearest === Infinity) continue;
    const direction = columnDirection(camera, column);
    const along = direction.x * alongX + direction.y * alongY;
    const beside = direction.y * alongX - direction.x * alongY;
    const reach = rangeOver(besideAtStart, beside, -radius, radius);
    const ends = rangeOver(alongAtStart, along, -radius, length + radius);
    const near = Math.max(nearest, reach[0], ends[0]);
    const far = Math.min(reach[1], ends[1]);
    if (near >= far || near === Infinity) continue;

    const middleAt = (distance: number) => from.z + (alongAtStart + along * distance) * rise;
    const farthest = Math.min(far, sightDistance(view.game));
    const rows = [near, farthest].flatMap((distance) => [
      rowAtHeight(camera, middleAt(distance) + radius, distance),
      rowAtHeight(camera, middleAt(distance) - radius, distance),
    ]);
    const firstRow = Math.max(0, Math.floor(Math.min(...rows)));
    const lastRow = Math.min(ROWS - 1, Math.ceil(Math.max(...rows)));
    const above = camera.z - from.z - alongAtStart * rise;
    for (let row = firstRow; row <= lastRow; row++) {
      const upwards = camera.slopes[row] - along * rise;
      /* beside² + above² = radius², with both of them growing along the look. */
      const a = beside * beside + upwards * upwards;
      const b = besideAtStart * beside + above * upwards;
      const c = besideAtStart * besideAtStart + above * above - radius * radius;
      const root = b * b - a * c;
      if (root < 0) continue;
      const distance = (-b - Math.sqrt(root)) / a;
      const cell = row * COLUMNS + column;
      if (distance < near || distance > far || distance > screen.depths[cell]) continue;
      const up = (above + upwards * distance) / radius;
      const place = alongAtStart + along * distance + from.x * 3 + from.y * 5;
      paintCell(view, cell, distance, light, colorOfPipe(place, up, isWarm), brightnessOf(up));
    }
  }
}

/* Between which distances a value that starts here and grows this fast is between two limits. */
function rangeOver(start: number, growth: number, from: number, to: number): [near: number, far: number] {
  if (Math.abs(growth) < 1e-6) {
    const isInside = start >= from && start <= to;
    return isInside ? [0, Infinity] : [Infinity, 0];
  }
  const first = (from - start) / growth;
  const second = (to - start) / growth;
  return first < second ? [first, second] : [second, first];
}

/* Light from above. up is 1 on top of the pipe and -1 under it. */
const brightnessOf = (up: number) => 0.4 + Math.max(0, up) * 0.62 + (1 - Math.abs(up)) * 0.14;

/* Silver wrapping with clamps around it. Here and there it's torn, and the wool comes out. On a cold pipe the
   snow stays lying. */
function colorOfPipe(place: number, up: number, isWarm: boolean): Color {
  const bump = (hashTile(Math.floor(place * 5), 3) % 10) / 50;
  if (!isWarm && up > 0.5 + bump) return SNOW;
  const inPiece = ((place % 1.5) + 1.5) % 1.5;
  if (inPiece < 0.07) return CLAMP;
  const hash = hashTile(Math.floor(place / 1.5), 17);
  const isTorn = hash % 6 === 0 && inPiece > 0.5 && inPiece < 0.95 && up < 0.35 + bump;
  return isTorn ? WOOL : WRAPPING;
}

function paintCell(
  view: SnowView,
  cell: number,
  distance: number,
  roomLight: number,
  color: Color,
  brightness: number,
) {
  const { game, screen, light } = view;
  const { fog: air } = paletteOf(game);
  const lit = brightness * light.at(cell, distance, roomLight);
  const [red, green, blue] = mixWithFog(color, lit, fogAt(distance, game), air);
  screen.fill(cell, red, green, blue);
  screen.depths[cell] = distance;
}

/* A thin round stand of concrete. */
function drawPost(view: SnowView, post: Post) {
  const { camera, game, screen, glass } = view;
  const { depth, side } = project(camera, post);
  if (depth < 0.15 || depth > sightDistance(game)) return;
  const bottom = floorAt(game.level, post.x, post.y);
  const first = Math.max(0, Math.ceil(columnAtSide(camera, side - post.radius, depth) - 0.5));
  const last = Math.min(COLUMNS - 1, Math.ceil(columnAtSide(camera, side + post.radius, depth) - 0.5) - 1);
  const top = Math.max(0, Math.ceil(rowAtHeight(camera, post.top, depth) - 0.5));
  const end = Math.min(ROWS, Math.ceil(rowAtHeight(camera, bottom, depth) - 0.5));
  const light = roomLightAt(game, post);
  for (let column = first; column <= last; column++) {
    if (depth < (glass?.[column] ?? 0)) continue;
    const across = (column - first + 0.5) / (last - first + 1);
    for (let row = top; row < end; row++) {
      const cell = row * COLUMNS + column;
      if (depth > screen.depths[cell]) continue;
      paintCell(view, cell, depth, light, CONCRETE, 0.5 + Math.sin(across * Math.PI) * 0.35);
    }
  }
}
