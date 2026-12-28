"use client";

import { useEffect, useRef, useState } from "react";
import {
  motion,
  useScroll,
  useTransform,
  useReducedMotion,
  type MotionValue,
} from "framer-motion";
import { ArrowLeft, ArrowRight, Maximize2, X } from "lucide-react";
import { secretariat, type Member } from "@/src/data/secretariat";
import { Print, printSpring, thumb } from "./print";

const dedication =
  "Before the gavel ever dropped, nineteen students built this from zero \u2014 sleepless nights, relentless belief, and a refusal to settle for ordinary. This chapter belongs to them.".split(
    " ",
  );
const tiers = {
  all: "All",
  core: "Core",
  heads: "Directors & Heads",
  oc: "OC",
} as const;
type Tier = keyof typeof tiers;
const roster = (tier: Tier) =>
  secretariat.filter((person) => tier === "all" || person.tier === tier);
const pad = (n: number) => String(n).padStart(2, "0");

function Word({
  progress,
  i,
  quiet,
}: {
  progress: MotionValue<number>;
  i: number;
  quiet: boolean;
}) {
  const start = (i / dedication.length) * 0.84;
  const opacity = useTransform(progress, [start, start + 0.16], [0.52, 1]);
  return (
    <motion.span
      className={i >= dedication.length - 5 ? "creditRed" : ""}
      style={{ opacity: quiet ? 1 : opacity }}
    >
      {dedication[i]}{" "}
    </motion.span>
  );
}
function Credits({ quiet }: { quiet: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 95%", "end 60%"],
  });
  return (
    <div className="creditsIntro" ref={ref}>
      <div>
        <div className="micro">[ Chapter I // The 2026 Secretariat ]</div>
        <h2 id="legacy-title">
          The People <br />
          Behind <em>the Legacy.</em>
        </h2>
      </div>
      <p>
        {dedication.map((_, i) => (
          <Word key={i} progress={scrollYProgress} quiet={quiet} i={i} />
        ))}
      </p>
    </div>
  );
}

function Filmstrip({
  people,
  index,
  choose,
  quiet,
}: {
  people: Member[];
  index: number;
  choose: (n: number) => void;
  quiet: boolean;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const current = people[index];
  useEffect(() => {
    const reel = strip.current;
    const frame = reel?.querySelector<HTMLElement>("[aria-current]");
    if (!frame || !reel) return;
    reel.scrollTo({
      left: frame.offsetLeft - (reel.clientWidth - frame.offsetWidth) / 2,
      behavior: quiet ? "instant" : "smooth",
    });
  }, [current, quiet, people.length]);
  return (
    <div
      className="negative"
      role="group"
      aria-label="Secretariat contact sheet"
      ref={strip}
    >
      {people.map((p, i) => (
        <button
          type="button"
          aria-label={"Show " + p.name}
          key={p.name}
          aria-current={i === index ? true : undefined}
          onClick={() => choose(i)}
        >
          <img
            src={thumb(p)}
            width="156"
            height="195"
            loading="lazy"
            decoding="async"
            alt=""
          />
          <span>{pad(secretariat.indexOf(p) + 1)}</span>
        </button>
      ))}
    </div>
  );
}
export function Darkroom({team}:{team:boolean}) {
  const [tier, filter] = useState<Tier>("all");
  const [desk, scatter] = useState(false);
  const [index, choose] = useState(0);
  const [phone, setPhone] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const quiet = !!useReducedMotion();
  const people = roster(tier);
  const person = people[index];
  const count = people.length;
  const move = (by: number) => choose((last) => (last + by + count) % count);
  useEffect(() => {
    const narrow = matchMedia("(max-width: 640px)");
    const update = () => setPhone(narrow.matches);
    update();
    narrow.addEventListener("change", update);
    return () => narrow.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        !["ArrowLeft", "ArrowRight"].includes(e.key)
      )
        return;
      const area = stage.current;
      if (!area) return;
      const b = area.getBoundingClientRect();
      if (!dialog.current?.open) {
        if (
          document.querySelector("dialog[open]") ||
          b.top > innerHeight * 0.65 ||
          b.bottom < innerHeight * 0.45
        )
          return;
        if (
          e.target !== document.body &&
          !area.closest("#secretariat")?.contains(e.target as Node)
        )
          return;
      }
      e.preventDefault();
      choose(
        (last) => (last + (e.key === "ArrowLeft" ? -1 : 1) + count) % count,
      );
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [count]);
  const inspect = (i: number) => {
    choose(i);
    dialog.current?.showModal();
  };
  const counter = (
    <span className="printNumber">
      {pad(index + 1)} <span>/ {pad(count)}</span>
    </span>
  );
  const pager = (
    <>
      <button type="button" onClick={() => move(-1)}>
        <ArrowLeft /> Prev
      </button>
      <button type="button" onClick={() => move(1)}>
        Next <ArrowRight />
      </button>
    </>
  );
  return (
    <section
      id="secretariat"
      tabIndex={-1}
      aria-labelledby="legacy-title"
      className="darkroom ruled"
    >
      <div className="wrap">
        <Credits quiet={quiet} />
        <div ref={stage} className="printStage">
          <div className="printTools">
            <div className="printModes" role="group" aria-label="View">
              <button
                type="button"
                aria-pressed={!desk}
                onClick={() => scatter(false)}
              >
                [ 01 // Stack ]
              </button>
              <button
                type="button"
                aria-pressed={desk}
                onClick={() => scatter(true)}
              >
                [ 02 // Scatter on desk ]
              </button>
            </div>
            <div
              className="printFilters"
              role="group"
              aria-label="Filter by team"
            >
              {(Object.keys(tiers) as Tier[]).map((t) => (
                <button
                  type="button"
                  key={t}
                  aria-pressed={t === tier}
                  onClick={() => {
                    if (t === tier) return;
                    filter(t);
                    choose(Math.max(0, roster(t).indexOf(person)));
                  }}
                >
                  [ {tiers[t]} ({pad(roster(t).length)}) ]
                </button>
              ))}
            </div>
          </div>
          <div className={"exposure" + (desk ? " spread" : "")}>
            <div className="printRail">
              <div className="printIndex">
                {counter}
                <i>
                  <motion.b
                    animate={{ scaleX: (index + 1) / count }}
                    initial={false}
                    transition={{ duration: quiet ? 0 : 0.3 }}
                  />
                </i>
              </div>
              <div
                className="printMember"
                aria-live="polite"
                aria-atomic="true"
              >
                <motion.div
                  key={person.name}
                  initial={quiet ? false : { y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={printSpring}
                >
                  <h3>{person.name}</h3>
                  <span>[ {person.role} ]</span>
                </motion.div>
              </div>
              <div className="printKeys">
                {pager}
                <button
                  type="button"
                  className="enlargePrint"
                  onClick={() => inspect(index)}
                  aria-label={"Expand " + person.name}
                  title="Expand poster"
                >
                  <Maximize2 />
                </button>
              </div>
              {!desk && (
                <a className="joinTeam" href="/secretariat-apply">
                  {team?"Chapter II applications are open.":"Chapter II applications are closed."}{" "}
                  <strong>{team?"Join the Secretariat →":"Check availability →"}</strong>
                </a>
              )}
            </div>
            <div className="printBoard" ref={board} data-total={count}>
              {people.map((p, i) => (
                <Print
                  key={p.name}
                  person={p}
                  board={board}
                  position={i}
                  count={count}
                  depth={(i - index + count) % count}
                  desk={desk}
                  phone={phone}
                  quiet={quiet}
                  select={() => choose(i)}
                  inspect={() => inspect(i)}
                  next={() => move(1)}
                />
              ))}
            </div>
            <span className="printHint">
              {desk
                ? phone
                  ? "Tap to inspect"
                  : "Drag to arrange / Double-click to inspect"
                : "Drag to turn / Tap to inspect"}
            </span>
          </div>
          <Filmstrip
            people={people}
            index={index}
            choose={choose}
            quiet={quiet}
          />
          {desk && (
            <a className="joinTeam" href="/secretariat-apply">
              {team?"Chapter II applications are open.":"Chapter II applications are closed."} <strong>{team?"Join the Secretariat →":"Check availability →"}</strong>
            </a>
          )}
        </div>
      </div>
      <dialog
        className="printViewer"
        aria-label={"Secretariat poster viewer, " + person.name}
        data-lenis-prevent=""
        ref={dialog}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="viewerControls">
          {counter}
          <button
            type="button"
            aria-label="Close poster"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <img
          alt={person.name + ", " + person.role}
          src={person.poster}
          loading="lazy"
          width="1080"
          height="1350"
        />
        <div className="viewerControls">{pager}</div>
      </dialog>
    </section>
  );
}
