"use client";
import { useEffect } from "react";

// A detached visual follows the pointer without intercepting clicks. Keep it
// inside an open dialog so the browser's top layer cannot obscure it.
export function Gavel() {
  useEffect(() => {
    const fine = matchMedia(
      "(hover: hover) and (pointer: fine) and (min-width: 731px)",
    );
    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    const root = document.documentElement;
    const cursor = document.createElement("div");
    cursor.className = "gavelPointer";
    cursor.setAttribute("aria-hidden", "true");
    const head = document.createElement("span");
    const ripple = document.createElement("i");
    cursor.append(head, ripple);
    let frame = 0,
      x = 0,
      y = 0;
    function hide() {
      delete root.dataset.gavel;
      cursor.remove();
      cancelAnimationFrame(frame);
      frame = 0;
    }
    function place() {
      cursor.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      frame = 0;
    }
    function move(e: PointerEvent) {
      const el = e.target;
      if (
        !fine.matches ||
        e.pointerType !== "mouse" ||
        !(el instanceof Element) ||
        el.closest("input,textarea,[contenteditable=true],select,option")
      ) {
        hide();
        return;
      }
      const layer = el.closest("dialog[open]") || document.body;
      x = e.clientX;
      y = e.clientY;
      if (cursor.parentNode !== layer) {
        layer.append(cursor);
        place();
        root.dataset.gavel = "on";
      }
      cursor.classList.toggle(
        "aim",
        !!el.closest("a,button:enabled,summary,[role=button],.playingCard"),
      );
      if (!frame) frame = requestAnimationFrame(place);
    }
    function strike(e: PointerEvent) {
      move(e);
      if (!cursor.isConnected || !motion.matches || e.button !== 0) return;
      head.getAnimations().forEach((a) => a.cancel());
      ripple.getAnimations().forEach((a) => a.cancel());
      head.animate(
        [
          { transform: "rotate(0)" },
          { transform: "translateY(-3px) rotate(21deg)", offset: 0.28 },
          { transform: "translateY(4px) rotate(-22deg)", offset: 0.58 },
          { transform: "rotate(0)" },
        ],
        { duration: 265, easing: "ease-out" },
      );
      ripple.animate(
        [
          { opacity: 0.84, transform: "scale(.13)" },
          { opacity: 0, transform: "scale(1.2)" },
        ],
        { duration: 355, delay: 90, easing: "ease-out" },
      );
    }
    function leave(e: PointerEvent) {
      if (!e.relatedTarget) hide();
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Tab" || e.key === "Escape") hide();
    }
    function connect() {
      hide();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", move);
      window.removeEventListener("pointerdown", strike, true);
      if (fine.matches) {
        window.addEventListener("pointermove", move, { passive: true });
        window.addEventListener("pointerover", move, { passive: true });
        window.addEventListener("pointerdown", strike, true);
      }
    }
    connect();
    fine.addEventListener("change", connect);
    window.addEventListener("pointerout", leave);
    window.addEventListener("blur", hide);
    window.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", hide);
    document.addEventListener("close", hide, true);
    return () => {
      hide();
      fine.removeEventListener("change", connect);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", move);
      window.removeEventListener("pointerdown", strike, true);
      window.removeEventListener("pointerout", leave);
      window.removeEventListener("blur", hide);
      window.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", hide);
      document.removeEventListener("close", hide, true);
    };
  }, []);
  return null;
}
