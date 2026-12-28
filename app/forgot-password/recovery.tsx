"use client";
import { useEffect,useState,useRef } from "react";
import { Eye,EyeOff } from "lucide-react";

function Secret({label,name}:{label:string;name:string}){
  const [shown,toggle]=useState(false);
  return <label>{label}<span className="resetSecret">
    <input type={shown?"text":"password"} required minLength={8} maxLength={128} name={name} autoComplete="new-password"/>
    <button type="button" aria-label={(shown?"Hide ":"Show ")+label} onClick={()=>toggle(!shown)}>{shown?<EyeOff size={18}/>:<Eye size={18}/>}</button>
  </span></label>;
}
export function Recovery({enabled,expired}:{enabled:boolean;expired:boolean}){
  const [email,setEmail]=useState(""),[sent,setSent]=useState(false),[done,finish]=useState(false);
  const [busy,lock]=useState(false),[wait,count]=useState(0),[message,say]=useState(expired?"This link expired. Request a new code.":"");
  const otp=useRef<HTMLInputElement>(null);
  useEffect(()=>{if(wait){const timer=setTimeout(()=>count(wait-1),1000);return ()=>clearTimeout(timer);}},[wait]);
  useEffect(()=>{if(done){const timer=setTimeout(()=>location.replace("/login?notice=changed"),1800);return ()=>clearTimeout(timer);}},[done]);
  useEffect(()=>{if(sent)otp.current?.focus();},[sent]);
  async function send(form?:FormData){
    if(busy||!enabled)return;
    const verify=sent&&!!form;
    const password=String(form?.get("newPassword")||"");
    if(verify&&password.trim().length<8)return say("Use at least 8 characters.");
    if(verify&&password!==form.get("confirm"))return say("Passwords do not match.");
    lock(true);say("");
    try{
      const response=await fetch("/api/auth/"+(verify?"reset-password":"forgot-password"),{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(verify?{email,otp:form.get("otp"),newPassword:password}:{email,website:form?.get("website")||""})
      });
      const data=await response.json();
      if(!response.ok)return say(data.error||"Please retry.");
      if(verify){finish(true);return;}
      count(60);setSent(true);say(data.message);
      if(otp.current){otp.current.value="";otp.current.focus();}
    }catch{say("Connection interrupted. Please try again.");}finally{lock(false);}
  }
  return <div className="resetCard stack">
    {done?<div role="status"><div className="micro">[ VERIFIED // 02 ]</div><h2>Password updated.</h2><p>Taking you to sign in...</p></div>:
      <form key={String(sent)} className="stack" onSubmit={e=>{e.preventDefault();void send(new FormData(e.currentTarget));}}>
        <span className="micro">{sent?"02 / Verify & update":"01 / Identify your account"}</span>
        {!enabled&&<p role="alert">Email recovery is temporarily unavailable. Please contact the summit team.</p>}
        {!sent?<><label>Email address<input type="email" required autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>
          <input name="website" className="intakeTrap" autoComplete="off" tabIndex={-1} aria-hidden="true"/></>:
          <><div className="split"><strong>{email}</strong><button className="textLink" type="button" disabled={busy} onClick={()=>{setSent(false);say("");}}>Change email</button></div>
          <label>Six-digit code<input ref={otp} className="otpEntry" required name="otp" type="text" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" placeholder="000000"
            onInput={e=>{e.currentTarget.value=e.currentTarget.value.replace(/[^0-9]/g,"").slice(0,6);}}/></label>
          <Secret label="New password" name="newPassword"/><small>8 to 128 characters</small><Secret label="Confirm password" name="confirm"/></>}
        {message&&<p role="status">{message}</p>}
        <button className="btn" disabled={busy||!enabled||(!sent&&wait>0)}>{busy?"PLEASE WAIT":sent?"UPDATE PASSWORD →":wait?"SEND AGAIN IN "+wait+"s":"SEND 6-DIGIT CODE →"}</button>
        {sent&&<button type="button" className="textLink" disabled={busy||wait>0} onClick={()=>send()}>Resend Code{wait?" / "+wait+"s":""}</button>}
      </form>}
    <a href={done?"/login?notice=changed":"/login"} className="textLink">← Back to login</a>
  </div>;
}
