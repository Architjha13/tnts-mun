import { catalog } from "@/lib/launch";
import { checked,type DB } from "@/lib/db";
import { criteria,entries } from "@/lib/delegates";
import { formats,names,payments,allocations,type Delegate } from "@/lib/chapter";
import { AssignmentReview } from "./assignment-review";
import "./launch.css";

export async function DelegateAdmin({db,query}:{db:DB;query:Record<string,unknown>}){
  const filters=criteria(query);
  const page=Math.min(100000,Math.max(1,Math.floor(Number(query.page)||1)));
  const [items,result]=await Promise.all([catalog(db,true),entries(db,filters,(page-1)*25,page*25-1)]);
  const rows=checked(result) as Delegate[];
  const name=(id:string|null)=>items.find(c=>c.id===id)?.name;
  const params=new URLSearchParams();
  for(const [key,v] of Object.entries(filters)) if(v) params.set(key,v);
  const href=(n:number)=>"/dashboard/admin?tab=delegates&page="+n+"&"+params;
  return <section className="stack launchAdmin">
    <div className="split"><h3>Delegates ({result.count})</h3>
      <a className="btn small line" href={"/api/admin/delegates/export?"+params}>Export filtered CSV ↓</a></div>
    <form className="applicantFilters">
      <input type="hidden" name="tab" value="delegates"/>
      <label>Format<select name="format" defaultValue={filters.format}><option value="">All</option>
        {formats.map(k=><option key={k} value={k}>{names[k]}</option>)}</select></label>
      <label>Primary competition<select name="competition" defaultValue={filters.competition}><option value="">All</option>
        {items.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Payment<select name="payment" defaultValue={filters.payment}><option value="">All</option>
        {payments.map(k=><option key={k} value={k}>{k.replaceAll("_"," ")}</option>)}</select></label>
      <label>Allotment<select name="allocation" defaultValue={filters.allocation}><option value="">All</option>
        {allocations.map(k=><option key={k}>{k}</option>)}</select></label>
      <button className="btn small">Filter</button><a className="textLink" href="/dashboard/admin?tab=delegates">Clear</a>
    </form>
    {!rows.length?<p className="notice">No entries in this view.</p>:
      <div className="entryScroll"><table>
        <thead><tr><th>Lead / code</th><th>Competition</th><th>Payment</th><th>Allotment</th><th>Review</th></tr></thead>
        <tbody>{rows.map(d=><tr key={d.id}>
          <td><strong>{d.full_name}</strong><br/><small>{d.registration_code}</small></td>
          <td>{name(d.primary_competition_id)}<br/><small>{names[d.format]} · {d.team_members.length+1} people</small></td>
          <td>{d.payment_status.replaceAll("_"," ")}</td><td>{d.allotment_status}<br/><small>{d.allotted_portfolio}</small></td>
          <td><AssignmentReview entry={d} choices={[d.primary_competition_id,d.preference_2_id,d.preference_3_id].map(name).filter(Boolean).join(" / ")}/></td>
        </tr>)}</tbody>
      </table></div>}
    <div className="row">{page>1 && <a href={href(page-1)}>← Previous</a>} Page {page}
    {(result.count||0)>page*25 && <a href={href(page+1)}>Next →</a>}</div>
  </section>;
}
