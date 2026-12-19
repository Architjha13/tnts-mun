"use client";
import { useRef, type ReactNode } from "react";
import { ArrowUpRight, X } from "lucide-react";

export function DossierDrawer({
  label,
  summary,
  children,
}: {
  label: string;
  summary: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="dossierRow"
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
      >
        {summary}
        <ArrowUpRight />
      </button>
      <dialog
        ref={ref}
        aria-label={label}
        className="reviewDrawer"
        data-lenis-prevent=""
        onClick={(e) => {
          if (e.currentTarget === e.target) ref.current?.close();
        }}
      >
        <div className="panel stack">
          <button
            type="button"
            className="icon"
            aria-label="Close dossier"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
          {children}
        </div>
      </dialog>
    </>
  );
}
