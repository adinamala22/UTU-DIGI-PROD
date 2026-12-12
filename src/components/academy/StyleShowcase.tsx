"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Play } from "lucide-react";
import { Instagram, Youtube } from "./BrandIcons";
import type { Showcase } from "@/lib/academy/showcase";

type Style = Showcase["styles"][number];
type Example = Style["examples"][number];

/** Instagram's own embed (live view of the real reel). Loads only when it scrolls near. */
function InstaCard({ ex }: { ex: Example }) {
  return (
    <figure className="group overflow-hidden rounded-2xl border border-white/10 bg-black/40 shadow-xl shadow-black/40 transition hover:-translate-y-1 hover:border-white/25">
      <div className="relative h-[560px] overflow-hidden bg-white">
        <iframe
          src={`https://www.instagram.com/reel/${ex.id}/embed/`}
          title={ex.title}
          loading="lazy"
          scrolling="no"
          allow="encrypted-media"
          className="absolute -top-[1px] left-0 h-[700px] w-full border-0"
        />
      </div>
      <figcaption className="flex items-center justify-between gap-3 p-3">
        <span className="line-clamp-1 text-sm text-white/90">{ex.title}</span>
        {ex.stat && <span className="shrink-0 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-bold text-accent">{ex.stat}</span>}
      </figcaption>
    </figure>
  );
}

/** Lightweight YouTube card: thumbnail first, the player only loads on click. */
function YouTubeCard({ ex }: { ex: Example }) {
  const [play, setPlay] = useState(false);
  return (
    <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/40 shadow-xl shadow-black/40 transition hover:-translate-y-1 hover:border-white/25">
      <div className="relative aspect-video">
        {play ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${ex.id}?autoplay=1&rel=0`}
            title={ex.title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <button type="button" onClick={() => setPlay(true)} className="group absolute inset-0" aria-label={`Play ${ex.title}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${ex.id}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent" />
            <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-red-600 shadow-lg shadow-red-900/50 transition group-hover:scale-110">
              <Play className="ml-1 h-7 w-7 fill-white text-white" />
            </span>
            {ex.stat && <span className="absolute bottom-3 right-3 rounded bg-black/80 px-2 py-0.5 text-xs font-semibold text-white">{ex.stat}</span>}
          </button>
        )}
      </div>
      <figcaption className="p-3 text-sm text-white/90">{ex.title}</figcaption>
    </figure>
  );
}

export function StyleShowcase({ styles }: { styles: Style[] }) {
  const [active, setActive] = useState(styles[0]?.key);
  const s = styles.find((x) => x.key === active) ?? styles[0];
  if (!s) return null;
  return (
    <div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
        {styles.map((x) => (
          <button
            key={x.key}
            type="button"
            onClick={() => setActive(x.key)}
            className={`relative shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition ${x.key === s.key ? "text-white" : "text-muted hover:text-white"}`}
          >
            {x.key === s.key && <motion.span layoutId="style-pill" className="absolute inset-0 rounded-full bg-brand shadow-lg shadow-primary/30" transition={{ type: "spring", bounce: 0.2, duration: 0.5 }} />}
            <span className="relative flex items-center gap-2">
              {x.examples[0]?.platform === "youtube" ? <Youtube className="h-4 w-4" /> : <Instagram className="h-4 w-4" />}
              {x.title}
            </span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={s.key} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35 }}>
          <p className="mx-auto mt-6 max-w-2xl text-center text-muted">
            <span className="font-semibold text-white">{s.channel}</span> · {s.blurb}
          </p>
          <div className={`mt-8 grid gap-5 ${s.format === "wide" ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
            {s.examples.map((ex) => (ex.platform === "youtube" ? <YouTubeCard key={ex.id} ex={ex} /> : <InstaCard key={ex.id} ex={ex} />))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
