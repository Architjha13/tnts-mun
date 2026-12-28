export function Wall({team=false}:{team?:boolean}) {
  return <section className="wrap seasonPage">
    <div className="launchWall">
      <div className="micro">[ CHAPTER II // CURRENTLY CLOSED ]</div>
      <h1>{team?"Secretariat Applications":"Chapter II Registrations"} <em>Opening Soon</em></h1>
      <p>Join the First-Drop Waitlist to hear when applications open.</p>
      <a className="btn" href="/#waitlist">Join the First-Drop Waitlist ↗</a>
    </div>
  </section>;
}
export function PreviewNotice(){
  return <div className="previewBar">ADMIN PREVIEW · Nothing will be saved or emailed. <a href="/dashboard/admin?tab=launch">Exit preview ↗</a></div>;
}
