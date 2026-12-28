"use client";
import type { Role } from "@/lib/model";
import { MagneticButton } from "./effects";
import { useState, useEffect, useRef } from "react";
import {
  Menu,
  X,
  ArrowUpRight,
  Sun,
  Moon,
  LayoutDashboard,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { Logout } from "../login/form";

import { Brand } from "../brand";

export function Wordmark() {
  return (
    <a href="/" className="summitMark" aria-label="TNTS MUN home">
      <Brand />
    </a>
  );
}

function Theme() {
  const [light, setLight] = useState(false);
  useEffect(() => {
    setLight(document.documentElement.dataset.theme === "light");
  }, []);
  function change() {
    const val =
      document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = val;
    setLight(val === "light");
    try {
      localStorage.setItem("tnts-theme", val);
    } catch {}
  }
  return (
    <button
      type="button"
      className="icon theme"
      aria-label={light ? "Switch to dark mode" : "Switch to light mode"}
      onClick={change}
    >
      <Sun className="sun" />
      <Moon className="moon" />
    </button>
  );
}
function AccountControls({ role, close }: { role?: Role; close: () => void }) {
  return (
    <div className="accountControls">
      {role ? (
        <>
          <a className="btn small" href={"/dashboard/" + role} onClick={close}>
            {role === "admin" ? "Admin Portal" : "Dashboard"}{" "}
            <LayoutDashboard />
          </a>
          <Logout />
        </>
      ) : (
        <>
          <a className="btn line small" href="/login" onClick={close}>
            Sign In
          </a>
          <MagneticButton>
            <a className="btn small" href="/signup" onClick={close}>
              Sign Up <ArrowUpRight />
            </a>
          </MagneticButton>
        </>
      )}
    </div>
  );
}
export function SiteHeader({ role, delegatesOpen, team, hq }: { hq:boolean; role?: Role; delegatesOpen:boolean; team:boolean }) {
  const path = usePathname();
  const [open, set] = useState(false),
    [active, mark] = useState("");
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const update = () => {
      const seen = (id: string) =>
        (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <
        150;
      mark(
        path !== "/"
          ? path
          : seen("community") ||
              window.scrollY + innerHeight >=
                document.documentElement.scrollHeight - 5
            ? "/#community"
            : seen("secretariat")
              ? "/#secretariat"
              : seen("past-conferences")
                ? "/#past-conferences"
                : "/",
      );
    };
    function close(e: KeyboardEvent) {
      if (e.key === "Escape" && open) {
        set(false);
        toggle.current?.focus();
      }
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("keydown", close);
    };
  }, [open, path]);
  const links = [
    ["/", "Home"],
    ...(hq?[["/hq","[ HQ ]"]]:[]),
    ["/#past-conferences", "Past conferences"],
    ["/#secretariat", "Chapter I Team"],
    ["/#community", "Community"],
    ...(delegatesOpen ? [["/register", "Register"]] : []),
    ["/secretariat-apply", team ? "Secretariat Applications" : "Secretariat Closed"],
  ];
  return (
    <header className="siteHeader">
      <div className="wrap topContent">
        <Wordmark />
        <nav
          id="main-links"
          data-hq={hq||undefined}
          aria-label="Summit"
          className={open ? "expanded" : ""}
        >
          <div className="drawerAccount">
            <AccountControls role={role} close={() => set(false)} />
          </div>
          {links.map(([url, label]) => (
            <a
              key={url}
              href={url}
              aria-current={(path==="/hq"?url==="/hq":active===url) ? "page" : undefined}
              onClick={() => set(false)}
            >
              {label}
            </a>
          ))}
        </nav>
        <Theme />
        <div className="headerAccount">
          <AccountControls role={role} close={() => set(false)} />
        </div>
        <button
          ref={toggle}
          type="button"
          className="mobile icon"
          onClick={() => set(!open)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-controls="main-links"
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <button
          className="shade"
          aria-label="Dismiss menu"
          onClick={() => set(false)}
        />
      )}
    </header>
  );
}
