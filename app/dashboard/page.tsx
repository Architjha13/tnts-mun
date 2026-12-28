import { requireAccount } from "@/lib/db";
import { redirect } from "next/navigation";
export default async function Dashboard() {
  const { profile } = await requireAccount();
  redirect(profile.role==="secretariat"?"/hq":"/dashboard/" + profile.role);
}
