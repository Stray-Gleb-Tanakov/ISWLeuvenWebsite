/* "Reduce flashing": the system setting, or the switch on the game page. */

const STORAGE_KEY = "mainframe_calm";
const CALM_CLASS = "calm-effects";

function hasSystemSetting(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function hasOwnSetting(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function prefersCalm(): boolean {
  return typeof window !== "undefined" && (hasSystemSetting() || hasOwnSetting());
}

/* The class switches off the animations in the stylesheets. */
export function applyCalm() {
  document.documentElement.classList.toggle(CALM_CLASS, prefersCalm());
}

export function setCalm(isCalm: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, isCalm ? "1" : "0");
  } catch {
    /* It still works until the page is closed. */
  }
  document.documentElement.classList.toggle(CALM_CLASS, isCalm || hasSystemSetting());
}
