"use client";
import { Logout } from "./login/form";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="wrap message">
      <h1>We couldn't load this page.</h1>
      <p>
        Check your connection and try again. If this continues, sign out and log
        in again.
      </p>
      <div className="row">
        <button className="btn" onClick={reset}>
          Try again
        </button>
        <a href="/" className="btn line">
          Home
        </a>
        <Logout />
      </div>
    </div>
  );
}
