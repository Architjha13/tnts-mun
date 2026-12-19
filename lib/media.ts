function safeUrl(raw?: string) {
  if (!raw) return;
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" && !u.username && !u.password && !u.port)
      return u;
  } catch {}
}
export function embed(raw?: string) {
  const u = safeUrl(raw);
  if (!u) return;
  const host = u.hostname.replace(/^www\./, "");
  const [a, b] = u.pathname.slice(1).split("/");
  if (
    [
      "youtube.com",
      "m.youtube.com",
      "youtube-nocookie.com",
      "youtu.be",
    ].includes(host)
  ) {
    const id =
      host === "youtu.be"
        ? a
        : a === "watch"
          ? u.searchParams.get("v")
          : ["embed", "shorts", "live"].includes(a)
            ? b
            : null;
    if (id && /^[a-zA-Z0-9_-]{11}$/.test(id))
      return "https://www.youtube-nocookie.com/embed/" + id;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = a === "video" ? b : a;
    if (/^\d{5,12}$/.test(id))
      return "https://player.vimeo.com/video/" + id + "?dnt=1";
  }
}
export function communityUrls(invite = process.env.WHATSAPP_COMMUNITY_URL) {
  const wa = safeUrl(invite);
  const active = wa?.hostname === "chat.whatsapp.com" && wa.pathname.length > 1;
  return [
    {
      brand: "instagram",
      label: "Instagram",
      text: "@tnts_mun",
      url: "https://www.instagram.com/tnts_mun?lqvp=ZDNlZDc0MzIxNw==",
    },
    {
      brand: "linkedin",
      label: "LinkedIn",
      text: "The Near Touch Summit",
      url: "https://www.linkedin.com/company/the-near-touch-summit",
    },
    {
      brand: "whatsapp",
      label: "WhatsApp Community",
      text: active ? "Join the conversation" : "Invite link coming soon",
      url: active ? wa.href : null,
    },
  ];
}
