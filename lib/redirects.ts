// Only a configured public HTTPS origin may receive email action links.
// Never derive the destination from Host, a query parameter or a local development URL.
export const canonicalOrigin = "https://tnts-mun.vercel.app";
export function publicOrigin(candidate?: string) {
  try {
    const u = new URL(candidate?.trim() || canonicalOrigin);
    if (
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash &&
      /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname) &&
      !/(?:^|\.)(localhost|local|internal|test|invalid)$/i.test(u.hostname)
    ) {
      return u.origin;
    }
  } catch {
    /* Fall back to TNTS production even when the variable is malformed. */
  }
  return canonicalOrigin;
}
export const emailOrigin = publicOrigin(process.env.NEXT_PUBLIC_SITE_URL);
export function emailRedirect(recovery = false) {
  return new URL(recovery ? "/auth/recovery" : "/auth/callback", emailOrigin)
    .href;
}

export function readChallenge(params: URLSearchParams, recovery: boolean) {
  if (
    params.has("error") ||
    params.has("error_code") ||
    params.getAll("code").length > 1 ||
    params.getAll("token_hash").length > 1 ||
    params.getAll("type").length > 1
  )
    return null;
  const code = params.get("code"),
    hash = params.get("token_hash"),
    type = params.get("type");
  if (
    code &&
    !params.has("token_hash") &&
    /^[a-zA-Z0-9._~-]{1,1024}$/.test(code)
  )
    return { code };
  if (hash && !params.has("code") && /^[\w-]{20,256}$/.test(hash)) {
    if (recovery && type === "recovery") return { token_hash: hash, type };
    if (!recovery && (type === "email" || type === "signup"))
      return { token_hash: hash, type };
  }
  return null;
}
