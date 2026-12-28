import { z } from "zod";

export const formats = ["mun","bp_debate","moot_court","youth_parliament","organic_debate"] as const;
export const names = { mun:"MUN", bp_debate:"British Parliamentary Debate", moot_court:"Moot Court", youth_parliament:"Youth Parliament", organic_debate:"Organic Debate" };
export const payments = ["unpaid","pending_verification","verified"] as const;
export const allocations = ["pending","allotted","waitlisted","cancelled"] as const;
export const switches = ["secretariat_apps_open","chapter2_committees_live","delegate_apps_open","chapter2_edition_live"] as const;
export type Flag = typeof switches[number];
export type Settings = Record<Flag,boolean> & {updated_at:string};
const line=(n:number,min=1)=>z.string().trim().min(min).max(n).regex(/^[^<>\x00-\x1f\x7f]+$/);
const paragraph=(n:number)=>z.string().trim().max(n).regex(/^[^<>\x00-\x08\x0b\x0c\x0e-\x1f\x7f]*$/);
export const competition=z.strictObject({
  name:line(130),slug:z.string().max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  short_code:line(24),format:z.enum(formats),agenda:paragraph(2000),description:paragraph(3000),
  team_size_min:z.int().min(1).max(50),team_size_max:z.int().min(1).max(50),
  capacity:z.int32().positive().nullable(),fee_inr:z.int32().nonnegative().nullable(),
  background_guide_url:z.url().max(500).regex(/^https:\/\/[a-zA-Z0-9.-]+(\/[^\s<>]*)?$/).nullable(),
  display_order:z.int32(),status:z.enum(["draft","published"]),
}).refine(x=>x.team_size_min<=x.team_size_max && (!x.capacity || x.capacity>=x.team_size_min));
export type Competition=z.output<typeof competition> & {id:string;updated_at:string};
const contact={
  full_name:line(80,2),email:z.string().trim().toLowerCase().pipe(z.email().max(254)),
  phone_whatsapp:z.string().max(32).transform(s=>s.replace(/[ ()-]/g,"")).pipe(z.string().regex(/^\+?[1-9]\d{7,14}$/)),
};
export const registration=z.strictObject({
  ...contact,institution:line(140,2),city_state:line(140,2),format:z.enum(formats),
  primary_competition_id:z.uuid(),preference_2_id:z.uuid().nullable(),preference_3_id:z.uuid().nullable(),
  experience_summary:paragraph(1800).refine(v=>v.length>=2),
  payment_reference:z.string().trim().regex(/^[A-Za-z0-9-]{4,64}$/).nullable(),
  team_members:z.array(z.strictObject(contact)).max(49),
});
export type Entry=z.output<typeof registration>;
export type Delegate=Entry & {
  id:string;registration_code:string;created_at:string;updated_at:string;
  payment_status:typeof payments[number];allotment_status:typeof allocations[number];
  allotted_portfolio:string|null;receipt_delivery:string|null;allotment_delivery:string|null;
  last_emailed_at:string|null;last_emailed_status:string|null;
};
export function checkEntry(e:Entry,items:Competition[]) {
  const ids=[e.primary_competition_id,e.preference_2_id,e.preference_3_id].filter(Boolean);
  if(new Set(ids).size!==ids.length || (!e.preference_2_id && e.preference_3_id) ||
    (ids.length>1 && !["mun","youth_parliament"].includes(e.format))) return "Choose distinct preferences in order.";
  const count=e.team_members.length+1;
  if(new Set([e.email,...e.team_members.map(m=>m.email)]).size!==count) return "Each participant needs a different email.";
  for(const id of ids){
    const item=items.find(c=>c.id===id && c.status==="published" && c.format===e.format);
    if(!item) return "Choose a published competition in this format.";
    if(count<item.team_size_min || count>item.team_size_max) return "Check the team size for "+item.short_code+".";
  }
  return "";
}
