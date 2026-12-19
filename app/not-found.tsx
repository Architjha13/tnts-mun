export const metadata = { title: "Page not found" };
export default function Missing() {
  return (
    <div className="wrap message">
      <div className="kicker">404</div>
      <h1>Page not found</h1>
      <p>This link may have changed.</p>
      <a href="/" className="btn">
        Return home
      </a>
    </div>
  );
}
