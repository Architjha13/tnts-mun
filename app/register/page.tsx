import { settings,previewAllowed,accepting,catalog } from "@/lib/launch";
import { database } from "@/lib/db";
import { Wall,PreviewNotice } from "../launch-wall";
import { RegistrationForm } from "./form";
export const metadata={title:"Chapter II registrations"};
export default async function Register({searchParams}:{searchParams:Promise<{preview?:string;event?:string}>}){
  const q=await searchParams;
  const preview=await previewAllowed(q.preview);
  if(!preview && !accepting(await settings())) return <Wall/>;
  const items=await catalog(await database());
  return <>
    {preview && <PreviewNotice/>}
    <section className="wrap seasonPage entryDossier">
      <div className="micro">[ DOSSIER 03 // CHAPTER II ]</div>
      <h1>Register <em>your entry.</em></h1>
      {items.length?<RegistrationForm items={items} initial={q.event} preview={preview}/>:
        <p className="notice">{preview?"Publish at least one competition in the CMS to preview the form.":"No competitions are available yet."} <a className="textLink" href="/#waitlist">Join the waitlist</a></p>}
    </section>
  </>;
}
