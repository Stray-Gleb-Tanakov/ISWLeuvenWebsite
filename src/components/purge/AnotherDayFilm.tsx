/* The film between two days of the late shift: the player races through all the floors, and is back where they
   started. What happens in it is in src/game/purge/anotherDay.ts. */

import { useEffect, useRef, useState } from "react";
import type { AnotherDay } from "@/game/purge/anotherDay";
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  COLUMNS,
  createFont,
  FONT_FAMILY,
  printScreen,
  ROWS,
  Screen,
} from "@/game/purge/screen";

const WIDTH = COLUMNS * CELL_WIDTH;
const HEIGHT = ROWS * CELL_HEIGHT;
/* A slow computer shows fewer pictures, but it doesn't take longer. */
const MOST_SECONDS_PER_FRAME = 0.25;
/* In milliseconds. */
const SHORTEST_FRAME = 9;

/* Whoever is still pressing keys to get through the text shouldn't miss all of this. In milliseconds. */
const CAN_SKIP_AFTER = 1300;
const SKIP_KEYS = ["Space", "Enter", "KeyE", "ArrowRight"];

interface AnotherDayFilmProps {
  film: AnotherDay;
  /* 0 is the first time. */
  round: number;
  onDone: () => void;
}

const AnotherDayFilm = ({ film, round, onDone }: AnotherDayFilmProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [floor, setFloor] = useState("");
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d", { alpha: false });
    if (!context) {
      onDoneRef.current();
      return;
    }
    const image = context.createImageData(WIDTH, HEIGHT);
    const pixels = new Uint32Array(image.data.buffer);
    const font = createFont(FONT_FAMILY);
    const screen = new Screen();
    film.start(round);
    let previousTime = performance.now();
    let request = 0;

    const drawFrame = (time: number) => {
      /* Some screens want a new picture much more often than anything moves. */
      if (time - previousTime < SHORTEST_FRAME) {
        request = requestAnimationFrame(drawFrame);
        return;
      }
      film.advance(Math.min(MOST_SECONDS_PER_FRAME, Math.max(0, time - previousTime) / 1000));
      previousTime = time;
      if (film.isOver) {
        onDoneRef.current();
        return;
      }
      film.draw(screen);
      printScreen(screen, font, pixels);
      context.putImageData(image, 0, 0);
      setFloor(film.floor);
      request = requestAnimationFrame(drawFrame);
    };
    request = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(request);
  }, [film, round]);

  useEffect(() => {
    const startedAt = performance.now();
    const onKeyDown = (event: KeyboardEvent) => {
      if (!SKIP_KEYS.includes(event.code) || event.repeat) return;
      event.preventDefault();
      if (performance.now() - startedAt > CAN_SKIP_AFTER) onDoneRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="absolute inset-0 bg-black" aria-label="Another day">
      <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="block h-full w-full" />
      <p className="absolute right-[2%] top-[3%] text-sm text-muted-foreground">{floor}</p>
      <p className="absolute bottom-[3%] right-[2%] text-xs text-muted-foreground">[space] skip</p>
    </div>
  );
};

export default AnotherDayFilm;
