// Paste-a-link embeds. The platform serves the post (and its creator credit); we store only the URL.
// Pure functions so they run on server and client and are unit-tested.
export type EmbedProvider = "pinterest" | "pinterest-board" | "instagram" | "facebook" | "tiktok" | "youtube";
export type Embed = { provider: EmbedProvider; url: string; src: string | null; label: string; aspect: "portrait" | "video" | "square" };

export const PROVIDER_NAME: Record<EmbedProvider, string> = {
  pinterest: "Pinterest", "pinterest-board": "Pinterest", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube",
};

export function parseEmbed(raw: string): Embed | { error: string } {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return { error: "That doesn't look like a link. Copy it from the share button and paste it here." };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return { error: "That doesn't look like a web link." };
  const host = u.hostname.replace(/^(www|m)\./, "").toLowerCase();
  const parts = u.pathname.split("/").filter(Boolean);
  const clean = `https://${u.hostname}${u.pathname}`;

  if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com" || host === "music.youtube.com") {
    const id = host === "youtu.be" ? parts[0] : parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live" ? parts[1] : u.searchParams.get("v");
    if (!id || !/^[\w-]{11}$/.test(id)) return { error: "Open the video on YouTube and copy its link." };
    return { provider: "youtube", url: `https://www.youtube.com/watch?v=${id}`, src: `https://www.youtube-nocookie.com/embed/${id}`, label: "YouTube video", aspect: parts[0] === "shorts" ? "portrait" : "video" };
  }
  if (host === "instagram.com") {
    const i = parts.findIndex((p) => p === "p" || p === "reel" || p === "tv");
    const code = i >= 0 ? parts[i + 1] : undefined;
    if (!code || !/^[\w-]+$/.test(code)) return { error: "Open the Instagram post and copy its link (it has /p/ or /reel/ in it)." };
    const kind = parts[i] === "reel" ? "reel" : "p";
    return { provider: "instagram", url: `https://www.instagram.com/${kind}/${code}/`, src: `https://www.instagram.com/${kind}/${code}/embed/`, label: kind === "reel" ? "Instagram reel" : "Instagram post", aspect: "portrait" };
  }
  if (host === "tiktok.com") {
    const i = parts.indexOf("video");
    const id = i >= 0 ? parts[i + 1] : undefined;
    if (!id || !/^\d{8,25}$/.test(id)) return { error: "Open the TikTok video in a browser and copy the full link (short vm.tiktok.com links don't work here)." };
    return { provider: "tiktok", url: clean, src: `https://www.tiktok.com/player/v1/${id}`, label: "TikTok video", aspect: "portrait" };
  }
  if (host === "pin.it") return { error: "Short pin.it links don't work here. Open the pin and copy the link from your browser." };
  if (/(^|\.)pinterest\.[a-z.]+$/.test(host)) {
    if (parts[0] === "pin" && parts[1] && /^\d+$/.test(parts[1])) {
      return { provider: "pinterest", url: `https://www.pinterest.com/pin/${parts[1]}/`, src: `https://assets.pinterest.com/ext/embed.html?id=${parts[1]}`, label: "Pinterest pin", aspect: "portrait" };
    }
    if (parts.length === 2 && /^[\w.-]+$/.test(parts[0]) && /^[\w%.-]+$/.test(parts[1])) {
      // Boards render through Pinterest's own widget script (no iframe URL).
      return { provider: "pinterest-board", url: `https://www.pinterest.com/${parts[0]}/${parts[1]}/`, src: null, label: "Pinterest board", aspect: "square" };
    }
    return { error: "Paste a link to a single pin or to a board." };
  }
  if (host === "facebook.com" || host === "fb.watch") {
    if (host === "fb.watch") return { error: "Open the video on Facebook and copy the full link." };
    const isVideo = parts.includes("videos") || parts[0] === "watch" || parts[0] === "reel";
    return { provider: "facebook", url: u.toString(), src: `https://www.facebook.com/plugins/${isVideo ? "video" : "post"}.php?href=${encodeURIComponent(u.toString())}&show_text=true&width=500`, label: isVideo ? "Facebook video" : "Facebook post", aspect: isVideo ? "video" : "portrait" };
  }
  return { error: "We can show links from Pinterest, Instagram, TikTok, YouTube and Facebook. For anything else, save it as a note." };
}
