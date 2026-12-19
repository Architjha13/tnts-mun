import { delegatesOpen } from "@/lib/season";
import { ClosedRegistration } from "../landing/season";
import { account } from "@/lib/db";
import { redirect } from "next/navigation";
import { Screen } from "../login/screen";
export const metadata = { title: "Delegate registration" };
export default async function Registration() {
  if (!delegatesOpen) return <ClosedRegistration />;
  const session = await account();
  if (!session) return <Screen mode="signup" />;
  redirect(
    session.profile.role === "delegate"
      ? "/dashboard/delegate?tab=registration"
      : "/dashboard",
  );
}
