import { account } from "@/lib/db";
import { LockKeyhole, ArrowUpRight } from "lucide-react";
import "./sealed.css";

export async function Wall({team=false}:{team?:boolean}) {
  const admin=(await account().catch(()=>null))?.profile.role==="admin";
  return <section className="sealed">
    {admin&&<a className="sealPreview" href={(team?"/secretariat-apply":"/register")+"?preview=1"}>[ ADMIN PREVIEW MODE &mdash; VIEW LIVE FORM ]</a>}
    <div className="wrap sealPage">
      <div className="sealLine"><span><i/>[ CLEARANCE // STANDBY ]</span>
        <span>{team?"DOSSIER 02 // SECRETARIAT":"DOSSIER 03 // CHAPTER II REGISTRATIONS"}</span>
      </div>
      <div className="sealBody">
        <div>
          <div className="sealSerial" aria-hidden="true"><span/>TNTS &nbsp; / &nbsp; CH. II</div>
          <h1>{team?<>APPLICATIONS<br/><em>SEALED.</em></>:<>THE FLOOR<br/>OPENS <em>SOON.</em></>}</h1>
        </div>
        <aside>
          <div className="sealLine"><LockKeyhole size={19}/>BRIEFING / 0{team?2:3}</div>
          <p>{team?"Secretariat applications are closed.":"Delegate and participant registrations are closed."} We're preparing Chapter II across five formats.</p>
          <ul>{["MUN","BP Debate","Moot Court","Youth Parliament","Organic Debate"].map((name,i)=><li key={name}><small>0{i+1}</small>{name}</li>)}</ul>
          <p>Join the waitlist for the opening announcement.</p>
          <a className="btn" href="/#waitlist">JOIN FIRST-DROP WAITLIST →</a>
          <a className="sealArchive" href="/#past-conferences">Chapter I Archive <ArrowUpRight size={15}/></a>
        </aside>
      </div>
      <div className="sealLine sealEnd"><span>THE NEAR TOUCH SUMMIT / DELHI</span><b aria-hidden="true"/></div>
    </div>
  </section>;
}
export function PreviewNotice(){
  return <div className="previewBar">ADMIN PREVIEW · Nothing will be saved or emailed. <a href="/dashboard/admin?tab=launch">Exit preview ↗</a></div>;
}
