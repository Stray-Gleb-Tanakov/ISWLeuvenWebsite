import { useEffect, useState } from "react";
import PageLayout from "@/components/PageLayout";
import BackButton from "@/components/BackButton";
import NothingWasHere from "@/components/NothingWasHere";
import { lokaalBlocks, LokaalBlock } from "@/data/site-data";

type DoorStatus = { status: "open" | "closed" | "unknown"; since: string | null };

const formatSince = (iso: string) => {
  const date = new Date(iso);
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === new Date().toDateString()) return time;
  return `${date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} ${time}`;
};

// TEMPORARILY OFF (3 Dec 2026): door-api isn't coming up on the cluster. The page shows the static
// "Maybe." from site-data and never calls /api/door. Set back to true once door-api answers again.
const DOOR_STATUS_ENABLED = false;

// Live door sensor status (read from Discord by food-api); null keeps the static "Maybe." from site-data.
const useDoorStatus = () => {
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!DOOR_STATUS_ENABLED) return;
    const controller = new AbortController();
    const load = () =>
      fetch("/api/door", { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
        .then((data: DoorStatus) => {
          if (data.status === "unknown" || !data.since) return setOpen(null);
          const since = formatSince(data.since);
          setOpen(data.status === "open" ? `Yes 🟢 (since ${since})` : `No 🔴 (since ${since})`);
        })
        .catch(() => {});
    load();
    const interval = setInterval(load, 60_000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  return open;
};

const LokaalCard =({ block }: { block: LokaalBlock }) => (
  <article className="bg-card border border-border hover:border-primary transition-colors p-4 sm:p-6">
    <h3 className="text-primary text-glow font-bold text-lg mb-4 flex items-center gap-2">
      <span>{block.emoji}</span>
      {block.title}
    </h3>
    <dl className="space-y-2">
      {block.details.map((detail) => (
        <div key={detail.id} className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
          <dt className="text-primary text-sm font-bold min-w-[120px]">{detail.key}:</dt>
          <dd className="text-muted-foreground text-sm">{detail.value}</dd>
        </div>
      ))}
    </dl>
  </article>
);

const Lokaal = () => {
  const [poked, setPoked] = useState(false);
  const doorOpen = useDoorStatus();
  const blocks = doorOpen
    ? lokaalBlocks.map((block) =>
        block.id === "room"
          ? { ...block, details: block.details.map((d) => (d.id === "r1" ? { ...d, value: doorOpen } : d)) }
          : block,
      )
    : lokaalBlocks;
  return (
  <PageLayout>
    <div className="py-8 sm:py-16 px-4">
      <div className="container-terminal">
        {/* Header */}
        <header className="mb-8">
          <BackButton />
          <h1 className="text-xl sm:text-2xl text-primary text-glow mt-4">
            <span className="text-muted-foreground">user@iswleuven:~$</span> cat ./lokaal
          </h1>
          <div className="h-px bg-border w-full mt-4" />
        </header>
        {/* Lokaal blocks */}
        <div className="space-y-4">
          {blocks.map((block) => (
            <LokaalCard key={block.id} block={block} />
          ))}
        </div>

        {/* The food & drinks menu used to be here. No it didn't. */}
        <button
          type="button"
          onClick={() => setPoked(true)}
          className="mt-8 text-xs text-muted-foreground/40 hover:text-primary transition-colors font-mono"
        >
          $ cat ./food_and_drinks
        </button>
        {poked && <NothingWasHere />}
      </div>
    </div>
  </PageLayout>
  );
};
export default Lokaal;