"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Maximize, RotateCcw } from "lucide-react";
import type Hls from "hls.js";

type Playback = { kind: "hls"; src: string } | { kind: "iframe"; src: string } | { kind: "none"; reason: string };

/**
 * Stream-only player.
 *  - AES-128 HLS (AWS) via hls.js, or a signed Bunny iframe.
 *  - Moving watermark with the student's email/phone/ID on top of the video (also in fullscreen,
 *    because the CONTAINER goes fullscreen, not the <video>).
 *  - Heartbeat: one stream per account, progress saving.
 *  - Deterrents: no download / PiP / right-click, pauses if the watermark is tampered with.
 * Note: no browser player can fully stop screen recording. The watermark makes leaks traceable.
 */
export function SecurePlayer({
  lessonId, playback, watermark, startAt = 0, trackProgress, next = null,
}: {
  lessonId: string;
  playback: Playback;
  watermark: string[] | null;
  startAt?: number;
  trackProgress: boolean;
  /** Shown as an "Up next" card when the video ends. */
  next?: { href: string; title: string } | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 12, y: 14 });
  const [blocked, setBlocked] = useState<string | null>(null);
  const [tampered, setTampered] = useState(false);
  const [ended, setEnded] = useState(false);
  const claimed = useRef(false);

  const beat = useCallback(async (claim = false) => {
    if (!trackProgress) return;
    const v = video.current;
    const res = await fetch("/api/learn/beat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonId, claim, position: v?.currentTime || 0, duration: v?.duration || 0 }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    if (data?.stop) {
      video.current?.pause();
      setBlocked(data.reason || "Playback stopped.");
    } else if (claim) {
      setBlocked(null);
    }
  }, [lessonId, trackProgress]);

  // load HLS
  useEffect(() => {
    if (playback.kind !== "hls" || !video.current) return;
    const v = video.current;
    let hls: Hls | null = null;
    let cancelled = false;
    (async () => {
      const { default: HlsLib } = await import("hls.js");
      if (cancelled) return;
      if (HlsLib.isSupported()) {
        hls = new HlsLib({ xhrSetup: (xhr) => { xhr.withCredentials = false; }, maxBufferLength: 30 });
        hls.loadSource(playback.src);
        hls.attachMedia(v);
      } else if (v.canPlayType("application/vnd.apple.mpegurl")) {
        v.src = playback.src; // Safari / iOS native HLS
      }
      if (startAt > 5) v.addEventListener("loadedmetadata", () => { v.currentTime = startAt; }, { once: true });
    })();
    return () => { cancelled = true; hls?.destroy(); };
  }, [playback, startAt]);

  // heartbeat while playing (iframe: while the page is open)
  useEffect(() => {
    if (!trackProgress) return;
    if (playback.kind === "iframe") { void beat(true); claimed.current = true; }
    const t = setInterval(() => {
      const v = video.current;
      if (playback.kind === "iframe" ? document.visibilityState === "visible" : v && !v.paused) void beat();
    }, 30_000);
    return () => clearInterval(t);
  }, [beat, playback.kind, trackProgress]);

  // moving watermark + tamper check
  useEffect(() => {
    if (!watermark) return;
    const t = setInterval(() => {
      setPos({ x: 4 + Math.random() * 56, y: 6 + Math.random() * 74 });
      const el = mark.current;
      const st = el ? getComputedStyle(el) : null;
      const bad = !el || !el.isConnected || !st || st.display === "none" || st.visibility === "hidden" || Number(st.opacity) < 0.15;
      if (bad) { video.current?.pause(); setTampered(true); }
    }, 5000);
    return () => clearInterval(t);
  }, [watermark]);

  // pause when the tab is hidden
  useEffect(() => {
    const h = () => { if (document.visibilityState === "hidden") video.current?.pause(); };
    document.addEventListener("visibilitychange", h);
    return () => document.removeEventListener("visibilitychange", h);
  }, []);

  if (playback.kind === "none") {
    return <div className="flex aspect-video items-center justify-center rounded-2xl bg-black/60 text-muted">{playback.reason}</div>;
  }

  return (
    <div
      ref={box}
      className="relative aspect-video select-none overflow-hidden rounded-2xl bg-black [&:fullscreen]:rounded-none"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      {playback.kind === "hls" ? (
        <video
          ref={video}
          className="h-full w-full"
          controls
          playsInline
          disablePictureInPicture
          disableRemotePlayback
          controlsList="nodownload nofullscreen noremoteplayback"
          onPlay={() => { if (!claimed.current) { claimed.current = true; void beat(true); } }}
          onPause={() => void beat()}
          onEnded={() => { void beat(); setEnded(true); }}
        />
      ) : (
        <iframe src={playback.src} className="h-full w-full" allow="encrypted-media; autoplay" referrerPolicy="origin" title="Lesson video" />
      )}

      {watermark && (
        <div
          ref={mark}
          aria-hidden
          className="pointer-events-none absolute z-10 whitespace-nowrap font-mono text-[11px] font-semibold leading-tight text-white transition-all duration-[2500ms] ease-in-out sm:text-sm"
          style={{ left: `${pos.x}%`, top: `${pos.y}%`, opacity: 0.4, textShadow: "0 0 3px rgba(0,0,0,.9)" }}
        >
          {watermark.map((l) => <div key={l}>{l}</div>)}
        </div>
      )}
      {watermark && (
        <div aria-hidden className="pointer-events-none absolute bottom-12 right-3 z-10 font-mono text-[10px] text-white/25">{watermark[0]}</div>
      )}

      <button
        type="button"
        onClick={() => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen?.())}
        className="absolute right-3 top-3 z-20 rounded-lg bg-black/60 p-2 text-white hover:bg-black/80"
        aria-label="Fullscreen"
      >
        <Maximize className="h-4 w-4" />
      </button>

      {ended && !blocked && !tampered && (
        <div data-testid="lesson-end-card" className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/85 p-6 text-center">
          <p className="flex items-center gap-2 font-semibold text-success"><CheckCircle2 className="h-5 w-5" /> Lesson done</p>
          {next ? (
            <>
              <p className="text-sm text-muted">Up next</p>
              <p className="max-w-md font-display text-xl font-black text-white sm:text-2xl">{next.title}</p>
              <Link href={next.href} className="btn-cta !px-6">Continue <ChevronRight className="h-4 w-4" /></Link>
            </>
          ) : (
            <p className="max-w-md text-white">That was the last lesson. Share your first video in the community!</p>
          )}
          <button type="button" onClick={() => { setEnded(false); if (video.current) { video.current.currentTime = 0; void video.current.play(); } }} className="flex items-center gap-1.5 text-sm text-muted underline hover:text-white">
            <RotateCcw className="h-3.5 w-3.5" /> Watch again
          </button>
        </div>
      )}

      {(blocked || tampered) && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-black/90 p-6 text-center">
          <p className="max-w-md text-white">{tampered ? "Playback stopped: the player was modified. Reload the page." : blocked}</p>
          {!tampered && trackProgress && <button className="btn-primary" onClick={() => void beat(true)}>Play on this device instead</button>}
        </div>
      )}
    </div>
  );
}
