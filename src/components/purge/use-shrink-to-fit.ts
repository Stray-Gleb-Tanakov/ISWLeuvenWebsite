/* Makes a menu a bit smaller on a low screen, so that nobody has to scroll. */

import { useLayoutEffect, useRef } from "react";

/* Any smaller and nobody can read it. Then it scrolls after all. */
const SMALLEST = 0.7;

export function useShrinkToFit<Element extends HTMLElement>() {
  const ref = useRef<Element>(null);

  /* After every change: there can be more in the menu than a moment ago. */
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const shrink = () => {
      element.style.zoom = "1";
      const isTooHigh = element.scrollHeight > window.innerHeight;
      if (!isTooHigh) return;
      const size = window.innerHeight / (element.scrollHeight + 1);
      element.style.zoom = String(Math.max(SMALLEST, size));
    };
    shrink();
    window.addEventListener("resize", shrink);
    return () => window.removeEventListener("resize", shrink);
  });

  return ref;
}
