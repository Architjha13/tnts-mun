import { settings, catalog } from "@/lib/launch";
import { AdminRecovery } from "../recovery";
import { DispatchDesk } from "../dispatch";
import { Launch, Manager } from "../launch";
import { DelegateAdmin } from "../delegates";
import { notFound, redirect } from "next/navigation";
import {
  type Role,
  roleName,
  roles,
  placeholders,
  type Slot,
  type Assignment,
  type Committee,
  type Registration,
} from "@/lib/model";
import { requireAccount, collect } from "@/lib/db";
import { WaitlistAdmin } from "../waitlist";
import { readWaitlist } from "../waitlist-action";
import { Announcements } from "../announcements";
import { Applicants } from "../applicants";
import { Queue, Conference, Departments } from "../admin";
import { Work, Board } from "../staff";
import { Delegate } from "../delegate";
import { Form } from "../form";
import { Guides, Schedule } from "../shared";
import { ArrowUpRight } from "lucide-react";

type PageProps = {
  params: Promise<{ role: string }>;
  searchParams: Promise<{
    tab?: string;
    prepare?:string;
    format?:string;
    competition?:string;
    payment?:string;
    allocation?:string;
    department?: string;
    reference?: string;
    state?: string;
    strongest_area?: string;
    commitment_level?: string;
    willing_to_travel?: string;
    page?: string;
    status?: string;
  }>;
};
export async function generateMetadata({ params }: PageProps) {
  const role = (await params).role as Role;
  return {
    title: roles.includes(role)
      ? roleName[role] + " dashboard"
      : "Page not found",
  };
}
const tabs = {
  delegate: [
    ["overview", "My portfolio"],
    ["registration", "Registration"],
    ["guides", "Background guides"],
    ["schedule", "Itinerary"],
  ],
  secretariat: [
    ["overview", "Training and tasks"],
    ["guides", "Background guides"],
    ["schedule", "Itinerary"],
  ],
  executive_board: [
    ["overview", "My committee"],
    ["schedule", "Itinerary"],
  ],
  admin: [
    ["launch", "Launch Control"],
    ["hq", "HQ & Tasks"],
    ["recovery", "Account Recovery"],
    ["formats", "Committees & Formats"],
    ["delegates", "Delegates"],
    ["overview", "Legacy registrations"],
    ["secretariat", "Secretariat Applications"],
    ["waitlist", "Waitlist"],
    ["announcements", "Announcements"],
    ["conference", "Conference"],
    ["departments", "Departments"],
  ],
};
export default async function Dashboard({ params, searchParams }: PageProps) {
  const { role: requested } = await params;
  if (!roles.includes(requested as Role)) notFound();
  const { profile, db } = await requireAccount();
  const { role } = profile;
  const base = "/dashboard/" + role;
  if (requested !== role) redirect(base);
  const q = await searchParams;
  const links = [...tabs[role], ["profile", "My profile"]];
  const tab = links.find(([k]) => k === q.tab)?.[0] || (role==="admin"?"launch":"overview");
  const list = await collect<Committee>((a, b) =>
    db
      .from("committees")
      .select("*", { count: "exact" })
      .order("name")
      .range(a, b),
  );
  const slots = () =>
    collect<Slot>((a, b) =>
      db
        .from("itinerary")
        .select("*", { count: "exact" })
        .order("starts_at")
        .order("id")
        .range(a, b),
    );
  const tasks = () =>
    collect<Assignment>((a, b) =>
      db
        .from("assignments")
        .select("*", { count: "exact" })
        .order("due")
        .order("id")
        .range(a, b),
    );
  async function content() {
    if (tab === "profile")
      return (
        <section className="panel">
          <h3>My profile</h3>
          <p>{profile.email}</p>
          <Form command="profile" label="Save name">
            <label>
              Full name
              <input
                name="full_name"
                placeholder={placeholders.name}
                minLength={2}
                maxLength={80}
                defaultValue={profile.full_name}
                required
              />
            </label>
          </Form>
        </section>
      );
    if (tab === "guides") return <Guides list={list} />;
    if (tab === "schedule") return <Schedule slots={await slots()} />;
    if (role === "admin") {
      if (tab === "recovery") return <AdminRecovery/>;
      if (tab === "hq") return <DispatchDesk db={db}/>;
      if (tab === "launch") return <Launch flags={await settings()}/>;
      if (tab === "formats") return <Manager items={await catalog(db,true)}/>;
      if (tab === "delegates") return <DelegateAdmin db={db} query={q}/>;
      if (tab === "announcements") {
        const {data,error}=await db.rpc("mail_overview");
        if (error || !data) return <p role="alert">Announcements unavailable. Refresh to retry.</p>;
        return <Announcements prepare={q.prepare} audience={data.audience} campaigns={data.campaigns} />;
      }
      if (tab === "waitlist")
        return <WaitlistAdmin initial={await readWaitlist("", 1)} />;
      if (tab === "secretariat") return <Applicants db={db} filters={q} />;
      if (tab === "conference")
        return <Conference list={list} slots={await slots()} />;
      if (tab === "departments")
        return <Departments db={db} tasks={await tasks()} />;
      const page = Number(q.page);
      return (
        <Queue
          db={db}
          list={list}
          page={
            Number.isSafeInteger(page) && page > 0 && page < 100000 ? page : 1
          }
          filter={q.status || ""}
        />
      );
    }
    if (role === "secretariat") return <Work tasks={await tasks()} />;
    if (role === "executive_board")
      return <Board profile={profile} db={db} list={list} />;
    const { data, error } = await db
      .from("registrations")
      .select("*")
      .eq("user_id", profile.id)
      .maybeSingle<Registration>();
    if (error) throw Error("Could not load your registration.");
    return (
      <Delegate
        profile={profile}
        r={data}
        list={list}
        edit={tab === "registration"}
      />
    );
  }
  return (
    <div className="wrap dash">
      <div className="kicker">
        Edition II <i />
        {roleName[role]}
      </div>
      <h1>{profile.full_name}</h1>
      <div className="workspace">
        <aside>
          {links.map(([k, text]) => (
            <a
              href={base + "?tab=" + k}
              aria-current={k === tab ? "page" : undefined}
              key={k}
            >
              {text}
              {k === tab && <ArrowUpRight />}
            </a>
          ))}
        </aside>
        <div className="stack workArea">{await content()}</div>
      </div>
    </div>
  );
}
