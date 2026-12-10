// js/oyun/klip-axtaris.js
import { YT_API_KEY, YT_REGION, KLIP_MAKS_SANIYE } from "../core/config.js";

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.moomoo.me"
];

export async function youtubeKlipAxtar(sorğu) {
  const q = String(sorğu || "").trim();
  if (!q) return [];

  if (YT_API_KEY) {
    try {
      const u = new URL("https://www.googleapis.com/youtube/v3/search");
      u.searchParams.set("part", "snippet");
      u.searchParams.set("type", "video");
      u.searchParams.set("videoEmbeddable", "true");
      u.searchParams.set("maxResults", "16");
      u.searchParams.set("regionCode", YT_REGION || "AZ");
      u.searchParams.set("q", q);
      u.searchParams.set("key", YT_API_KEY);

      const res = await fetch(u.toString());
      if (res.ok) {
        const json = await res.json();
        const items = Array.isArray(json.items) ? json.items : [];
        const list = items
          .map((it) => ({
            id: it?.id?.videoId || "",
            title: it?.snippet?.title || "Musiqi",
            channel: it?.snippet?.channelTitle || "",
            duration: 0
          }))
          .filter((x) => x.id);
        if (list.length) return list;
      }
    } catch {}
  }

  for (const base of PIPED_INSTANCES) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 4500);
      const url = `${base}/search?q=${encodeURIComponent(q)}&filter=videos`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(t);
      if (!res.ok) continue;
      const data = await res.json();
      const items = Array.isArray(data?.items) ? data.items : [];
      const list = items
        .map((it) => {
          const rawUrl = String(it?.url || "");
          const match =
            rawUrl.match(/[?&]v=([^&]+)/) ||
            rawUrl.match(/\/watch\?v=([^&]+)/) ||
            rawUrl.match(/\/vi\/([^/]+)/);
          const id = it?.id || (match ? match[1] : "");
          const dur = Number(it?.duration || 0);
          return {
            id,
            title: String(it?.title || "Musiqi"),
            channel: String(it?.uploaderName || ""),
            duration: Number.isFinite(dur) ? dur : 0
          };
        })
        .filter((x) => x.id && (!x.duration || x.duration <= KLIP_MAKS_SANIYE));
      if (list.length) return list;
    } catch {}
  }

  return [];
}

window.ButulkaKlipAxtaris = { axtar: youtubeKlipAxtar };
