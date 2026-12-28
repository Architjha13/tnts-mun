import "server-only";
import { account, type DB } from "@/lib/db";
import { z } from "zod";

export function reply(data:Record<string,unknown>,status=200) {
  return Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
}
export const fail=(error:string,status=400)=>reply({error},status);
export const unavailable=()=>fail("Service unavailable. Refresh before trying again.",503);

export async function readBody(req:Request, limit=32768) {
  if(Number(req.headers.get("content-length"))>limit) return null;
  const reader=req.body?.getReader();
  if (!reader) return null;
  const decoder=new TextDecoder();
  let body="",size=0;
  for (;;) {
    const chunk=await reader.read();
    if(chunk.done) return body+decoder.decode();
    size+=chunk.value.byteLength;
    if(size>limit) { await reader.cancel(); return null; }
    body+=decoder.decode(chunk.value,{stream:true});
  }
}
export async function json(req:Request) {
  const origin=req.headers.get("origin");
  if((origin && origin!==new URL(req.url).origin && origin!=="https://tnts-mun.vercel.app") ||
     req.headers.get("sec-fetch-site")==="cross-site" ||
     !/^application\/json(?:;|$)/i.test(req.headers.get("content-type")||"")) return null;
  try {return JSON.parse((await readBody(req))||"null") as unknown;} catch {return null;}
}
export function adminPost<S extends z.ZodType>(schema:S,action:(db:DB,data:z.output<S>,request:Request,adminId:string)=>Promise<Response>) {
  return async (req:Request)=>{
    try {
      const session=await account();
      if(session?.profile.role!=="admin") return fail("Admin access required.",403);
      const parsed=schema.safeParse(await json(req));
      if(!parsed.success) return fail("Check your request.");
      return await action(session.db,parsed.data,req,session.profile.id);
    } catch {return unavailable();}
  };
}
