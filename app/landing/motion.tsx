"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Content is visible without JS. Attach motion only as a section enters the viewport.
export function Motion() {
  const path = usePathname();
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const effects = new Set<Animation>();
    const seen = new WeakSet<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          observer.unobserve(target);
          if (reduced.matches) continue;
          const effect = target.animate(
            [
              { opacity: 0, transform: "translate3d(0,22px,0)" },
              { opacity: 1, transform: "translate3d(0,0,0)" },
            ],
            {
              duration: 580,
              delay: Number(target.getAttribute("data-reveal")) || 0,
              easing: "cubic-bezier(.2,.75,.24,1)",
              fill: "backwards",
            },
          );
          effects.add(effect);
          effect.onfinish = () => effects.delete(effect);
        }
      },
      { rootMargin: "0px 0px -3% 0px" },
    );
    function register() {
      document.querySelectorAll("[data-reveal]").forEach((node) => {
        if (!seen.has(node)) {
          seen.add(node);
          observer.observe(node);
        }
      });
    }
    function stop() {
      if (reduced.matches) effects.forEach((a) => a.cancel());
    }
    reduced.addEventListener("change", stop);
    register();
    // Streamed dashboard page content can arrive after the root layout.
    const changes = new MutationObserver((ms) => {
      if (
        ms.some((m) =>
          Array.from(m.addedNodes).some((n) => n instanceof HTMLElement),
        )
      )
        register();
    });
    changes.observe(document.getElementById("main")!, {
      childList: true,
      subtree: true,
    });
    return () => {
      reduced.removeEventListener("change", stop);
      changes.disconnect();
      observer.disconnect();
      effects.forEach((a) => a.cancel());
    };
  }, [path]);
  return null;
}
