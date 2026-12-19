"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Download } from "lucide-react";
import { save } from "./actions";
function Submit({ label, secondary }: { label: string; secondary: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={"btn small" + (secondary ? " line" : "")}
      disabled={pending}
    >
      {pending ? "Saving..." : label}
    </button>
  );
}
export function Form({
  command,
  children,
  label,
  secondary = false,
  confirm,
}: {
  command: string;
  children?: React.ReactNode;
  label: string;
  secondary?: boolean;
  confirm?: string;
}) {
  const [message, action] = useActionState(save, {});
  return (
    <form
      className="stack"
      action={action}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) {
          e.preventDefault();
          return;
        }
        const form = e.currentTarget;
        const first = form.elements.namedItem(
          "first_choice",
        ) as HTMLSelectElement | null;
        const second = form.elements.namedItem(
          "second_choice",
        ) as HTMLSelectElement | null;
        if (first && second && first.value === second.value) {
          e.preventDefault();
          second.setCustomValidity("Select a different committee.");
          second.reportValidity();
          second.onchange = () => second.setCustomValidity("");
          first.onchange = () => second.setCustomValidity("");
        }
      }}
    >
      <input type="hidden" name="command" value={command} />
      {children}
      <div className="row">
        <Submit label={label} secondary={secondary} />
        {message.error ? (
          <span role="alert" className="warning">
            {message.error}
          </span>
        ) : (
          message.success && <small role="status">{message.success}</small>
        )}
      </div>
    </form>
  );
}
export function Export({ scope }: { scope?: "secretariat" | "waitlist" }) {
  const [busy, set] = useState(false),
    [error, fail] = useState(false);
  return (
    <div>
      <button
        disabled={busy}
        className="btn small"
        onClick={async () => {
          set(true);
          fail(false);
          try {
            const r = await fetch(
              scope ? "/api/export?scope=" + scope : "/api/export",
              { cache: "no-store" },
            );
            if (!r.ok || !r.headers.get("content-type")?.startsWith("text/csv"))
              throw Error();
            const a = document.createElement("a");
            a.href = URL.createObjectURL(await r.blob());
            a.download =
              (scope === "waitlist"
                ? "TNTS-Waitlist-"
                : scope === "secretariat"
                  ? "TNTS-Secretariat-"
                  : "TNTS-") +
              new Date().toISOString().slice(0, 10) +
              ".csv";
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 30000);
          } catch {
            fail(true);
          } finally {
            set(false);
          }
        }}
      >
        <Download />
        {busy ? "Preparing..." : "Export CSV"}
      </button>
      {error && <p role="alert">Export failed. Refresh and try again.</p>}
    </div>
  );
}
