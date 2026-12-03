import { createRoot } from "react-dom/client";
import App from "./App.tsx";
// Latin only (covers English, Dutch and French accents): the other alphabets would bloat the CSS
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import "./index.css";

// After a deploy, a tab opened before it still asks for the old version's page files, which are gone.
// Reload once to get the new version instead of showing a broken page (at most once a minute, so a
// real outage can't cause a reload loop).
window.addEventListener("vite:preloadError", (event) => {
  try {
    const last = Number(sessionStorage.getItem("isw-reloaded-at")) || 0;
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem("isw-reloaded-at", String(Date.now()));
  } catch {
    // no storage: still reload, the browser's own cache rules stop any loop
  }
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(<App />);

// Mini CTF: "Cookie Monster" — every visitor is a member until they say otherwise (read on /members)
if (!document.cookie.includes("isw_role=")) {
  document.cookie = `isw_role=${btoa("member")}; path=/; max-age=31536000; SameSite=Lax`;
}

// Mini CTF: the "Console Cowboy" flag
console.log(
  "%c ISW %c Poking around in devtools? Good. That's what we like.\n%cISW{C0NS0L3_C0WB0Y}  — submit it on /mainframe_breach",
  "background:#00ff00;color:#000;font-weight:bold;padding:2px 4px",
  "color:#00ff00",
  "color:#888;font-family:monospace",
);
// ISW-Chan in the devtools console (iswChan()) needs her whole chat brain: load it once the page is idle,
// so it never slows down the first paint.
const loadConsoleChat = () => import("./game/consolechat").then((m) => m.installConsoleChat());
if ("requestIdleCallback" in window) requestIdleCallback(loadConsoleChat, { timeout: 3000 });
else setTimeout(loadConsoleChat, 1500);
