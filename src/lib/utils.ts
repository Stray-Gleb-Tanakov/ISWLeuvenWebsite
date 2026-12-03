import { clsx, type ClassValue } from "clsx";

// Plain clsx: tailwind-merge (which resolves clashing classes like "p-2 p-4") was most of the home page's
// library code, and nothing here passes clashing classes. Don't pass any: the last one does NOT win.
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}
