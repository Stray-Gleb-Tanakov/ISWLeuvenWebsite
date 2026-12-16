import { ReactNode, useEffect } from "react";
import { useLocation } from "react-router";
import Scanlines from "./Scanlines";
import Footer from "./Footer";
import { useChanBan } from "@/hooks/UseChanBan";

interface PageLayoutProps {
  children: ReactNode;
  showFooter?: boolean;
}

// Permanently hardware-banned by ISW-Chan (game/chanban.ts): every page reminds you
const BlacklistMark = () => {
  const { permanent } = useChanBan();
  if (!permanent) return null;
  return (
    <p className="pb-4 text-center text-xs font-mono text-red-400 isw-glitch" title="ISW-Chan never forgets.">
      ⛔ DEVICE BLACKLISTED BY ISW-CHAN · strike 4/3
    </p>
  );
};

/* Someone pulled ISW-Chan's plug in the game (HerRoom.tsx). The next page of the site they open
   goes pink for a few seconds while she comes back up, then it's back to normal. Once. */
export const SITE_PINK_KEY = "isw_site_pink";
let cameBack = false; // once per page load, even if React mounts this twice
function useSheCameBack() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (cameBack || pathname.startsWith("/mainframe_breach")) return; // out here on the real site, not in the game
    try { if (localStorage.getItem(SITE_PINK_KEY) !== "1") return; localStorage.removeItem(SITE_PINK_KEY); } catch { return; }
    cameBack = true;
    // a layer on top that only shifts the colours to her pink: nothing on the page moves
    const veil = document.createElement("div");
    veil.className = "site-pink-veil";
    document.body.appendChild(veil);
    requestAnimationFrame(() => veil.classList.add("on"));
    console.log("%c[ISW-Chan] ...hi. i'm back. don't worry about it.", "color: #f9a8d4");
    window.setTimeout(() => veil.classList.remove("on"), 2800);
    window.setTimeout(() => veil.remove(), 3800);
  }, [pathname]);
}

const PageLayout = ({ children, showFooter = false }: PageLayoutProps) => {
  useSheCameBack();
  return (
  <div className="min-h-screen bg-background crt-flicker">
    <Scanlines />
    <main>{children}</main>
    {showFooter && <Footer />}
    <BlacklistMark />
  </div>
  );
};

export default PageLayout;
