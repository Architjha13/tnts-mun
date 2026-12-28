import { ApplicationForm } from "./form";
import "./apply.css";
export const metadata = {
  title: "Secretariat Applications",
  description:
    "Apply to join The Near Touch Summit 2027 Secretariat. Complete your dossier and save your candidate pass.",
};
import { previewAllowed,settings } from "@/lib/launch";
import { Wall,PreviewNotice } from "../launch-wall";
export default async function Apply({searchParams}:{searchParams:Promise<{preview?:string}>}) {
  const preview=await previewAllowed((await searchParams).preview);
  if(!preview && !(await settings()).secretariat_apps_open) return <Wall team />;
  return <div className="applicationPage ruled">
    {preview && <PreviewNotice/>}
    <ApplicationForm preview={preview}/>
  </div>;
}
