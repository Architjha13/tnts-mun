import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { url, key, ready, cookieOptions } from "./env";
import { roles, type Role } from "./model";
export async function database() {
  const jar = await cookies();
  return createServerClient(url, key, {
    cookieOptions,
    cookies: {
      getAll: () => jar.getAll(),
      setAll(updates) {
        try {
          for (const { name, value, options } of updates)
            jar.set(name, value, options);
        } catch {
          /* Read-only Server Component. The proxy refreshes cookies before rendering. */
        }
      },
    },
  });
}
export type Profile = {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  committee_id: string | null;
};
export const account = cache(async () => {
  if (!ready) return null;
  const db = await database();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) return null;
  const { data, error: profileError } = await db
    .from("profiles")
    .select("id,email,full_name,role,committee_id")
    .eq("id", user.id)
    .single<Profile>();
  if (profileError || !data || !roles.includes(data.role))
    throw Error("Account unavailable");
  return { db, profile: data };
});
export async function requireAccount() {
  const session = await account();
  if (!session) redirect("/login");
  return session;
}
export type DB = Awaited<ReturnType<typeof database>>;
export function checked<T>({
  data,
  error,
}: {
  data: T | null;
  error: unknown;
}): T {
  if (error || data === null) throw Error("Conference data unavailable");
  return data;
}
// Request smaller pages and advance by the number returned, including when the API sets a lower cap.
export async function collect<T>(
  fetchPage: (
    start: number,
    end: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown; count: number | null }>,
) {
  const rows: T[] = [];
  do {
    const result = await fetchPage(rows.length, rows.length + 249);
    const page = checked(result);
    rows.push(...page);
    if (page.length === 0 || rows.length >= (result.count ?? Infinity))
      return rows;
  } while (true);
}
