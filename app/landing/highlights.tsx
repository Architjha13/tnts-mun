"use client";
import { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  X,
  Expand,
  LayoutGrid,
  GalleryHorizontal,
} from "lucide-react";
import gallery from "@/lib/gallery.json";
import { useReel } from "./reel";
const { photos } = gallery;
const prefix = "/images/gallery/";
function Viewer({ initial, close }: { initial: number; close: () => void }) {
  const [index, set] = useState(initial);
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<[number, number] | null>(null);
  const move = (delta: number) =>
    set((i) => (i + delta + photos.length) % photos.length);
  useEffect(() => {
    const node = dialog.current!;
    const trigger = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (trigger instanceof HTMLElement)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  const photo = photos[index];
  return (
    <dialog
      ref={dialog}
      className="lightbox"
      aria-label="TNTS MUN 2026 photos"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      }}
      onTouchStart={(e) => {
        const t = e.touches[0];
        start.current = e.touches.length === 1 ? [t.clientX, t.clientY] : null;
      }}
      onTouchEnd={(e) => {
        if (!start.current) return;
        const t = e.changedTouches[0],
          dx = t.clientX - start.current[0],
          dy = t.clientY - start.current[1];
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5)
          move(dx < 0 ? 1 : -1);
        start.current = null;
      }}
    >
      <button
        type="button"
        aria-label="Close photo"
        className="icon close"
        onClick={close}
      >
        <X />
      </button>
      <div
        className="frame"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <button
          type="button"
          aria-label="Previous photo"
          className="icon prev"
          onClick={() => move(-1)}
        >
          <ChevronLeft />
        </button>
        <img key={photo.file} src={prefix + photo.file} alt={photo.alt} />
        <button
          type="button"
          aria-label="Next photo"
          className="icon next"
          onClick={() => move(1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="caption" aria-live="polite">
        <strong>{photo.caption}</strong>
        <small>
          {index + 1} / {photos.length}
        </small>
      </div>
    </dialog>
  );
}

export function Highlights({ video }: { video?: string }) {
  const [grid, showGrid] = useState(false),
    [paused, pause] = useState(false),
    [index, open] = useState<number | null>(null);
  const track = useReel(paused || index !== null, grid);
  function strip(copy: boolean) {
    return (
      <div className="strip" aria-hidden={copy || undefined}>
        {photos.map((p, i) => (
          <button
            key={p.file}
            type="button"
            className="photo"
            data-index={i}
            tabIndex={copy ? -1 : 0}
            onClick={() => open(i)}
            aria-label={"Expand photo " + (i + 1) + ". " + p.caption}
          >
            <img
              src={prefix + "thumbs/" + p.file}
              alt={copy ? "" : p.alt}
              style={{ objectPosition: "center " + p.position + "%" }}
              loading="lazy"
              decoding="async"
              draggable={false}
            />
            <span>
              {p.caption}
              <Expand />
            </span>
          </button>
        ))}
      </div>
    );
  }
  return (
    <section id="past-conferences" aria-labelledby="reel-heading">
      <div className="wrap reelTools" data-reveal="">
        <h2 id="reel-heading">
          <i aria-hidden="true" />
          2026 highlights
        </h2>
        <div className="rule" />
        {!grid && (
          <button
            className="icon control"
            type="button"
            aria-label={paused ? "Play photo reel" : "Pause photo reel"}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
        )}
        <button
          className="viewAll"
          aria-controls="photos"
          aria-expanded={grid}
          onClick={() => showGrid(!grid)}
          type="button"
        >
          {grid ? <GalleryHorizontal /> : <LayoutGrid />}
          {grid ? "Back to reel" : "View all"}
        </button>
      </div>
      <div id="photos" className={grid ? "allPhotos wrap" : "reel"}>
        <div className="track" ref={track}>
          {strip(false)}
          {!grid && strip(true)}
        </div>
      </div>
      {index !== null && <Viewer initial={index} close={() => open(null)} />}
      {video && (
        <div className="recap wrap" data-reveal="">
          <h3>
            <Play />
            {gallery.recap}
          </h3>
          <iframe
            title={gallery.recap}
            src={video}
            loading="lazy"
            allow="fullscreen; encrypted-media"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      )}
    </section>
  );
}
