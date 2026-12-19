import { Brand } from "../../brand";
export const metadata = {
  title: "Email link unavailable",
  robots: { index: false, follow: false },
};
export default async function LinkExpired({
  searchParams,
}: {
  searchParams: Promise<{ flow?: string }>;
}) {
  const { flow } = await searchParams;
  const reset = flow === "recovery";
  return (
    <div className="auth">
      <section className="panel authPanel">
        <Brand />
        {flow === "profile" ? (
          <>
            <h1>Account verified</h1>
            <p>
              Your dashboard is taking longer to load. Try again in a moment.
            </p>
            <a className="btn" href="/dashboard">
              Retry dashboard
            </a>
          </>
        ) : (
          <>
            <h1>This link is no longer valid</h1>
            <p>
              Open the newest email in the browser where you started. The link
              may have expired or already been used.
            </p>
            <a className="btn" href={reset ? "/forgot-password" : "/login"}>
              {reset ? "Request a new link" : "Go to login"}
            </a>
            <div className="formFoot">
              <a href={reset ? "/login" : "/registration"} className="textLink">
                {reset ? "Back to login" : "Registration status"}
              </a>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
