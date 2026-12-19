import { AccountCard } from "./account";
import type { Mode } from "./form";
import { account } from "@/lib/db";
import { redirect } from "next/navigation";
export async function Screen({
  mode,
  notice,
}: {
  mode: Mode;
  notice?: string;
}) {
  const s = await account();
  if (mode === "reset" && !s) redirect("/forgot-password?notice=expired");
  if (mode !== "reset" && s) redirect("/dashboard");
  return <AccountCard mode={mode} notice={notice} />;
}
