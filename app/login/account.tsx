"use client";

import { motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import { useEffect, type MouseEvent } from "react";
import { Brand } from "../brand";
import { AuthForm, type Mode } from "./form";
import { delegatesOpen } from "@/lib/season";

const content = {
  login: ["Welcome back", "Sign in to open your TNTS dashboard."],
  signup: [
    "Join TNTS MUN",
    delegatesOpen
      ? "Create a delegate account, then complete your registration."
      : "Create your account now. Delegate registration opens separately.",
  ],
  forgot: [
    "Forgot password?",
    "Use your account email. Open the reset link in this browser.",
  ],
  reset: ["Set a new password", "Choose a unique password for your account."],
};

export function AccountCard({ mode, notice }: { mode: Mode; notice?: string }) {
  const path = usePathname();
  const quiet = useReducedMotion();
  const segmented = mode === "login" || mode === "signup";
  const current = segmented ? (path === "/login" ? "login" : "signup") : mode;
  const signup = current === "signup";
  const [heading, description] = content[current];
  useEffect(() => {
    if (segmented)
      document.title = (signup ? "Create account" : "Sign in") + " | TNTS MUN";
  }, [segmented, signup]);
  function change(e: MouseEvent<HTMLAnchorElement>) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0)
      return;
    e.preventDefault();
    if (!e.currentTarget.hasAttribute("aria-current")) {
      window.history.pushState(null, "", e.currentTarget.pathname);
    }
  }
  return (
    <div className="auth ruled">
      <div className="panel authPanel accountCard">
        {segmented && (
          <div className="authTabs" role="group" aria-label="Account access">
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ x: signup ? "100%" : "0%" }}
              transition={
                quiet
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 435, damping: 35 }
              }
            />
            <a
              href="/login"
              onClick={change}
              aria-current={!signup ? "page" : undefined}
            >
              Sign In
            </a>
            <a
              href="/signup"
              onClick={change}
              aria-current={signup ? "page" : undefined}
            >
              Create Account
            </a>
          </div>
        )}
        <div className="identity">
          <Brand />
          <span>Edition II</span>
        </div>
        <h1>{heading}</h1>
        <p>{description}</p>
        <AuthForm
          key={current}
          mode={current}
          notice={mode === current ? notice : undefined}
        />
      </div>
    </div>
  );
}
