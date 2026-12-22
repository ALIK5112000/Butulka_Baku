// klip-secim.js
(function () {
  const FAV_KEY = 'klip_fav_tracks_v1';
  const RECENT_KEY = 'klip_recent_tracks_v1';

  let overlayEl = null;
  let listEl = null;
  let inputEl = null;
  let statusEl = null;
  let tab = 'popular';
  let currentVideoId = null;
  let popularTracks = [];
  let searchResults = [];
  let onSelectCallback = null;

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function readStorage(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore storage errors
    }
  }

  function getFavs() {
    return readStorage(FAV_KEY);
  }

  function getRecent() {
    return readStorage(RECENT_KEY);
  }

  function toggleFav(track) {
    const favs = getFavs();
    const exists = favs.some((t) => t.videoId === track.videoId);
    const next = exists
      ? favs.filter((t) => t.videoId !== track.videoId)
      : [track, ...favs].slice(0, 40);
    writeStorage(FAV_KEY, next);
    renderList();
  }

  function saveRecent(track) {
    const recent = getRecent();
    const next = [
      track,
      ...recent.filter((t) => t.videoId !== track.videoId),
    ].slice(0, 20);
    writeStorage(RECENT_KEY, next);
  }

  function injectStyles() {
    if (document.getElementById('klip-secim-style')) return;
    const style = document.createElement('style');
    style.id = 'klip-secim-style';
    style.textContent = `
      .klip-modal-bg {
        position: fixed; inset: 0; z-index: 9990;
        background: rgba(0, 0, 0, 0.55);
        display: none; align-items: flex-end; justify-content: center;
      }
      .klip-modal-bg.open { display: flex; }
      .klip-modal {
        width: 100%; max-width: 460px; max-height: 78vh;
        background: #fff; border-radius: 20px 20px 0 0;
        display: flex; flex-direction: column; overflow: hidden;
        font-family: system-ui, -apple-system, sans-serif;
        box-shadow: 0 -10px 35px rgba(0, 0, 0, 0.28);
      }
      .klip-modal-head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 12px 14px; border-bottom: 1px solid #e5e7eb;
        font-weight: 700; color: #111827; font-size: 15px;
      }
      .klip-close-btn {
        width: 30px; height: 30px; border: 0; border-radius: 50%;
        background: #f3f4f6; color: #374151; font-size: 18px; cursor: pointer;
      }
      .klip-search-form {
        display: flex; gap: 6px; padding: 10px 12px; border-bottom: 1px solid #f1f5f9;
      }
      .klip-search-input {
        flex: 1; padding: 9px 12px; border: 1px solid #cbd5e1;
        border-radius: 999px; font-size: 14px; outline: none;
      }
      .klip-search-btn {
        padding: 0 14px; border: 0; border-radius: 999px;
        background: #ef4444; color: #fff; font-weight: 600; cursor: pointer;
      }
      .klip-tabs {
        display: grid; grid-template-columns: repeat(4, 1fr);
        gap: 4px; padding: 8px 12px; background: #f8fafc;
      }
      .klip-tab {
        padding: 7px 4px; border: 0; border-radius: 10px;
        background: transparent; color: #475569; font-size: 12px; font-weight: 600;
        cursor: pointer;
      }
      .klip-tab.active { background: #2563eb; color: #fff; }
      .klip-status {
        padding: 8px 14px; font-size: 12px; color: #64748b; text-align: center;
      }
      .klip-list {
        flex: 1; overflow-y: auto; padding: 6px 10px 14px;
        display: flex; flex-direction: column; gap: 6px;
      }
      .klip-item {
        display: flex; align-items: center; gap: 10px;
        padding: 7px; border-radius: 12px; border: 1px solid #e2e8f0;
        background: #fff; cursor: pointer;
      }
      .klip-item.playing { border-color: #22c55e; background: #f0fdf4; }
      .klip-thumb {
        width: 72px; height: 48px; border-radius: 8px;
        object-fit: cover; flex-shrink: 0; background: #0f172a;
      }
      .klip-meta { flex: 1; min-width: 0; }
      .klip-title {
        font-size: 13px; font-weight: 600; color: #0f172a;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .klip-sub {
        font-size: 11px; color: #64748b; margin-top: 2px;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .klip-fav-btn {
        border: 0; background: transparent; font-size: 18px;
        cursor: pointer; padding: 4px; flex-shrink: 0;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureModal() {
    if (overlayEl) return;
    injectStyles();

    overlayEl = document.createElement('div');
    overlayEl.className = 'klip-modal-bg';
    overlayEl.innerHTML = `
      <div class="klip-modal" role="dialog" aria-label="Musiqi seç">
        <div class="klip-modal-head">
          <span>YouTube Musiqi / Klip</span>
          <button type="button" class="klip-close-btn" aria-label="Bağla">&times;</button>
        </div>
        <form class="klip-search-form">
          <input class="klip-search-input" type="text" placeholder="Mahnı adı və ya YouTube linki yaz..." />
          <button class="klip-search-btn" type="submit">Axtar</button>
        </form>
        <div class="klip-tabs">
          <button type="button" class="klip-tab active" data-tab="popular">Populyar</button>
          <button type="button" class="klip-tab" data-tab="search">Axtar</button>
          <button type="button" class="klip-tab" data-tab="favorites">Sevimli</button>
          <button type="button" class="klip-tab" data-tab="recent">Son</button>
        </div>
        <div class="klip-status"></div>
        <div class="klip-list"></div>
      </div>
    `;

    overlayEl.addEventListener('click', (e) => {
      if (e.target === overlayEl) close();
    });
    overlayEl.querySelector('.klip-close-btn').addEventListener('click', close);

    inputEl = overlayEl.querySelector('.klip-search-input');
    statusEl = overlayEl.querySelector('.klip-status');
    listEl = overlayEl.querySelector('.klip-list');

    overlayEl.querySelector('.klip-search-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = inputEl.value.trim();
      if (q.length < 2) {
        statusEl.textContent = 'Axtarış üçün ən azı 2 hərf və ya YouTube linki yazın.';
        return;
      }
      setTab('search');
      statusEl.textContent = 'Axtarılır...';
      listEl.innerHTML = '';
      try {
        searchResults = window.KlipAxtaris
          ? await window.KlipAxtaris.search(q)
          : [];
        renderList();
      } catch {
        searchResults = [];
        statusEl.textContent = 'Axtarış zamanı xəta baş verdi.';
      }
    });

    overlayEl.querySelectorAll('.klip-tab').forEach((btn) => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
    });

    document.body.appendChild(overlayEl);
  }

  function setTab(nextTab) {
    tab = nextTab;
    if (!overlayEl) return;
    overlayEl.querySelectorAll('.klip-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    renderList();
  }

  function getActiveTracks() {
    if (tab === 'favorites') return getFavs();
    if (tab === 'recent') return getRecent();
    if (tab === 'search') return searchResults;
    return popularTracks;
  }

  function renderList() {
    if (!listEl || !statusEl) return;
    const tracks = getActiveTracks();
    const favIds = new Set(getFavs().map((t) => t.videoId));

    if (!tracks.length) {
      statusEl.textContent =
        tab === 'search'
          ? 'Mahnı tapılmadı. Adı dəqiq yazın və ya YouTube linki yapışdırın.'
          : tab === 'favorites'
          ? 'Hələ sevimli mahnı yoxdur.'
          : tab === 'recent'
          ? 'Hələ dinlənilən mahnı yoxdur.'
          : 'Axtarışa mahnı adı və ya YouTube linki yazın.';
      listEl.innerHTML = '';
      return;
    }

    statusEl.textContent = '';
    listEl.innerHTML = tracks
      .map((t) => {
        const isFav = favIds.has(t.videoId);
        const isPlaying = currentVideoId === t.videoId;
        return `
          <div class="klip-item ${isPlaying ? 'playing' : ''}" data-vid="${escapeHtml(t.videoId)}">
            <img class="klip-thumb" src="${escapeHtml(t.thumbnailUrl)}" alt="" loading="lazy" />
            <div class="klip-meta">
              <div class="klip-title">${escapeHtml(t.title)}</div>
              <div class="klip-sub">${escapeHtml(t.author)} · ${escapeHtml(t.duration || '03:00')}</div>
            </div>
            <button type="button" class="klip-fav-btn" data-fav="${escapeHtml(t.videoId)}" aria-label="Sevimli">
              ${isFav ? '❤️' : '🤍'}
            </button>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('.klip-item').forEach((row) => {
      const vid = row.dataset.vid;
      const track = tracks.find((t) => t.videoId === vid);
      if (!track) return;

      row.addEventListener('click', (e) => {
        if (e.target.closest('.klip-fav-btn')) return;
        saveRecent(track);
        currentVideoId = track.videoId;
        if (typeof onSelectCallback === 'function') {
          onSelectCallback(track);
        } else if (window.KlipPlayer) {
          window.KlipPlayer.playTrack(track);
        }
        close();
      });

      const favBtn = row.querySelector('.klip-fav-btn');
      if (favBtn) {
        favBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleFav(track);
        });
      }
    });
  }

  async function open(activeVideoId = null) {
    ensureModal();
    currentVideoId = activeVideoId;
    overlayEl.classList.add('open');

    if (!popularTracks.length && window.KlipAxtaris) {
      statusEl.textContent = 'Yüklənir...';
      try {
        popularTracks = await window.KlipAxtaris.getPopular();
      } catch {
        popularTracks = [];
      }
    }
    renderList();
  }

  function close() {
    if (overlayEl) overlayEl.classList.remove('open');
  }

  function init(options = {}) {
    if (typeof options.onSelect === 'function') {
      onSelectCallback = options.onSelect;
    }
    ensureModal();
  }

  window.KlipSecim = {
    init,
    open,
    close,
  };
})();
