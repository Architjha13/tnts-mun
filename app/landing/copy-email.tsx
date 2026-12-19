"use client";

import { useRef, useState, useEffect } from "react";
import { Copy, Check } from "lucide-react";

export function CopyEmail({ email }: { email: string }) {
  const [status, setStatus] = useState("Copy");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    let copied = false;
    try {
      await navigator.clipboard.writeText(email);
      copied = true;
    } catch {
      const buffer = document.createElement("textarea");
      const focus = document.activeElement;
      buffer.value = email;
      buffer.style.cssText = "position:fixed;left:-9999px;top:0";
      document.body.append(buffer);
      try {
        buffer.select();
        copied = document.execCommand("copy");
      } catch {
      } finally {
        buffer.remove();
        if (focus instanceof HTMLElement) focus.focus({ preventScroll: true });
      }
    }
    clearTimeout(timer.current);
    setStatus(copied ? "Copied!" : "Select the email to copy");
    timer.current = setTimeout(() => setStatus("Copy"), 2000);
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="copyEmail"
      aria-live="polite"
    >
      {status === "Copied!" ? <Check /> : <Copy />}
      {status}
    </button>
  );
}
