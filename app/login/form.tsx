"use client";
import { emailRedirect } from "@/lib/redirects";
import { createBrowserClient } from "@supabase/ssr";
import { type FormEvent, useState } from "react";
import { LogOut, Eye, EyeOff, ArrowRight, LoaderCircle } from "lucide-react";
import { z } from "zod";
import { ready, url, key, cookieOptions } from "@/lib/env";
import { password, fullName, placeholders as ph } from "@/lib/model";
function client() {
  return createBrowserClient(url, key, {
    cookieOptions,
    auth: { detectSessionInUrl: false },
  });
}
export function Logout() {
  const [busy, set] = useState(false),
    [failed, fail] = useState(false);
  return (
    <div className="logout">
      <button
        type="button"
        disabled={busy}
        className="btn line small"
        onClick={async () => {
          set(true);
          try {
            const { error } = await client().auth.signOut({ scope: "local" });
            if (error) throw error;
            window.location.replace("/login");
          } catch {
            fail(true);
            set(false);
          }
        }}
      >
        <LogOut />
        {busy ? "Signing out..." : "Log Out"}
      </button>
      {failed && <small role="alert">Sign out failed. Retry.</small>}
    </div>
  );
}
export const modes = {
  login: "Sign In",
  signup: "Create Account",
  forgot: "Send reset link",
  reset: "Save password",
};
export type Mode = keyof typeof modes;
function Secret({
  label,
  name,
  login = false,
  error,
}: {
  label: string;
  name: string;
  login?: boolean;
  error?: string;
}) {
  const [visible, set] = useState(false);
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <div className="secret">
        <input
          type={visible ? "text" : "password"}
          minLength={login ? 1 : 10}
          required
          name={name}
          id={name}
          aria-invalid={!!error}
          aria-describedby={error ? name + "-error" : undefined}
          autoComplete={login ? "current-password" : "new-password"}
          placeholder={ph.password}
        />
        <button
          type="button"
          className="icon"
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          onClick={() => set(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
      {error && (
        <span className="fieldError" role="alert" id={name + "-error"}>
          {error}
        </span>
      )}
    </div>
  );
}
export function AuthForm({ mode, notice }: { mode: Mode; notice?: string }) {
  const [busy, set] = useState(false),
    [error, fail] = useState(""),
    [sent, success] = useState("");
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [duplicate, setDuplicate] = useState(false);
  const login = mode === "login",
    signup = mode === "signup",
    reset = mode === "reset",
    forgot = mode === "forgot";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !ready) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim(),
      pass = String(form.get("password") || ""),
      name = String(form.get("full_name") || "").trim();
    const errors: Record<string, string> = {};
    if (signup && !fullName.safeParse(name).success)
      errors.full_name = "Use 2 to 80 characters without angle brackets.";
    if (!reset && !z.email().max(254).safeParse(email).success)
      errors.email = "Enter a valid email address.";
    if (login && !pass) errors.password = "Type your password to sign in.";
    if (signup || reset) {
      if (!password.safeParse(pass).success)
        errors.password = "Use at least 10 characters, up to 72 bytes.";
      if (!form.get("confirm") || pass !== form.get("confirm"))
        errors.confirm = "The two passwords must match.";
    }
    setIssues(errors);
    setDuplicate(false);
    const first = Object.keys(errors)[0];
    if (first) {
      const field = event.currentTarget.elements.namedItem(first);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    set(true);
    fail("");
    try {
      const auth = client().auth;
      if (forgot) {
        const { error } = await auth.resetPasswordForEmail(email, {
          redirectTo: emailRedirect(true),
        });
        if (error && error.status === 429) throw error;
        if (
          error &&
          (!error.status ||
            error.status >= 500 ||
            error.code === "email_address_not_authorized")
        )
          return fail(
            "Email delivery is unavailable. Contact the summit team.",
          );
        success(
          "If your account exists, look for a reset link. Open it in this browser.",
        );
        return;
      }
      if (reset) {
        const { error } = await auth.updateUser({ password: pass });
        if (error) throw error;
        const result = await auth.signOut({ scope: "global" });
        if (result.error)
          return fail(
            "Password saved. Please sign out before logging in again.",
          );
        window.location.replace("/login?notice=changed");
        return;
      }
      if (signup) {
        const { data, error } = await auth.signUp({
          email,
          password: pass,
          options: {
            data: { full_name: name },
            emailRedirectTo: emailRedirect(),
          },
        });
        if (error) throw error;
        if (!data.session) {
          success(
            "Check your inbox and open the confirmation link in this browser. Already registered?",
          );
          return;
        }
      } else {
        const { error } = await auth.signInWithPassword({
          email,
          password: pass,
        });
        if (error) throw error;
      }
      window.location.replace(login && new URLSearchParams(window.location.search).get("next")==="/hq"?"/hq":"/dashboard");
    } catch (e) {
      const problem = e as { status?: number; code?: string };
      if (
        signup &&
        (problem.code === "user_already_exists" ||
          problem.code === "email_exists")
      ) {
        setDuplicate(true);
        fail("Account already exists. Try signing in.");
      } else if (problem.status === 429)
        fail("Too many attempts. Wait a few minutes and try again.");
      else if (problem.code === "email_not_confirmed")
        fail("Open your confirmation email before signing in.");
      else if (problem.code === "weak_password")
        fail("Choose a longer, less common password.");
      else if (
        login &&
        (problem.code === "invalid_credentials" || problem.status === 400)
      )
        fail("Wrong email or password.");
      else if (reset)
        fail("Choose another password or request a fresh reset link.");
      else if (forgot)
        fail("We could not send a reset email. Please try again later.");
      else fail("We could not reach the account service. Please try again.");
    } finally {
      set(false);
    }
  }
  return (
    <>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {!ready && (
        <p role="status" className="notice">
          Account access is unavailable until the summit database is connected.
        </p>
      )}
      {sent ? (
        <p className="notice" role="status">
          {sent}{" "}
          {signup && (
            <a className="textLink" href="/login">
              Sign In
            </a>
          )}
        </p>
      ) : (
        <form
          className="stack"
          noValidate
          onSubmit={submit}
          method="post"
          aria-busy={busy}
          onInput={(e) => {
            const field = e.target;
            if (field instanceof HTMLInputElement && issues[field.name])
              setIssues((old) => ({ ...old, [field.name]: "" }));
            fail("");
            setDuplicate(false);
          }}
        >
          {signup && (
            <label>
              Full name
              <input
                name="full_name"
                aria-invalid={!!issues.full_name}
                aria-describedby={
                  issues.full_name ? "full_name-error" : undefined
                }
                minLength={2}
                maxLength={80}
                placeholder={ph.name}
                required
                autoComplete="name"
              />
              {issues.full_name && (
                <span className="fieldError" role="alert" id="full_name-error">
                  {issues.full_name}
                </span>
              )}
            </label>
          )}
          {!reset && (
            <label>
              Email address
              <input
                type="email"
                name="email"
                aria-invalid={!!issues.email}
                aria-describedby={issues.email ? "email-error" : undefined}
                maxLength={254}
                autoComplete="email"
                required
                placeholder={ph.email}
              />
              {issues.email && (
                <span className="fieldError" role="alert" id="email-error">
                  {issues.email}
                </span>
              )}
            </label>
          )}
          {!forgot && (
            <Secret
              label={reset ? "New password" : "Password"}
              name="password"
              login={login}
              error={issues.password}
            />
          )}
          {(signup || reset) && (
            <>
              <small>Use 10 or more characters. Symbols are allowed.</small>
              <Secret
                label="Confirm password"
                name="confirm"
                error={issues.confirm}
              />
            </>
          )}
          {login && (
            <a href="/forgot-password" className="textLink end">
              Forgot password?
            </a>
          )}
          {error && (
            <p role="alert" className="notice">
              {error}{" "}
              {duplicate && (
                <a href="/login" className="textLink">
                  Sign In
                </a>
              )}
            </p>
          )}
          <button disabled={busy || !ready} className="btn" type="submit">
            {busy ? (
              <>
                <LoaderCircle className="accountSpinner" /> Please wait...
              </>
            ) : (
              <>
                {modes[mode]} <ArrowRight />
              </>
            )}
          </button>
        </form>
      )}
      {(forgot || reset) && (
        <div className="formFoot">
          <a className="textLink" href="/login">
            Back to Sign In
          </a>
        </div>
      )}
    </>
  );
}
