import "server-only";
import { z } from "zod";
import { formats,allocations,payments } from "./chapter";
import type { DB } from "./db";

export function criteria(input:Record<string,unknown>){
  return {
    format:z.enum(formats).safeParse(input.format).data,
    competition:z.uuid().safeParse(input.competition).data,
    payment:z.enum(payments).safeParse(input.payment).data,
    allocation:z.enum(allocations).safeParse(input.allocation).data
  };
}
export function entries(db:DB,values:ReturnType<typeof criteria>,start:number,end:number){
  let q=db.from("delegate_registrations").select("*",{count:"exact"});
  if(values.format) q=q.eq("format",values.format);
  if(values.competition) q=q.eq("primary_competition_id",values.competition);
  if(values.payment) q=q.eq("payment_status",values.payment);
  if(values.allocation) q=q.eq("allotment_status",values.allocation);
  return q.order("created_at",{ascending:false}).order("id").range(start,end);
}
