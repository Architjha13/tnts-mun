"use client";

import type { CSSProperties } from "react";

const frames = [
  "gallery/thumbs/prepared-remarks",
  "secretariat/thumbs/archit-jha",
  "gallery/thumbs/committee-floor",
  "secretariat/thumbs/manya-bakshi",
  "gallery/thumbs/raised-placard",
  "secretariat/thumbs/santosh-sahni",
  "gallery/thumbs/hands-up",
  "secretariat/thumbs/jatin-kaushik",
  "gallery/thumbs/team-selfie",
];

export function Intro() {
  function skip() {
    delete document.documentElement.dataset.curtain;
    document.getElementById("main")?.focus({ preventScroll: true });
  }
  return (
    <div
      className="titleCurtain"
      onAnimationEnd={(event) => {
        if (
          event.target === event.currentTarget &&
          ["showSummit", "quietTitle"].includes(event.animationName)
        ) {
          delete document.documentElement.dataset.curtain;
        }
      }}
    >
      <div className="titleFrame" aria-hidden="true">
        <div className="titleZoom">
          <div className="titleExpand">
            {["THE", "NEAR", "TOUCH", "SUMMIT"].map((word) => (
              <span key={word}>
                <b>{word[0]}</b>
                <i>{word.slice(1)}</i>
              </span>
            ))}
          </div>
          <div className="titleCuts">
            {[...frames, ...frames].map((f, i) => (
              <span
                key={i}
                style={
                  {
                    "--shot": "url(/images/" + f + ".webp)",
                    "--at": i * 100 + "ms",
                  } as CSSProperties
                }
              >
                TNTS
              </span>
            ))}
          </div>
        </div>
        <span className="titleFlare" />
        <span className="titleStamp">[ CHAPTER II // DELHI ]</span>
      </div>
      <button className="skipIntro" type="button" onClick={skip}>
        [ SKIP INTRO ]
      </button>
    </div>
  );
}

export function ReplayIntro() {
  function replay() {
    const root = document.documentElement;
    delete root.dataset.curtain;
    void root.offsetHeight;
    root.dataset.curtain = "replay";
    if (location.pathname === "/") {
      history.replaceState(null, "", location.pathname + location.search);
      window.scrollTo({ top: 0, behavior: "instant" });
      document.getElementById("main")?.focus({ preventScroll: true });
    }
  }
  return (
    <button className="replayIntro" type="button" onClick={replay}>
      [ Replay intro ]
    </button>
  );
}
