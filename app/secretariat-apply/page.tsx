import { ApplicationForm } from "./form";
import "./apply.css";
export const metadata = {
  title: "Secretariat Applications",
  description:
    "Apply to join The Near Touch Summit 2027 Secretariat. Complete your dossier and save your candidate pass.",
};
export default function Apply() {
  return (
    <div className="applicationPage ruled">
      <ApplicationForm />
    </div>
  );
}
