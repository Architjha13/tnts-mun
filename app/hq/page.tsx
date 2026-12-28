import { redirect } from "next/navigation";
import { clearance,notices,tasks } from "@/lib/desk";
import { Board, Bulletin } from "./board";
import "./desk.css";

export const metadata={title:"TNTS HQ | Operations Desk",robots:{index:false,follow:false}};
export default async function HQ(){
  const session=await clearance();
  if(!session) redirect("/login?next=/hq");
  const {admin,member,profile,db}=session;
  if(!member&&!admin) return <section className="deskGrid"><div className="wrap desk">
    <div className="deskMeta">[ CLEARANCE REQUIRED ]</div>
    <h1>Restricted <em>desk.</em></h1>
    <p>Use the verified email on your active Secretariat roster entry. Contact your department head if you need access.</p>
    <a className="btn" href="/dashboard">Return to dashboard ↗</a>
  </div></section>;
  const [feed,work]=await Promise.all([notices(db),tasks(db)]);
  return <div className="deskGrid"><div className="wrap desk">
    <div className="split deskMeta"><span>[ CHAPTER II // ACTIVE CLEARANCE ]</span>
      {admin?<a href="/admin?tab=hq">ADMIN PREVIEW / ALL DEPARTMENTS ↗</a>:<span>TNTS / INTERNAL</span>}</div>
    <h1>Operations <em>Desk.</em></h1>
    <section className="credential split">
      <div><small>01 / CREDENTIAL</small><h2>{member?.full_name||profile.full_name}</h2></div>
      <strong>{member?.designation||"Administrator"}</strong>
      <span className="deskTag">{member?.department||"ALL DEPARTMENTS"}</span>
    </section>
    <h2>HQ notices</h2><Bulletin items={feed}/>
    <h2>{admin?"Task preview":"My assigned tasks"}</h2>
    <Board items={work} mode={admin?"preview":"member"}/>
  </div></div>;
}
