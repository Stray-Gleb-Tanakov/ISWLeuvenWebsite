import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import PageLayout from "@/components/PageLayout";
import BackButton from "@/components/BackButton";
import GameTerminal from "@/components/GameTerminal";
import Leaderboard from "@/components/Leaderboard";
import { useFoundFlags } from "@/hooks/UseFoundFlags";

/* Only downloaded by people who play it, from the moment their mouse is on the button. */
const loadPurge = () => import("@/components/Purge");
const Purge = lazy(loadPurge);

const Game = () => {
  /* /mainframe_breach?distinct opens LEGALLY DISTINCT.exe directly. ?purge is its old name. */
  const [searchParams] = useSearchParams();
  const [purging, setPurging] = useState(searchParams.has("distinct") || searchParams.has("purge"));
  const { found, submit } = useFoundFlags();
  const [leaderboardKey, setLeaderboardKey] = useState(0);

  /* Hides the page's scroll bar next to the game. The leaderboard below is still reachable by scrolling. */
  useEffect(() => {
    const page = document.documentElement;
    page.classList.add("game-log-scroll");
    return () => page.classList.remove("game-log-scroll");
  }, []);

  const konami = (useLocation().state as { konami?: boolean } | null)?.konami;

  return (
    <PageLayout>
      <div className="min-h-screen flex flex-col items-center px-4 py-2">
        {/* one slim line on top, so the game itself fits on one screen */}
        <div className="w-full max-w-5xl mb-2 flex items-center gap-4 font-mono">
          <BackButton />
          <h1 className="text-sm text-primary text-glow">
            <span className="text-muted-foreground">$</span> ./mainframe_breach
          </h1>
          <span className="hidden md:inline text-muted-foreground text-xs">// A cyberpunk terminal RPG — escape the corrupted mainframe</span>
        </div>
        {konami && (
          <p className="w-full max-w-5xl text-pink-400 text-xs font-mono mb-2">[ISW-Chan] ↑↑↓↓←→←→BA? Cheat codes don't work in MY mainframe. ...Come in anyway.</p>
        )}
        <div className="w-full max-w-5xl">
          {purging ? <Suspense fallback={<p className="font-mono text-primary">loading LEGALLY DISTINCT.exe...</p>}><Purge onExit={() => setPurging(false)} /></Suspense>
          : <GameTerminal onPurge={() => setPurging(true)} onPurgeSoon={loadPurge} found={found} onSubmitFlag={submit} onScoreSubmitted={() => setLeaderboardKey((k) => k + 1)} />}
        </div>
        <div className="w-full max-w-5xl mt-6 mb-8">
          <Leaderboard refreshKey={leaderboardKey} />
        </div>
      </div>
    </PageLayout>
  );
};

export default Game;
