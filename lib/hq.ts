import { z } from "zod";

export const stages=["assigned","in_progress","in_review","completed"] as const;
export const priorities=["low","normal","urgent"] as const;
export type Stage=typeof stages[number];
export type Member={id:string;user_id:string|null;email:string;full_name:string;department:string;designation:string;updated_at:string};
export type Task={id:string;task_code:string;title:string;description:string;department:string;assignee_roster_id:string|null;
 priority:typeof priorities[number];status:Stage;due_at:string|null;deliverable_url:string|null;member_note:string|null;
 admin_feedback:string|null;last_notified_at:string|null;updated_at:string};
export type Notice={id:string;title:string;body:string;department:string;pinned:boolean;created_at:string};
const clean=(max:number)=>z.string().trim().min(2).max(max).regex(/^[^\x00-\x1f\x7f<>]+$/).refine(s=>!/chat\.whatsapp\.com\//i.test(s));
const prose=(max:number)=>z.string().trim().min(1).max(max).regex(/^[^\x00-\x08\x0b\x0c\x0e-\x1f\x7f<>]+$/).refine(s=>!/chat\.whatsapp\.com\//i.test(s));
const team=clean(100).refine(v=>v.toUpperCase()!=="ALL");
const identity={id:z.uuid(),version:z.iso.datetime({offset:true})};
export const rosterAction=z.discriminatedUnion("action",[
 z.strictObject({action:z.literal("grant"),full_name:clean(100),department:team,designation:clean(100),
  email:z.string().trim().toLowerCase().pipe(z.email().max(254)),application:z.uuid().nullable(),notify:z.boolean()}),
 z.strictObject({action:z.literal("revoke"),...identity}),
]);
export const taskAction=z.discriminatedUnion("action",[
 z.strictObject({action:z.literal("assign"),title:clean(140),description:prose(4000).refine(s=>s.length>=2),
  department:team,assignee_roster_id:z.uuid().nullable(),priority:z.enum(priorities),due_at:z.iso.datetime({offset:true}).nullable(),notify:z.boolean()}),
 z.strictObject({action:z.literal("complete"),...identity}),
 z.strictObject({action:z.literal("revise"),...identity,feedback:prose(2000)}),
 z.strictObject({action:z.literal("remind"),id:z.uuid()}),
]);
export const noticeAction=z.discriminatedUnion("action",[
 z.strictObject({action:z.literal("publish"),department:z.union([team,z.literal("ALL")]),title:clean(140),body:prose(4000).refine(s=>s.length>=2),pinned:z.boolean()}),
 z.strictObject({action:z.literal("pin"),id:z.uuid(),pinned:z.boolean()})
]);
export const deliverable=z.string().trim().max(1500).regex(/^https?:\/\/[a-zA-Z0-9.-]+(:\d{1,5})?([/?#][^\s<>"\\]*)?$/).pipe(z.url({protocol:/^https?$/}));
export const submission=z.discriminatedUnion("status",[
 z.strictObject({...identity,status:z.literal("in_progress")}),
 z.strictObject({...identity,status:z.literal("in_review"),deliverable_url:deliverable,member_note:prose(2000).nullable()})
]);
