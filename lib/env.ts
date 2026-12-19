export const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
export const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || "";
export const ready =
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) &&
  /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
export const cookieOptions = {
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
