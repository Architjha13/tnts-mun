"use client";
import { useEffect, useRef, useState } from "react";
import { LockKeyhole, Fingerprint, LoaderCircle } from "lucide-react";

export function Seal({
  enabled,
  busy,
  submit,
}: {
  enabled: boolean;
  busy: boolean;
  submit: () => void;
}) {
  const [percent, progress] = useState(0);
  const [short, warning] = useState(false);
  const active = useRef<string | null>(null);
  const timer = useRef(0),
    raf = useRef(0);
  function cancel(key?: string) {
    if (!active.current || (key && key !== active.current)) return;
    active.current = null;
    clearTimeout(timer.current);
    cancelAnimationFrame(raf.current);
    progress(0);
    warning(true);
  }
  useEffect(() => {
    const stop = () => cancel();
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
      clearTimeout(timer.current);
      cancelAnimationFrame(raf.current);
      active.current = null;
    };
  }, []);
  useEffect(() => {
    if (!enabled || busy) cancel();
  }, [enabled, busy]);
  function start(key: string) {
    if (!enabled || busy || active.current) return;
    active.current = key;
    warning(false);
    const at = performance.now();
    function tick() {
      progress(
        Math.min(99, Math.max(1, Math.floor((performance.now() - at) / 15))),
      );
      raf.current = requestAnimationFrame(tick);
    }
    tick();
    timer.current = window.setTimeout(() => {
      if (active.current !== key || document.hidden) return cancel();
      active.current = null;
      cancelAnimationFrame(raf.current);
      progress(0);
      submit();
    }, 1500);
  }
  return (
    <div className="sealGroup">
      <button
        type="button"
        className={"sealKey" + (percent ? " charging" : "")}
        disabled={!enabled || busy}
        aria-describedby="sealHelp"
        aria-label="Hold for 1.5 seconds to agree and submit application"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          start(String(e.pointerId));
        }}
        onPointerMove={(e) => {
          if (!active.current) return;
          const b = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < b.left ||
            e.clientY < b.top ||
            e.clientX > b.right ||
            e.clientY > b.bottom
          )
            cancel(String(e.pointerId));
        }}
        onPointerUp={(e) => cancel(String(e.pointerId))}
        onPointerLeave={(e) => cancel(String(e.pointerId))}
        onPointerCancel={(e) => cancel(String(e.pointerId))}
        onLostPointerCapture={(e) => cancel(String(e.pointerId))}
        onBlur={() => cancel()}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            if (!e.repeat) start(e.key);
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            cancel(e.key);
          }
        }}
      >
        <span className="sealRing">
          <svg viewBox="0 0 52 52" aria-hidden="true">
            <circle
              cx="26"
              cy="26"
              r="23"
              stroke="#ffffff30"
              strokeWidth="3"
              fill="none"
            />
            <circle
              cx="26"
              cy="26"
              r="23"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - (busy ? 100 : percent)}
              fill="none"
              stroke="#ff354c"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
          {!enabled ? (
            <LockKeyhole />
          ) : busy ? (
            <LoaderCircle className="accountSpinner" />
          ) : (
            <Fingerprint />
          )}
        </span>
        {busy
          ? "[ SEALING DOSSIER... ]"
          : percent
            ? "[ HOLDING... " + percent + "% ]"
            : "HOLD FOR 1.5s TO AGREE & SUBMIT APPLICATION"}
      </button>
      <small id="sealHelp" role="status">
        {busy
          ? "Saving your application..."
          : !enabled
            ? "Check the declaration to activate the seal."
            : short
              ? "Hold all the way to confirm"
              : "Press and hold with your finger, mouse, Space or Enter."}
      </small>
    </div>
  );
}
