import { useEffect, useRef } from "react";

// Two equal strips include their trailing gap. At -50% the second one is
// pixel-aligned with the first. WEB Animations owns the continuous transform.
export function useReel(stopped: boolean, grid: boolean, duration = 105000) {
  const ref = useRef<HTMLDivElement>(null);
  const stop = useRef<(on: boolean) => void>(() => {});
  useEffect(() => {
    const track = ref.current!;
    if (grid || !track.animate) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const animation = track.animate(
      [
        { transform: "translate3d(0,0,0)" },
        { transform: "translate3d(-50%,0,0)" },
      ],
      { duration, iterations: Infinity, easing: "linear" },
    );
    const holds = new Set<string>();
    let frame = 0;
    function hold(key: string, on: boolean, immediate = false) {
      if (on === holds.has(key)) return;
      if (on) holds.add(key);
      else holds.delete(key);
      cancelAnimationFrame(frame);
      const from = animation.playbackRate,
        to = holds.size ? 0 : 1,
        start = performance.now();
      function speed(rate: number) {
        animation.playbackRate = rate;
        if (rate === 0) animation.pause();
        else if (animation.playState !== "running") animation.play();
      }
      if (immediate || from === to) {
        speed(to);
        return;
      }
      function ease(now: number) {
        const t = Math.max(0, Math.min(1, (now - start) / 230));
        speed(from + (to - from) * t * (2 - t));
        if (t < 1) frame = requestAnimationFrame(ease);
      }
      frame = requestAnimationFrame(ease);
    }
    stop.current = (on) => hold("manual", on, true);
    const hover = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hold("hover", true);
    };
    const leave = () => hold("hover", false);
    const down = () => hold("touch", true, true);
    const release = () => hold("touch", false);
    const visibility = () => hold("hidden", document.hidden, true);
    function preference() {
      hold("reduced", reduced.matches, true);
      if (reduced.matches) animation.currentTime = 0;
      else track.parentElement!.scrollLeft = 0;
    }
    function focus(e: FocusEvent) {
      const item = e.target as HTMLButtonElement;
      if (!item.matches(":focus-visible") || reduced.matches) return;
      hold("keys", true, true);
      const rect = item.getBoundingClientRect();
      if (rect.left < 0 || rect.right > innerWidth) {
        animation.currentTime =
          (duration * Number(item.dataset.index)) /
          track.children[0].childElementCount;
      }
    }
    function blur() {
      hold("keys", false);
    }
    const observer =
      "IntersectionObserver" in window
        ? new IntersectionObserver(([entry]) =>
            hold("offscreen", !entry.isIntersecting, true),
          )
        : null;
    observer?.observe(track.parentElement!);
    track.addEventListener("pointerenter", hover);
    track.addEventListener("pointerleave", leave);
    track.addEventListener("pointerdown", down);
    track.addEventListener("focusin", focus);
    track.addEventListener("focusout", blur);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", visibility);
    reduced.addEventListener("change", preference);
    preference();
    visibility();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      animation.cancel();
      track.removeEventListener("pointerenter", hover);
      track.removeEventListener("pointerleave", leave);
      track.removeEventListener("pointerdown", down);
      track.removeEventListener("focusin", focus);
      track.removeEventListener("focusout", blur);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", visibility);
      reduced.removeEventListener("change", preference);
      stop.current = () => {};
    };
  }, [grid, duration]);
  useEffect(() => stop.current(stopped), [stopped, grid, duration]);
  return ref;
}
