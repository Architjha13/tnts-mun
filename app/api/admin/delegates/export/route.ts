import { account,collect } from "@/lib/db";
import { criteria,entries } from "@/lib/delegates";
import { catalog } from "@/lib/launch";
import { quote } from "@/lib/csv";
import { fail,unavailable } from "@/src/lib/api";
import type { Delegate } from "@/lib/chapter";

export async function GET(req:Request){
  try{
    const session=await account();
    if(session?.profile.role!=="admin") return fail("Admin access required.",403);
    const filters=criteria(Object.fromEntries(new URL(req.url).searchParams));
    const [items,rows]=await Promise.all([catalog(session.db,true),
      collect<Delegate>((a,b)=>entries(session.db,filters,a,b))]);
    const columns=["registration_code","full_name","email","phone_whatsapp","institution","city_state","format",
      "primary_competition_id","preference_2_id","preference_3_id","experience_summary","team_members","payment_reference",
      "payment_status","allotment_status","allotted_portfolio","receipt_delivery","allotment_delivery","last_emailed_status","last_emailed_at","created_at"] as const;
    const csv=[columns.map(k=>quote(k.replace(/_id$/, "_name"))).join(","),...rows.map(row=>columns.map(k=>{
      const val=row[k];
      if(k==="team_members") return quote(JSON.stringify(val));
      if(k.endsWith("_id")) return quote(items.find(c=>c.id===val)?.name||val);
      return quote(val);
    }).join(","))].join("\r\n");
    return new Response("\uFEFF"+csv+"\r\n",{headers:{"Cache-Control":"private, no-store","Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=TNTS-Delegates.csv"}});
  }catch{return unavailable();}
}
