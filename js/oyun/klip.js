// klip.js
(function () {
  let ytApiPromise = null;
  let player = null;
  let playerReady = false;
  let currentVideoKey = '';
  let currentMusic = null;
  let volume = 0.7;
  let lastNonZeroVolume = 0.7;
  let isPaused = false;
  let expanded = false;
  let hidden = false;
  let serverTimeOffsetMs = 0;

  let widgetEl = null;
  let mountWrapEl = null;
  let overlayBtnEl = null;
  let avatarEl = null;
  let titleEl = null;
  let subEl = null;
  let volInputEl = null;
  let muteBtnEl = null;
  let expandBtnEl = null;

  let callbacks = {
    onSearchClick: null,
    onPublish: null,
    onStop: null,
  };

  function loadYouTubeIframeApi() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (ytApiPromise) return ytApiPromise;

    ytApiPromise = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prev === 'function') prev();
        resolve();
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        document.head.appendChild(script);
      }
    });
    return ytApiPromise;
  }

  function injectStyles() {
    if (document.getElementById('klip-player-style')) return;
    const style = document.createElement('style');
    style.id = 'klip-player-style';
    style.textContent = `
      .klip-widget {
        position: fixed; right: 0; bottom: 68px; z-index: 900;
        width: 222px; background: rgba(255,255,255,0.97);
        border: 1px solid #e2e8f0; border-right: 0;
        border-radius: 22px 0 0 22px;
        padding: 7px 6px 6px 8px;
        box-shadow: 0 4px 18px rgba(0,0,0,0.2);
        font-family: system-ui, -apple-system, sans-serif;
        display: none;
      }
      .klip-widget.visible { display: block; }
      .klip-widget.expanded {
        left: 12px; right: 12px; bottom: 76px; width: auto;
        max-width: 400px; margin: 0 auto;
        border-radius: 20px; border: 1px solid #e2e8f0; padding: 10px;
      }
      .klip-widget.hidden-offscreen {
        display: block; left: -9999px; right: auto; top: 0; bottom: auto;
        width: 180px; opacity: 0; pointer-events: none;
      }
      .klip-row { display: flex; align-items: center; gap: 6px; }
      .klip-widget.expanded .klip-row { flex-direction: column; align-items: stretch; gap: 8px; }
      .klip-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
      .klip-avatar {
        width: 42px; height: 42px; border-radius: 50%; border: 2px solid #e2e8f0;
        object-fit: cover; background: #0f172a; cursor: pointer; flex-shrink: 0;
      }
      .klip-info { display: none; flex: 1; min-width: 0; }
      .klip-widget.expanded .klip-info { display: block; }
      .klip-info-title {
        font-size: 12px; font-weight: 700; color: #0f172a;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .klip-info-sub { font-size: 10px; color: #64748b; }
      .klip-video-box {
        position: relative; flex: 1; height: 60px;
        border-radius: 8px; overflow: hidden; background: #000;
      }
      .klip-widget.expanded .klip-video-box { flex: none; width: 100%; aspect-ratio: 16 / 9; height: auto; }
      .klip-video-mount { width: 100%; height: 100%; }
      .klip-overlay-btn {
        position: absolute; inset: 0; z-index: 2;
        border: 0; background: rgba(0,0,0,0.18); color: #fff;
        font-size: 18px; font-weight: 700; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        text-align: center; padding: 6px;
      }
      .klip-controls {
        margin-top: 6px; display: flex; align-items: center; gap: 6px;
      }
      .klip-ctrl-btn {
        border: 0; background: transparent; color: #475569;
        font-size: 14px; cursor: pointer; padding: 2px 4px;
      }
      .klip-vol { flex: 1; height: 4px; cursor: pointer; }
    `;
    document.head.appendChild(style);
  }

  function ensureWidget() {
    if (widgetEl) return;
    injectStyles();

    widgetEl = document.createElement('div');
    widgetEl.className = 'klip-widget';
    widgetEl.innerHTML = `
      <div class="klip-row">
        <div class="klip-head">
          <img class="klip-avatar" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" alt="DJ" title="Mahnı seç" />
          <div class="klip-info">
            <div class="klip-info-title"></div>
            <div class="klip-info-sub"></div>
          </div>
        </div>
        <div class="klip-video-box">
          <div class="klip-video-mount"></div>
          <button type="button" class="klip-overlay-btn" aria-label="Oynat/Dayandır">❚❚</button>
        </div>
      </div>
      <div class="klip-controls">
        <button type="button" class="klip-ctrl-btn klip-expand" title="Böyüt / Kiçilt">⛶</button>
        <button type="button" class="klip-ctrl-btn klip-mute" title="Səs">🔊</button>
        <input type="range" class="klip-vol" min="0" max="1" step="0.05" value="${volume}" />
        <button type="button" class="klip-ctrl-btn klip-stop" title="Dayandır">✕</button>
      </div>
    `;

    mountWrapEl = widgetEl.querySelector('.klip-video-mount');
    overlayBtnEl = widgetEl.querySelector('.klip-overlay-btn');
    avatarEl = widgetEl.querySelector('.klip-avatar');
    titleEl = widgetEl.querySelector('.klip-info-title');
    subEl = widgetEl.querySelector('.klip-info-sub');
    volInputEl = widgetEl.querySelector('.klip-vol');
    muteBtnEl = widgetEl.querySelector('.klip-mute');
    expandBtnEl = widgetEl.querySelector('.klip-expand');

    avatarEl.addEventListener('click', () => {
      if (typeof callbacks.onSearchClick === 'function') {
        callbacks.onSearchClick();
      } else if (window.KlipSecim) {
        window.KlipSecim.open(currentMusic ? currentMusic.track.videoId : null);
      }
    });

    overlayBtnEl.addEventListener('click', () => {
      if (overlayBtnEl.dataset.mode === 'error') {
        if (window.KlipSecim) {
          window.KlipSecim.open(currentMusic ? currentMusic.track.videoId : null);
        }
        return;
      }
      if (overlayBtnEl.dataset.mode === 'tap') {
        manualPlay();
        return;
      }
      togglePlayPause();
    });

    expandBtnEl.addEventListener('click', () => {
      expanded = !expanded;
      updateWidgetClasses();
    });

    muteBtnEl.addEventListener('click', toggleMute);
    volInputEl.addEventListener('input', (e) => setVolume(Number(e.target.value)));
    widgetEl.querySelector('.klip-stop').addEventListener('click', () => stop(true));

    document.body.appendChild(widgetEl);
  }

  function updateWidgetClasses() {
    if (!widgetEl) return;
    widgetEl.classList.toggle('visible', Boolean(currentMusic) && !hidden);
    widgetEl.classList.toggle('expanded', Boolean(currentMusic) && expanded && !hidden);
    widgetEl.classList.toggle('hidden-offscreen', Boolean(currentMusic) && hidden);
  }

  function getElapsedSeconds() {
    if (!currentMusic) return 0;
    const now = Date.now() + serverTimeOffsetMs;
    const elapsed = Math.max(0, Math.floor((now - Number(currentMusic.startedAt || now)) / 1000));
    const dur = currentMusic.track && Number(currentMusic.track.durationSec || 0);
    return dur > 0 && elapsed >= dur ? 0 : elapsed;
  }

  function applyVolumeToPlayer() {
    if (muteBtnEl) muteBtnEl.textContent = volume > 0 ? '🔊' : '🔇';
    if (volInputEl) volInputEl.value = String(volume);
    if (!player || !playerReady) return;
    try {
      if (volume <= 0) {
        player.mute();
      } else {
        player.unMute();
        player.setVolume(Math.round(volume * 100));
      }
    } catch {
      // ignore
    }
  }

  function setVolume(next) {
    volume = Math.max(0, Math.min(1, Number.isFinite(next) ? next : 0.7));
    if (volume > 0) lastNonZeroVolume = volume;
    applyVolumeToPlayer();
  }

  function toggleMute() {
    if (volume > 0) {
      lastNonZeroVolume = volume;
      setVolume(0);
    } else {
      setVolume(lastNonZeroVolume || 0.7);
    }
  }

  function setOverlay(mode, text) {
    if (!overlayBtnEl) return;
    overlayBtnEl.dataset.mode = mode;
    overlayBtnEl.textContent = text;
    overlayBtnEl.style.fontSize = mode === 'error' ? '10px' : '18px';
    overlayBtnEl.style.background =
      mode === 'error'
        ? 'rgba(0,0,0,0.82)'
        : mode === 'tap'
        ? 'rgba(0,0,0,0.45)'
        : 'rgba(0,0,0,0.12)';
  }

  function manualPlay() {
    if (!player || !playerReady) return;
    try {
      player.seekTo(getElapsedSeconds(), true);
      if (volume <= 0) setVolume(0.7);
      applyVolumeToPlayer();
      player.playVideo();
      isPaused = false;
      setOverlay('play', '❚❚');
    } catch {
      // ignore
    }
  }

  function togglePlayPause() {
    if (!player || !playerReady) return;
    try {
      if (isPaused) {
        player.playVideo();
        isPaused = false;
        setOverlay('play', '❚❚');
      } else {
        player.pauseVideo();
        isPaused = true;
        setOverlay('play', '▶');
      }
    } catch {
      // ignore
    }
  }

  function destroyPlayer() {
    playerReady = false;
    currentVideoKey = '';
    try {
      if (player) player.destroy();
    } catch {
      // ignore
    }
    player = null;
    if (mountWrapEl) mountWrapEl.innerHTML = '';
  }

  function setRoomMusic(musicState) {
    ensureWidget();
    currentMusic = musicState || null;

    if (!currentMusic || !currentMusic.track || !currentMusic.track.videoId) {
      expanded = false;
      isPaused = false;
      destroyPlayer();
      updateWidgetClasses();
      return;
    }

    if (currentMusic.startedByAvatar) {
      avatarEl.src = currentMusic.startedByAvatar;
    }
    titleEl.textContent = currentMusic.track.title || 'YouTube Klip';
    subEl.textContent = `${currentMusic.startedByNickname || 'Oyunçu'} qoşdu · YouTube`;
    updateWidgetClasses();

    const videoKey = `${currentMusic.track.videoId}::${currentMusic.startedAt}`;

    loadYouTubeIframeApi().then(() => {
      if (!currentMusic || !window.YT || !window.YT.Player) return;
      const startSec = getElapsedSeconds();

      if (player && playerReady) {
        if (currentVideoKey !== videoKey) {
          currentVideoKey = videoKey;
          isPaused = false;
          setOverlay('play', '❚❚');
          player.loadVideoById({
            videoId: currentMusic.track.videoId,
            startSeconds: startSec,
          });
          applyVolumeToPlayer();
          player.playVideo();
        }
        return;
      }

      currentVideoKey = videoKey;
      isPaused = false;
      setOverlay('play', '❚❚');

      const mountEl = document.createElement('div');
      mountWrapEl.innerHTML = '';
      mountWrapEl.appendChild(mountEl);

      player = new window.YT.Player(mountEl, {
        host: 'https://www.youtube-nocookie.com',
        videoId: currentMusic.track.videoId,
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 1,
          controls: 0,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          iv_load_policy: 3,
          start: startSec,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            playerReady = true;
            applyVolumeToPlayer();
            event.target.playVideo();
            setTimeout(() => {
              try {
                if (event.target.getCurrentTime() < 0.2 && startSec === 0) {
                  setOverlay('tap', '▶');
                }
              } catch {
                // ignore
              }
            }, 1400);
          },
          onStateChange: (event) => {
            if (event.data === 1) {
              isPaused = false;
              setOverlay('play', '❚❚');
            } else if (event.data === 2) {
              isPaused = true;
              setOverlay('play', '▶');
            }
          },
          onError: () => {
            setOverlay('error', 'Mahnı tapılmadı, başqa mahnı yaz');
          },
        },
      });
    });
  }

  function playTrack(track, sender = {}) {
    if (!track || !track.videoId) return;
    const musicState = {
      track,
      startedByNickname: sender.nickname || 'Oyunçu',
      startedByAvatar: sender.avatarUrl || '',
      startedAt: Date.now(),
    };
    setRoomMusic(musicState);
    if (typeof callbacks.onPublish === 'function') {
      callbacks.onPublish(musicState);
    }
  }

  function stop(notifyServer = true) {
    setRoomMusic(null);
    if (notifyServer && typeof callbacks.onStop === 'function') {
      callbacks.onStop();
    }
  }

  function setHidden(shouldHide) {
    hidden = Boolean(shouldHide);
    updateWidgetClasses();
  }

  function init(options = {}) {
    callbacks = {
      onSearchClick: options.onSearchClick || null,
      onPublish: options.onPublish || null,
      onStop: options.onStop || null,
    };
    if (typeof options.serverTimeOffsetMs === 'number') {
      serverTimeOffsetMs = options.serverTimeOffsetMs;
    }
    ensureWidget();
  }

  window.KlipPlayer = {
    init,
    setRoomMusic,
    playTrack,
    stop,
    setHidden,
    setVolume,
    getCurrentMusic: () => currentMusic,
  };
})();
