import type { DB } from "./db";
import type { Role } from "./model";
import type { readChallenge } from "./redirects";

type Challenge = NonNullable<ReturnType<typeof readChallenge>>;

// Identity comes exclusively from Supabase's response. URL parameters cannot
// supply the profile ID, destination or role.
export async function completeConfirmation(
  db: DB,
  challenge: Challenge,
  recovery: boolean,
  allowed: readonly Role[],
): Promise<string | null> {
  const { data, error } =
    challenge.code !== undefined
      ? await db.auth.exchangeCodeForSession(challenge.code)
      : await db.auth.verifyOtp({
          token_hash: challenge.token_hash,
          type: challenge.type,
        });
  if (error || !data.session || !data.user) return null;
  if (recovery) return "/reset-password";
  const { data: profile, error: lookupError } = await db
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();
  if (lookupError || !profile || !allowed.includes(profile.role))
    return "/auth/link-expired?flow=profile";
  return "/dashboard/" + profile.role;
}
