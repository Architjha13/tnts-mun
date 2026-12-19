"use client";
import { useRef, useEffect } from "react";

const impact = [
  {
    count: 700,
    plus: true,
    label: "Delegates",
    detail: "Surpassed the 500+ target",
  },
  { count: 8, label: "Committees", detail: "Including International Press" },
  {
    count: 35,
    plus: true,
    label: "Awards & cash prizes",
    detail: "Recognising delegate work",
  },
  {
    count: 2,
    label: "Days at DU North Campus",
    detail: "Hosted at Hansraj College",
  },
];
export function Impact() {
  const box = useRef<HTMLDListElement>(null);
  useEffect(() => {
    const root = box.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches || !("IntersectionObserver" in window)) return;
    const numbers = root.querySelectorAll<HTMLElement>("[data-total]");
    let id = 0;
    function display(fraction: number) {
      numbers.forEach((el, i) => {
        el.textContent = String(Math.round(impact[i].count * fraction));
      });
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        function frame(now: number) {
          const p = Math.min(1, Math.max(0, (now - start) / 1300));
          display(1 - Math.pow(1 - p, 2.5));
          if (p < 1) id = requestAnimationFrame(frame);
        }
        id = requestAnimationFrame(frame);
      },
      { threshold: 0.15 },
    );
    const finish = () => {
      if (reduced.matches) {
        cancelAnimationFrame(id);
        observer.disconnect();
        display(1);
      }
    };
    reduced.addEventListener("change", finish);
    observer.observe(root);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(id);
      reduced.removeEventListener("change", finish);
      display(1);
    };
  }, []);
  return (
    <dl ref={box} className="impact" data-reveal="">
      {impact.map((m) => (
        <div key={m.label}>
          <dt>{m.label}</dt>
          <dd aria-label={m.count + (m.plus ? "+" : "")}>
            <span aria-hidden="true">
              <span data-total="">{m.count}</span>
              {m.plus && <em>+</em>}
            </span>
          </dd>
          <dd>{m.detail}</dd>
        </div>
      ))}
    </dl>
  );
}
