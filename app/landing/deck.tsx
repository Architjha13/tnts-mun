"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  X,
  ArrowUpRight,
} from "lucide-react";
import { committees, type CommitteeCard } from "@/src/data/committees";
import { Watermark } from "./effects";
import { useReel } from "./reel";

function suit(c: CommitteeCard) {
  return c.index.slice(-1);
}
function tone(c: CommitteeCard) {
  return /[♥♦]/.test(c.index) ? "redSuit" : "blackSuit";
}
function Corners({ card }: { card: CommitteeCard }) {
  return (
    <>
      {["north", "south"].map((p) => (
        <span key={p} aria-hidden="true" className={"rank " + p}>
          {card.index.slice(0, -1)}
          <i>{suit(card)}</i>
        </span>
      ))}
    </>
  );
}
function Agenda({
  initial,
  onClose,
}: {
  initial: number;
  onClose: () => void;
}) {
  const [current, select] = useState(initial);
  const [leaving, leave] = useState(false);
  const reduced = useReducedMotion();
  const modal = useRef<HTMLDialogElement>(null);
  const card = committees[current];
  function move(delta: number) {
    select((n) => (n + delta + committees.length) % committees.length);
  }
  function close() {
    if (reduced) onClose();
    else leave(true);
  }
  useEffect(() => {
    const dialog = modal.current!,
      before = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={modal}
      aria-labelledby="agenda-name"
      className="agendaDialog"
      onClick={(e) => {
        if (e.target === modal.current) close();
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      }}
    >
      <motion.article
        initial={
          reduced ? false : { opacity: 0, rotate: -3, scale: 0.86, y: 40 }
        }
        animate={
          leaving
            ? { opacity: 0, scale: 0.92, y: 18 }
            : { opacity: 1, rotate: 0, scale: 1, y: 0 }
        }
        transition={{
          duration: reduced ? 0 : leaving ? 0.16 : 0.32,
          ease: [0.18, 0.72, 0.24, 1],
        }}
        onAnimationComplete={() => {
          if (leaving) onClose();
        }}
        className={"agendaSheet " + tone(card)}
      >
        <div className="agendaTop">
          <span className="agendaRank">{card.index}</span>
          <b>{card.acronym}</b>
          <button
            type="button"
            className="icon"
            aria-label="Close agenda"
            onClick={close}
          >
            <X />
          </button>
        </div>
        <div className="agendaCopy" aria-live="polite" key={card.index}>
          <div className="micro archiveTag">[ CHAPTER I // 2026 AGENDA ]</div>
          <h3 id="agenda-name">{card.name}</h3>
          <div className="kicker">Official agenda</div>
          <p className="official">{card.agenda}</p>
          <p>{card.context}</p>
        </div>
        <div className="agendaBottom">
          <button
            type="button"
            className="icon"
            aria-label="Previous committee"
            onClick={() => move(-1)}
          >
            <ChevronLeft />
          </button>
          <span>TNTS MUN 2026 &nbsp; / &nbsp; 0{current + 1} of 08</span>
          <button
            type="button"
            className="icon"
            aria-label="Next committee"
            onClick={() => move(1)}
          >
            <ChevronRight />
          </button>
        </div>
      </motion.article>
    </dialog>
  );
}
export function CommitteeDeck({historical=false}:{historical?:boolean}) {
  const [current, open] = useState<number | null>(null);
  const [paused, pause] = useState(false);
  const track = useReel(paused || current !== null, false, 67000);
  return (
    <div id="committees" className="committeeDeck ruled" tabIndex={-1}>
      <Watermark text="CHAPTER I" reverse />
      <div className="wrap micro archiveTag">[ CHAPTER I ARCHIVE // 2026 ]</div>
      <div className="wrap reelTools" data-reveal="">
        <h3>
          <span aria-hidden="true">♠</span> The committees
        </h3>
        <div className="rule" />
        <button
          type="button"
          className="icon control"
          aria-label={paused ? "Play committee deck" : "Pause committee deck"}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play /> : <Pause />}
        </button>
        <button type="button" className="viewAll" onClick={() => open(0)}>
          All agendas <ArrowUpRight />
        </button>
      </div>
      {!historical && <div className="wrap archiveNote">
        Chapter I Archive — Chapter II committees &amp; new competition formats
        (MUN, Debates, Moot Court, Youth Parliament &amp; more) dropping soon.
      </div>}
      <div className="deckViewport">
        <div
          className={
            "cardTrain" + (paused || current !== null ? " isStill" : "")
          }
          ref={track}
        >
          {[0, 1].map((copy) => (
            <div
              className="cardHand"
              aria-hidden={copy ? true : undefined}
              key={copy}
            >
              {committees.map((card, i) => (
                <div
                  key={card.index}
                  className="cardFloat"
                  style={{ animationDelay: -0.71 * i + "s" }}
                >
                  <button
                    className={"playingCard " + tone(card)}
                    type="button"
                    data-index={i}
                    tabIndex={copy ? -1 : 0}
                    aria-label={
                      card.index +
                      " " +
                      card.acronym +
                      ". " +
                      card.brief +
                      " View full agenda"
                    }
                    aria-haspopup="dialog"
                    onClick={() => open(i)}
                  >
                    <Corners card={card} />
                    <span className="pip" aria-hidden="true">
                      {suit(card)}
                    </span>
                    <strong>{card.acronym}</strong>
                    <span className="brief">{card.brief}</span>
                    <span className="cue">
                      <span>Click for full agenda</span>
                      <ArrowUpRight aria-hidden="true" />
                    </span>
                  </button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      {current !== null && (
        <Agenda initial={current} onClose={() => open(null)} />
      )}
    </div>
  );
}
