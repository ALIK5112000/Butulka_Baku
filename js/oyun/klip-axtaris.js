// klip-axtaris.js
(function () {
  const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

  const config = {
    // 1) İstəsən öz YouTube Data API v3 açarını bura yaz (GitHub Pages-də birbaşa işləyir)
    apiKey: '',
    // 2) Və ya backend serverin varsa ünvanını yaz, məsələn: 'https://serverin.com'
    //    (Serverdə /api/youtube/search?q=... və /api/youtube/popular olmalıdır)
    backendUrl: '',
  };

  function isValidVideoId(id) {
    return typeof id === 'string' && YOUTUBE_ID_RE.test(id.trim());
  }

  function extractVideoId(input) {
    if (!input) return null;
    const text = String(input).trim();
    if (isValidVideoId(text)) return text;

    try {
      const url = new URL(text);
      const host = url.hostname.replace(/^www\./, '').toLowerCase();

      if (host === 'youtu.be') {
        const id = url.pathname.split('/').filter(Boolean)[0] || '';
        return isValidVideoId(id) ? id : null;
      }

      if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
        const v = url.searchParams.get('v');
        if (v && isValidVideoId(v)) return v;

        const parts = url.pathname.split('/').filter(Boolean);
        const markerIdx = parts.findIndex((p) =>
          ['embed', 'shorts', 'live', 'v'].includes(p)
        );
        if (markerIdx !== -1 && isValidVideoId(parts[markerIdx + 1])) {
          return parts[markerIdx + 1];
        }
      }
    } catch {
      return null;
    }

    return null;
  }

  function parseIsoDuration(iso) {
    const m = String(iso || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
    if (!m) return { duration: '03:00', durationSec: 180 };
    const h = Number(m[1] || 0);
    const min = Number(m[2] || 0);
    const sec = Number(m[3] || 0);
    const total = h * 3600 + min * 60 + sec;
    const pad = (n) => String(n).padStart(2, '0');
    const duration =
      h > 0 ? `${h}:${pad(min)}:${pad(sec)}` : `${pad(min)}:${pad(sec)}`;
    return { duration, durationSec: total };
  }

  // API açarı olmadan birbaşa YouTube linki / ID-si ilə klip məlumatı alır
  async function resolveTrackFromUrl(urlOrId) {
    const videoId = extractVideoId(urlOrId);
    if (!videoId) return null;

    const fallback = {
      videoId,
      title: 'YouTube Klip',
      author: 'YouTube',
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      duration: '03:30',
      durationSec: 210,
    };

    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&format=json`;
      const res = await fetch(oembedUrl);
      if (!res.ok) return fallback;
      const data = await res.json();
      return {
        videoId,
        title: String(data.title || fallback.title).slice(0, 120),
        author: String(data.author_name || 'YouTube').slice(0, 60),
        thumbnailUrl:
          data.thumbnail_url || fallback.thumbnailUrl,
        duration: fallback.duration,
        durationSec: fallback.durationSec,
      };
    } catch {
      return fallback;
    }
  }

  async function searchWithApiKey(query, limit) {
    const searchUrl =
      `https://www.googleapis.com/youtube/v3/search` +
      `?part=snippet&type=video&videoEmbeddable=true&maxResults=${limit}` +
      `&q=${encodeURIComponent(query)}&key=${encodeURIComponent(config.apiKey)}`;

    const res = await fetch(searchUrl);
    if (!res.ok) throw new Error(`YouTube API xətası: ${res.status}`);
    const data = await res.json();
    const items = (data.items || []).filter(
      (it) => it.id && isValidVideoId(it.id.videoId)
    );
    if (!items.length) return [];

    const ids = items.map((it) => it.id.videoId).join(',');
    const detailsUrl =
      `https://www.googleapis.com/youtube/v3/videos` +
      `?part=contentDetails&id=${encodeURIComponent(ids)}` +
      `&key=${encodeURIComponent(config.apiKey)}`;

    const durationMap = {};
    try {
      const dRes = await fetch(detailsUrl);
      if (dRes.ok) {
        const dData = await dRes.json();
        (dData.items || []).forEach((d) => {
          if (d.id && d.contentDetails && d.contentDetails.duration) {
            durationMap[d.id] = d.contentDetails.duration;
          }
        });
      }
    } catch {
      // ignore duration fetch failure
    }

    return items.map((it) => {
      const videoId = it.id.videoId;
      const snippet = it.snippet || {};
      const { duration, durationSec } = parseIsoDuration(
        durationMap[videoId] || 'PT3M00S'
      );
      const thumbs = snippet.thumbnails || {};
      return {
        videoId,
        title: String(snippet.title || 'YouTube Video').slice(0, 120),
        author: String(snippet.channelTitle || 'YouTube').slice(0, 60),
        thumbnailUrl:
          (thumbs.high && thumbs.high.url) ||
          (thumbs.medium && thumbs.medium.url) ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration,
        durationSec,
      };
    });
  }

  async function search(query, limit = 14) {
    const q = String(query || '').trim();
    if (q.length < 2) return [];

    // İstifadəçi birbaşa YouTube linki və ya video ID yazıbsa
    const directTrack = await resolveTrackFromUrl(q);
    if (directTrack) return [directTrack];

    if (config.backendUrl) {
      const base = config.backendUrl.replace(/\/$/, '');
      const res = await fetch(
        `${base}/api/youtube/search?q=${encodeURIComponent(q)}`
      );
      if (res.ok) {
        const data = await res.json();
        return Array.isArray(data.tracks) ? data.tracks : [];
      }
    }

    if (config.apiKey) {
      return searchWithApiKey(q, limit);
    }

    return [];
  }

  async function getPopular() {
    if (config.backendUrl) {
      try {
        const base = config.backendUrl.replace(/\/$/, '');
        const res = await fetch(`${base}/api/youtube/popular`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.tracks)) return data.tracks;
        }
      } catch {
        // fallback below
      }
    }

    if (config.apiKey) {
      try {
        return await searchWithApiKey('Yeni Azərbaycan mahnıları', 14);
      } catch {
        return [];
      }
    }

    return [];
  }

  function setConfig(options) {
    if (!options || typeof options !== 'object') return;
    if (typeof options.apiKey === 'string') config.apiKey = options.apiKey.trim();
    if (typeof options.backendUrl === 'string') {
      config.backendUrl = options.backendUrl.trim();
    }
  }

  window.KlipAxtaris = {
    setConfig,
    isValidVideoId,
    extractVideoId,
    resolveTrackFromUrl,
    search,
    getPopular,
  };
})();
