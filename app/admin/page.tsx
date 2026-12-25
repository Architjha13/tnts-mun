import { requireAccount } from "@/lib/db";
import { redirect } from "next/navigation";

export default async function Admin({searchParams}:{searchParams:Promise<{tab?:string}>}) {
  const {profile}=await requireAccount();
  if(profile.role!=="admin") redirect("/dashboard");
  const {tab}=await searchParams;
  redirect("/dashboard/admin"+(typeof tab==="string"?"?tab="+encodeURIComponent(tab):""));
}
