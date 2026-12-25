import { useCallback, useEffect, useState } from "react";

interface KeyboardWithLayout {
  getLayoutMap?: () => Promise<Map<string, string>>;
}

/* What is printed on the user's own keys, for example "Z" for KeyW on AZERTY. Only Chrome and Edge
   can tell. Other browsers get the QWERTY label. */
export function useKeyLabels(): (code: string) => string {
  const [layout, setLayout] = useState(new Map<string, string>());

  useEffect(() => {
    const { keyboard } = navigator as { keyboard?: KeyboardWithLayout };
    keyboard
      ?.getLayoutMap?.()
      .then(setLayout)
      .catch(() => {
        /* Keep the QWERTY labels. */
      });
  }, []);

  return useCallback(
    (code: string) => (layout.get(code) ?? code.replace("Key", "")).toUpperCase(),
    [layout],
  );
}
