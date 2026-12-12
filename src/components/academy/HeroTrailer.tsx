"use client";
import { useState } from "react";
import { Play } from "lucide-react";

/** Course trailer in the hero: YouTube thumbnail first, the player loads only on tap (no autoplay, fast page). */
export function HeroTrailer({ id, title }: { id: string; title: string }) {
  const [play, setPlay] = useState(false);
  return (
    <div data-testid="hero-trailer" className="relative mt-8 aspect-video w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl shadow-primary/20">
      {play ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      ) : (
        <button type="button" onClick={() => setPlay(true)} className="group absolute inset-0" aria-label="Play the course trailer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100" />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand shadow-xl shadow-black/50 transition group-hover:scale-110">
              <Play className="ml-1 h-7 w-7 fill-white text-white" />
            </span>
          </span>
          <span className="absolute bottom-3 left-3 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white">Watch the trailer</span>
        </button>
      )}
    </div>
  );
}
