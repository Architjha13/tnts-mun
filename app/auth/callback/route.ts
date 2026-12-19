import { type NextRequest } from "next/server";
import { exchange } from "../exchange";
export function GET(req: NextRequest) {
  return exchange(req, false);
}
