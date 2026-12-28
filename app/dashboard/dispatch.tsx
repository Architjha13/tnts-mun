import type { DB } from "@/lib/db";
import { roster,tasks,notices } from "@/lib/desk";
import { Board,Bulletin } from "../hq/board";
import { Dispatcher,Roster } from "./team";
import "../hq/desk.css";

export async function DispatchDesk({db}:{db:DB}){
  const [members,work,feed]=await Promise.all([roster(db),tasks(db),notices(db)]);
  return <div className="desk stack">
    <div className="split"><h3>HQ &amp; Tasks</h3><a className="textLink" href="/hq">Preview HQ ↗</a></div>
    <Dispatcher members={members}/>
    <h3>Task board</h3><Board items={work} mode="admin" members={members}/>
    <h3>Internal notices</h3><Bulletin items={feed} admin/>
    <Roster members={members}/>
  </div>;
}
