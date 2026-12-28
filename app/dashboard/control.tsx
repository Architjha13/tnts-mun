"use client";
import { useRouter } from "next/navigation";
import { useRef,useState } from "react";

export function useCommand(scope:"admin"|"hq"="admin"){
  const router=useRouter(),lock=useRef(false);
  const [busy,setBusy]=useState(false),[notice,say]=useState("");
  async function post(path:string,body:object){
    if(lock.current) return;
    lock.current=true; setBusy(true);say("");
    try{
      const result=await fetch("/api/"+scope+"/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const data=await result.json();
      if(!result.ok){say(data.error||"This record changed. Refresh and retry.");return;}
      say(data.message||"Saved.");
      router.refresh();
      return data as {state?:string;ok?:boolean};
    }catch{say("Connection interrupted. Refresh to confirm the saved state.");}
    finally{lock.current=false;setBusy(false);}
  }
  return {busy,notice,say,post};
}
export function PreviewSwitch({register=false}:{register?:boolean}){
  const [on,toggle]=useState(false);
  return <div className="panel stack">
    <label className="toggleLabel"><input type="checkbox" role="switch" checked={on} onChange={e=>toggle(e.target.checked)}/> Admin Preview</label>
    {on && <>
      <small>Only verified admins can preview. Forms validate without saving records or emailing participants.</small>
      <div className="row">
        <a className="textLink" href="/?preview=1#competitions" target="_blank" rel="noopener">Preview published cards ↗</a>
        <a className="textLink" href="/register?preview=1" target="_blank" rel="noopener">Test registration ↗</a>
        {register && <a className="textLink" href="/secretariat-apply?preview=1" target="_blank" rel="noopener">Test Secretariat form ↗</a>}
      </div>
    </>}
  </div>;
}
