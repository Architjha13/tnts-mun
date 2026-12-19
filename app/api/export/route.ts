import { account } from "@/lib/db";
import { toCsv } from "@/lib/csv";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const scope = new URL(req.url).searchParams.get("scope");
  const secretariat = scope === "secretariat";
  const waitlist = scope === "waitlist";
  if (scope && !secretariat && !waitlist)
    return new Response(null, { status: 400 });
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const session = await account();
    if (session?.profile.role !== "admin")
      return Response.json(
        { error: "Admin access required." },
        { status: 403, headers },
      );
    const { data, error } = await session.db.rpc(
      waitlist
        ? "export_waitlist"
        : secretariat
          ? "export_secretariat_applications"
          : "export_signups",
    );
    if (!error && Array.isArray(data))
      return new Response(toCsv(data, waitlist ? "waitlist" : secretariat), {
        headers: {
          ...headers,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="TNTS-' +
            (waitlist ? "Waitlist-" : secretariat ? "Secretariat-" : "") +
            new Date().toISOString().slice(0, 10) +
            '.csv"',
        },
      });
  } catch {}
  return Response.json(
    { error: "Export unavailable. Please retry." },
    { status: 503, headers },
  );
}
