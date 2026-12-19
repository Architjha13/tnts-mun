import { url, key, ready } from "@/lib/env";
export const dynamic = "force-dynamic";
async function probe(head: boolean) {
  let ok = false;
  if (ready)
    try {
      const res = await fetch(new URL("/rest/v1/rpc/health_check", url), {
        headers: { apikey: key, Accept: "application/json" },
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      });
      ok = res.ok && (await res.json()) === 1;
    } catch {}
  return new Response(
    head ? null : JSON.stringify({ status: ok ? "ok" : "unavailable" }),
    {
      status: ok ? 200 : 503,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
export function GET() {
  return probe(false);
}
export function HEAD() {
  return probe(true);
}
