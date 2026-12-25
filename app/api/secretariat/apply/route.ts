import { submit } from "@/src/lib/intake";

export const runtime = "nodejs";
export const maxDuration = 60;
export function POST(req: Request) {
  return submit(req, "receipt");
}
