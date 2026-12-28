import "server-only";
import { cache } from "react";
import { account, database, collect, type DB } from "./db";
import { ready } from "./env";
import type { Settings, Competition } from "./chapter";

const closed: Settings = {secretariat_apps_open:false,chapter2_committees_live:false,delegate_apps_open:false,chapter2_edition_live:false,updated_at:""};
// React cache is scoped to a render. Never share a privileged preview between requests.
export const settings=cache(async ():Promise<Settings>=>{
  if(!ready) return closed;
  try {
    const db=await database();
    const {data}=await db.from("site_settings")
      .select("secretariat_apps_open,chapter2_committees_live,delegate_apps_open,chapter2_edition_live,updated_at")
      .eq("id",1).single<Settings>();
    return data || closed;
  } catch {return closed;}
});
export async function previewAllowed(value:unknown) {
  return value==="1" && (await account())?.profile.role==="admin";
}
export function catalog(db:DB,all=false) {
  return collect<Competition>((a,b)=>{
    let q=db.from("chapter2_competitions").select("*",{count:"exact"});
    if(!all) q=q.eq("status","published");
    return q.order("display_order").order("id").range(a,b);
  });
}
export const accepting=(s:Settings)=>s.delegate_apps_open && s.chapter2_committees_live;
