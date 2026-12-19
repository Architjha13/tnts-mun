"use client";
import { useState, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { regions } from "@/lib/applications";

export function RegionPicker({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (s: string) => void;
  error?: string;
}) {
  const [search, type] = useState(""),
    [open, expand] = useState(false),
    [index, mark] = useState(0);
  const list = regions.filter((s) =>
    s.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const input = useRef<HTMLInputElement>(null);
  function select(s: string) {
    onChange(s);
    type("");
    expand(false);
    mark(0);
  }
  return (
    <div className="regionBox">
      <label htmlFor="state">State / Union Territory</label>
      <div className="searchState">
        <input
          ref={input}
          id="state"
          name="state"
          role="combobox"
          autoComplete="off"
          placeholder="Search state or UT"
          value={open ? search : value || search}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls="states"
          aria-invalid={!!error}
          aria-activedescendant={
            open && list[index] ? "state-" + index : undefined
          }
          onFocus={() => {
            expand(true);
            type("");
            mark(0);
          }}
          onClick={() => expand(true)}
          onBlur={() => {
            expand(false);
            if (!value && list.length === 1) select(list[0]);
          }}
          onChange={(e) => {
            onChange("");
            type(e.target.value);
            mark(0);
            expand(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              expand(false);
              type("");
              return;
            }
            if (e.key === "Enter" && open) {
              e.preventDefault();
              e.stopPropagation();
              if (list[index]) select(list[index]);
              return;
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              expand(true);
              const i = Math.max(
                0,
                Math.min(
                  list.length - 1,
                  index + (e.key === "ArrowDown" ? 1 : -1),
                ),
              );
              mark(i);
              document
                .getElementById("state-" + i)
                ?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
        <ChevronDown />
      </div>
      {open && (
        <div
          id="states"
          role="listbox"
          data-lenis-prevent=""
          className="stateOptions"
        >
          {!list.length && <small>No matches</small>}
          {list.map((s, i) => (
            <div
              id={"state-" + i}
              role="option"
              aria-selected={index === i}
              key={s}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(s)}
            >
              {s}
            </div>
          ))}
        </div>
      )}
      {error && <span className="issue">{error}</span>}
    </div>
  );
}
