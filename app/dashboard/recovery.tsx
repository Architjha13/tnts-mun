"use client";
import { useRef,useState } from "react";

export function AdminRecovery({address}:{address?:string}){
  const [email,change]=useState(address||""),[temp,mode]=useState(false);
  const [password,show]=useState(""),[busy,lock]=useState(false),[note,say]=useState("");
  const modal=useRef<HTMLDialogElement>(null);
  function open(value:boolean){
    if(!email.trim())return say("Enter an account email.");
    mode(value);show("");say("");modal.current?.showModal();
  }
  async function submit(form:HTMLFormElement){
    if(busy)return;
    lock(true);say("");
    const data=new FormData(form);
    try{
      const result=await fetch("/api/admin/users/reset-password",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(temp?{email,mode:"set_temp_password",password:data.get("password")||undefined,notify:data.has("notify")}:{email,mode:"send_otp"})});
      const body=await result.json();
      if(!result.ok)return say(body.error||"Request failed.");
      form.reset();say(body.message);
      if(body.temporaryPassword)show(body.temporaryPassword);
      else modal.current?.close();
    }catch{say("Result unconfirmed. Check with the user before retrying.");}
    finally{lock(false);}
  }
  return <div className={address?"recoveryTools":"panel stack recoveryTools"}>
    {!address&&<><div className="micro">[ SECURITY // ADMIN ONLY ]</div><h3>Account Recovery</h3>
      <label>Account email<input type="email" value={email} onChange={e=>change(e.target.value)} placeholder="Registered email"/></label></>}
    <div className="row"><button className="btn small" onClick={()=>open(false)}>Send Reset Code</button>
      <button className="textLink" onClick={()=>open(true)}>Set Temp Password</button></div>
    {!password&&note&&<small role="status">{note}</small>}
    <dialog ref={modal} className="mailConfirm" data-lenis-prevent="" aria-label="Account recovery"
      onCancel={e=>{if(busy)e.preventDefault();}} onClose={()=>{show("");modal.current?.querySelector("form")?.reset();}}>
      {password?<div className="stack">
        <div className="micro">[ ONE-TIME VIEW ]</div><strong>{email}</strong>
        <code>{password}</code>
        <p>Share privately after verifying identity. This password stays valid until changed.</p>
        <small role="status">{note}</small>
        <button className="btn small" onClick={async()=>{try{await navigator.clipboard.writeText(password);say("Copied.");}catch{say("Select and copy the password above.");}}}>Copy password</button>
        <button className="textLink" onClick={()=>modal.current?.close()}>Close and clear</button>
      </div>:<form className="stack" autoComplete="off" onSubmit={e=>{e.preventDefault();void submit(e.currentTarget);}}>
        <div className="micro">[ CONFIRM RECOVERY ]</div>
        <h3>{temp?"Replace password?":"Send reset code?"}</h3><strong>{email}</strong>
        {temp?<><p>Verify the member's identity first. This replaces their current password immediately.</p>
          <label>Temporary password<input type="password" autoComplete="new-password" name="password" minLength={8} maxLength={128} placeholder="Leave blank to generate"/></label>
          <label className="mailToggle"><input type="checkbox" name="notify"/> Send change notice without password</label></>:
          <p>A new code replaces the previous one and expires in 15 minutes.</p>}
        {note&&<small role="alert">{note}</small>}
        <button className="btn small" disabled={busy}>{busy?"Working...":"Confirm"}</button>
        <button type="button" className="textLink" disabled={busy} onClick={()=>modal.current?.close()}>Cancel</button>
      </form>}
    </dialog>
  </div>;
}
