import {Launch,Manager} from "../dashboard/launch";
import {RegistrationForm} from "../register/form";
import {Listings} from "../landing/listings";
import {formats,names} from "@/lib/chapter";
import "../dashboard/mail.css";
export default function Check(){
 const updated_at="2026-12-28T14:00:00.000Z";
 const items=[...formats,"mun" as const,"mun" as const].map((format,i)=>({
 id:"fae457e4-7187-425b-9de4-81b9f30618b"+i,slug:"example-"+i,name:names[format]+" "+i,format,short_code:"CODE"+i,
 team_size_min:i===1||i===2?2:1,team_size_max:i===1?2:i===2?3:1,agenda:"Example",description:"Test only",capacity:10,fee_inr:null,display_order:i,background_guide_url:null,status:"published" as const,updated_at}));
 return <div className="wrap stack"><Launch flags={{updated_at,secretariat_apps_open:true,chapter2_committees_live:false,delegate_apps_open:false,chapter2_edition_live:false}}/><Manager items={items}/><RegistrationForm items={items} preview/><Listings items={items} open={false} preview/></div>;
}