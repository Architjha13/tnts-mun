"use client";
import { useRef, useEffect, useState, type ReactNode } from "react";
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import type Lenis from "lenis";

const desktop =
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

export function WheelScroll() {
  useEffect(() => {
    const media = window.matchMedia(desktop);
    let lenis: Lenis | undefined,
      generation = 0;
    const sync = () => {
      const modal = document.querySelector(
        "dialog[open], [aria-modal=true], #main-links.expanded",
      );
      if (modal) lenis?.stop();
      else if (lenis?.isStopped) lenis.start();
    };
    const observer = new MutationObserver(sync);
    // A dialog may mount already open. Watch child changes only for modal subtrees.
    const mounts = new MutationObserver((records) => {
      if (
        records.some((r) =>
          Array.from(r.addedNodes)
            .concat(Array.from(r.removedNodes))
            .some(
              (node) =>
                node instanceof Element &&
                (node.matches("dialog,[aria-modal=true]") ||
                  node.querySelector("dialog,[aria-modal=true]")),
            ),
        )
      )
        sync();
    });
    const anchors = (e: MouseEvent) => {
      if (
        !lenis ||
        lenis.isStopped ||
        e.defaultPrevented ||
        e.button !== 0 ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.shiftKey
      )
        return;
      const link =
        e.target instanceof Element
          ? e.target.closest<HTMLAnchorElement>("a[href]")
          : null;
      if (
        !link ||
        link.target ||
        link.origin !== location.origin ||
        link.pathname !== location.pathname ||
        link.search !== location.search ||
        !link.hash
      )
        return;
      const section = document.getElementById(link.hash.slice(1));
      if (!section) return;
      e.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, "", link.hash);
      lenis.scrollTo(section, {
        duration: 0.92,
        onComplete: () => section.focus({ preventScroll: true }),
      });
    };
    function teardown() {
      generation++;
      observer.disconnect();
      mounts.disconnect();
      document.removeEventListener("click", anchors);
      lenis?.destroy();
      lenis = undefined;
    }
    function setup() {
      teardown();
      if (!media.matches || navigator.maxTouchPoints > 0) return;
      const version = generation;
      void import("lenis")
        .then(({ default: Engine }) => {
          if (generation !== version) return;
          lenis = new Engine({
            autoRaf: true,
            lerp: 0.105,
            smoothWheel: true,
            syncTouch: false,
            prevent: (node) =>
              node.matches("dialog,textarea,select,[data-lenis-prevent]"),
          });
          observer.observe(document.body, {
            subtree: true,
            attributes: true,
            attributeFilter: ["open", "aria-modal"],
          });
          const menu = document.getElementById("main-links");
          if (menu)
            observer.observe(menu, {
              attributes: true,
              attributeFilter: ["class"],
            });
          mounts.observe(document.body, { childList: true, subtree: true });
          sync();
          document.addEventListener("click", anchors);
        })
        .catch(teardown);
    }
    setup();
    media.addEventListener("change", setup);
    return () => {
      media.removeEventListener("change", setup);
      teardown();
    };
  }, []);
  return null;
}

export function Watermark({
  text,
  reverse = false,
}: {
  text: string;
  reverse?: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: container,
    offset: ["start end", "end start"],
  });
  const x = useTransform(
    scrollYProgress,
    [0, 1],
    reverse ? ["-8%", "2%"] : ["2%", "-8%"],
  );
  return (
    <div className="watermark" ref={container} aria-hidden="true">
      <motion.span style={{ x: reduced ? 0 : x }}>{text}</motion.span>
    </div>
  );
}

export function MagneticButton({ children }: { children: ReactNode }) {
  const settings = { stiffness: 340, damping: 24, mass: 0.62 };
  const x = useSpring(0, settings),
    y = useSpring(0, settings);
  function reset() {
    x.set(0);
    y.set(0);
  }
  return (
    <motion.span
      className="magnet"
      style={{ x, y }}
      onPointerMove={(event) => {
        if (
          event.pointerType !== "mouse" ||
          navigator.maxTouchPoints > 0 ||
          !matchMedia(desktop).matches
        )
          return;
        const r = event.currentTarget.getBoundingClientRect();
        x.set(
          Math.min(
            7,
            Math.max(-7, (event.clientX - r.left - r.width / 2) * 0.105),
          ),
        );
        y.set(
          Math.min(
            4,
            Math.max(-4, (event.clientY - r.top - r.height / 2) * 0.16),
          ),
        );
      }}
      onBlur={reset}
      onPointerDown={reset}
      onPointerLeave={reset}
      onPointerCancel={reset}
    >
      {children}
    </motion.span>
  );
}

const ist = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
export function DelhiTime() {
  const [time, show] = useState("");
  useEffect(() => {
    let timer: number;
    function update() {
      clearTimeout(timer);
      if (document.hidden) return;
      show(ist.format(new Date()));
      timer = window.setTimeout(update, 1000 - (Date.now() % 1000));
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return (
    <div className="delhiTime">
      <i aria-hidden="true" />
      DELHI, IN &mdash; <time>{time || "··:··:··"}</time> IST
    </div>
  );
}
