import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from "react";

/* The height of the 3D view, in rows of 12 pixels. */
export const MIN_ROWS = 14;
export const MAX_ROWS = 34;
const ROW_HEIGHT = 12;
/* The log always keeps this much height: about five lines, or three in a fight. */
export const MIN_LOG_HEIGHT = 112;
export const MIN_FIGHT_LOG_HEIGHT = 68;
/* The view only grows when this many rows fit, so that it doesn't keep changing size. */
const ROWS_BEFORE_GROWING = 3;
/* From this width on the game fills exactly one screen. Same as Tailwind's "md". */
const ONE_SCREEN_QUERY = "(min-width: 768px)";
/* A first guess of the height of everything around the view. */
const ESTIMATED_REST = 530;

const clampRows = (rows: number) => Math.max(MIN_ROWS, Math.min(MAX_ROWS, rows));

export function estimateRows(windowHeight: number): number {
  return clampRows(Math.floor((windowHeight - ESTIMATED_REST) / ROW_HEIGHT));
}

/* overflow: how many pixels don't fit. spare: how many pixels the log could give away. */
export function fitRows(rows: number, overflow: number, spare: number): number {
  if (overflow > 0) return clampRows(rows - Math.ceil((overflow - spare) / ROW_HEIGHT));
  const extraRows = Math.floor(spare / ROW_HEIGHT);
  return extraRows >= ROWS_BEFORE_GROWING ? clampRows(rows + extraRows) : rows;
}

/* Sizes the view so that the content fits on one screen without scrolling. content is the box around
   everything, log is the part of it that takes the height that is left. */
export function useViewRows(
  content: RefObject<HTMLElement>,
  log: RefObject<HTMLElement>,
  isOneScreen: boolean,
  minLogHeight: number,
): number {
  const [rows, setRows] = useState(() => estimateRows(window.innerHeight));

  const fit = useCallback(() => {
    if (!isOneScreen || !window.matchMedia(ONE_SCREEN_QUERY).matches) return;
    if (!content.current || !log.current) return;
    const overflow = content.current.scrollHeight - content.current.clientHeight;
    const spare = Math.max(0, log.current.offsetHeight - minLogHeight);
    setRows((current) => fitRows(current, overflow, spare));
  }, [content, log, isOneScreen, minLogHeight]);

  /* After every render, because anything on the screen can change height. This runs before the
     browser paints, so the wrong size is never visible. */
  useLayoutEffect(fit);

  useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [fit]);

  return rows;
}
