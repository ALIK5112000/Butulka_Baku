// js/oyun/klip.js
import { rtdb } from "../core/firebase.js";
import { MASA_NOMRESI } from "../core/config.js";
import { ref, set, onValue, off } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

(function initKlipPleyer() {
  if (window.__butulkaKlipPleyerQuruldu) return;
  window.__butulkaKlipPleyerQuruldu = true;

  const kart = document.getElementById("klipKart");
  const oynaticiQutu = document.getElementById("klipOynatici");
  const dokunus = document.getElementById("klipDokunus");
  const oynaBtn = document.getElementById("kkOyna");
  const geriBtn = document.getElementById("kkGeri");
  const iraliBtn = document.getElementById("kkIrali");
  const seekInput = document.getElementById("kkSeek");
  const vaxtEl = document.getElementById("kkVaxt");
  const muddetEl = document.getElementById("kkMuddet");
  const olcuBtn = document.getElementById("klipOlcuBtn");
  const sesBtn = document.getElementById("klipSesBtn");
  const sesInput = document.getElementById("klipSes");
  const avatarImg = document.getElementById("klipAvatar");
  const avatarQutu = document.getElementById("klipAvatarQutu");
  const halqaDolu = document.getElementById("klipHalqaDolu");
  const mesajlarEl = document.getElementById("mesajlar");
  const chatYeriEl = document.getElementById("chatYeri");

  if (!kart || !oynaticiQutu) return;

  const HALQA_UZUNLUQ = 207.35;
  let ytPlayer = null;
  let ytApiHazir = false;
  let gozleyenEmr = null;

  let aktivKlip = null;
  let aktivQosan = null;
  let aktivHedef = null;
  let aktivYazId = "";
  let cariVaxt = 0;
  let umumiMuddet = 0;
  let oynayir = false;
  let sayacTimer = null;
  let masaYoxlaTimer = null;
  let olcuHal = 0;
  let sonYazilanId = "";
  let sonBildirisYazId = "";
  let dinlenenMasaRef = null;
  let dinlenenMasaYolu = "";
  let sonBaslatmaVaxti = 0;

  function cariMasaKodu() {
    const urlMasa = new URLSearchParams(location.search).get("masa");
    const domMasa = document.getElementById("masaNo")?.textContent?.trim();
    return String(urlMasa || domMasa || MASA_NOMRESI || "511").trim();
  }

  function formatSan(s) {
    const n = Math.max(0, Math.floor(Number(s) || 0));
    return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
  }

  function halqaYenile() {
    if (!halqaDolu) return;
    const nisbet = umumiMuddet > 0 ? Math.min(1, cariVaxt / umumiMuddet) : 0;
    halqaDolu.style.strokeDasharray = String(HALQA_UZUNLUQ);
    halqaDolu.style.strokeDashoffset = String(HALQA_UZUNLUQ * (1 - nisbet));
  }

  function vaxtUIYenile() {
    if (vaxtEl) vaxtEl.textContent = formatSan(cariVaxt);
    if (muddetEl) muddetEl.textContent = formatSan(umumiMuddet);
    if (seekInput && umumiMuddet > 0) {
      const faiz = Math.min(100, Math.max(0, Math.round((cariVaxt / umumiMuddet) * 100)));
      seekInput.value = String(faiz);
      seekInput.style.setProperty("--d", `${faiz}%`);
    }
    halqaYenile();
  }

  function onizlemeniTemizle() {
    const ktOnizle = document.getElementById("ktOnizle");
    if (ktOnizle) ktOnizle.innerHTML = "";
  }

  function cariSesFaizi() {
    if (sesBtn && sesBtn.classList.contains("sessiz")) return 0;
    return sesInput ? Math.max(0, Math.min(100, Number(sesInput.value || 85))) : 85;
  }

  function sesiPleyereTetbiqEt() {
    if (!ytPlayer || typeof ytPlayer.setVolume !== "function") return;
    const ses = cariSesFaizi();
    try {
      if (ses === 0) {
        ytPlayer.mute?.();
      } else {
        ytPlayer.unMute?.();
        ytPlayer.setVolume(ses);
      }
    } catch {}
  }

  function pleyerEmrVer(fn) {
    if (ytPlayer && ytApiHazir && typeof ytPlayer.loadVideoById === "function") {
      try {
        fn(ytPlayer);
      } catch {}
    } else {
      gozleyenEmr = fn;
    }
  }

  function ytApiYukle() {
    if (window.YT && window.YT.Player) {
      ytApiHazir = true;
      if (!ytPlayer && !window.__butulkaYtPlayerYaradilir) {
        window.__butulkaYtPlayerYaradilir = true;
        oynaticiQutu.innerHTML = '<div id="ytPlayerDiv"></div>';
        ytPlayer = new window.YT.Player("ytPlayerDiv", {
          host: "https://www.youtube.com",
          playerVars: {
            autoplay: 0,
            controls: 0,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            iv_load_policy: 3,
            disablekb: 1
          },
          events: {
            onReady: () => {
              window.__butulkaYtPlayerYaradilir = false;
              sesiPleyereTetbiqEt();
              if (typeof gozleyenEmr === "function") {
                const fn = gozleyenEmr;
                gozleyenEmr = null;
                fn(ytPlayer);
              }
            },
            onStateChange: (ev) => {
              if (!window.YT || !window.YT.PlayerState) return;
              if (ev.data === window.YT.PlayerState.PLAYING) {
                oynayir = true;
                kart.classList.add("oynayir");
                sesiPleyereTetbiqEt();
                const dur = Number(ytPlayer.getDuration?.() || 0);
                if (dur > 0 && (!umumiMuddet || Math.abs(dur - umumiMuddet) > 2)) {
                  umumiMuddet = Math.floor(dur);
                  vaxtUIYenile();
                }
              } else if (ev.data === window.YT.PlayerState.ENDED) {
                oynayir = false;
                kart.classList.remove("oynayir");
                clearInterval(sayacTimer);
                if (umumiMuddet > 0) cariVaxt = umumiMuddet;
                vaxtUIYenile();
              }
            }
          }
        });
      }
      return;
    }

    if (!document.getElementById("yt-iframe-api-script")) {
      const tag = document.createElement("script");
      tag.id = "yt-iframe-api-script";
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    }

    const evvelki = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (typeof evvelki === "function") evvelki();
      ytApiHazir = true;
      ytApiYukle();
    };
  }

  function avatarYenile(qosan, hedef) {
    if (!avatarImg) return;
    const sekil =
      (qosan && qosan.avatar && qosan.avatar !== "images/avatar/nophoto.svg" && qosan.avatar) ||
      (hedef && hedef.avatar) ||
      (qosan && qosan.avatar) ||
      "images/avatar/nophoto.svg";
    avatarImg.src = sekil;
    avatarImg.onerror = () => {
      avatarImg.src = "images/avatar/nophoto.svg";
    };
  }

  function chatBildirisiYaz(klip, qosan, hedef, yazId = "") {
    if (!mesajlarEl) return;
    if (yazId && yazId === sonBildirisYazId) return;
    if (yazId) sonBildirisYazId = yazId;

    const qosanAd = (qosan && qosan.ad) || "Oyunçu";
    const qosanFoto = (qosan && qosan.avatar) || "images/avatar/nophoto.svg";
    const hedefAd = hedef && hedef.ad ? String(hedef.ad).trim() : "";

    const sira = document.createElement("div");
    sira.className = "mesaj";

    const fotoDiv = document.createElement("div");
    fotoDiv.className = "mfoto";
    fotoDiv.style.backgroundImage = `url("${qosanFoto.replace(/"/g, "")}")`;

    const govde = document.createElement("div");
    govde.className = "mgovde klip-bildiris";

    const setir = document.createElement("div");
    setir.className = "klip-musiqi";

    const adSpan = document.createElement("span");
    adSpan.textContent = hedefAd
      ? `${qosanAd} → ${hedefAd}: ♪ ${klip.title}`
      : `${qosanAd}: ♪ ${klip.title}`;

    setir.appendChild(adSpan);
    govde.appendChild(setir);
    sira.append(fotoDiv, govde);
    mesajlarEl.appendChild(sira);
    mesajlarEl.scrollTop = mesajlarEl.scrollHeight;
  }

  function kartiGizle() {
    oynayir = false;
    clearInterval(sayacTimer);
    aktivKlip = null;
    aktivQosan = null;
    aktivHedef = null;
    aktivYazId = "";
    kart.hidden = true;
    kart.classList.remove("oynayir", "kk-acik");
    chatYeriEl?.classList.remove("klip-var");
    pleyerEmrVer((p) => p.stopVideo?.());
  }

  function vaxtDovrunuBaslat() {
    clearInterval(sayacTimer);
    sayacTimer = setInterval(() => {
      if (!oynayir) return;
      if (ytPlayer && typeof ytPlayer.getCurrentTime === "function") {
        const realSan = Number(ytPlayer.getCurrentTime() || 0);
        if (realSan > 0) cariVaxt = Math.floor(realSan);
        else cariVaxt += 1;
      } else {
        cariVaxt += 1;
      }

      if (umumiMuddet > 0 && cariVaxt >= umumiMuddet) {
        cariVaxt = umumiMuddet;
        oynayir = false;
        kart.classList.remove("oynayir");
        clearInterval(sayacTimer);
      }
      vaxtUIYenile();
    }, 1000);
  }

  function klipiBaslat(klip, qosan = null, hedef = null, baslangicSan = 0, masaYazi = true, yazId = "", bildirisYaz = false) {
    if (!klip || !klip.id) return;

    const indi = Date.now();
    if (masaYazi && indi - sonBaslatmaVaxti < 500 && aktivKlip && aktivKlip.id === klip.id) {
      return;
    }
    sonBaslatmaVaxti = indi;

    if (!masaYazi && yazId && yazId === aktivYazId && !kart.hidden && oynayir) {
      return;
    }

    onizlemeniTemizle();
    ytApiYukle();

    aktivKlip = klip;
    aktivQosan = qosan;
    aktivHedef = hedef;
    aktivYazId = yazId || `${klip.id}_${Date.now()}`;
    umumiMuddet = Number(klip.duration || 0);
    cariVaxt =
      umumiMuddet > 0
        ? Math.min(umumiMuddet, Math.max(0, Number(baslangicSan) || 0))
        : Math.max(0, Number(baslangicSan) || 0);
    oynayir = true;

    kart.hidden = false;
    kart.classList.add("oynayir");
    kart.classList.remove("klik-gozle");
    chatYeriEl?.classList.add("klip-var");

    avatarYenile(aktivQosan, aktivHedef);
    vaxtUIYenile();
    vaxtDovrunuBaslat();

    pleyerEmrVer((p) => {
      p.stopVideo?.();
      p.loadVideoById({
        videoId: klip.id,
        startSeconds: cariVaxt
      });
      sesiPleyereTetbiqEt();
      p.playVideo?.();
    });

    const masa = cariMasaKodu();
    localStorage.setItem(
      `butulka_masa_klip_${masa}`,
      JSON.stringify({
        yazId: aktivYazId,
        klip,
        qosan: aktivQosan,
        hedef: aktivHedef,
        startedAt: Date.now() - cariVaxt * 1000
      })
    );

    if (bildirisYaz) {
      chatBildirisiYaz(klip, aktivQosan, aktivHedef, aktivYazId);
    }

    if (masaYazi) {
      sonYazilanId = aktivYazId;
      set(ref(rtdb, `masalar/${masa}/klip`), {
        yazId: aktivYazId,
        klip,
        qosan: aktivQosan,
        hedef: aktivHedef,
        startedAt: Date.now()
      }).catch(() => {});
    }
  }

  function masaKlipDinle() {
    const masa = cariMasaKodu();
    const yeniYol = `masalar/${masa}/klip`;
    if (dinlenenMasaRef && dinlenenMasaYolu === yeniYol) return;

    if (dinlenenMasaRef) {
      off(dinlenenMasaRef);
      dinlenenMasaRef = null;
      dinlenenMasaYolu = "";
    }

    try {
      const lokal = JSON.parse(localStorage.getItem(`butulka_masa_klip_${masa}`) || "null");
      if (lokal && lokal.klip && lokal.klip.id) {
        const kecen = Math.max(0, Math.floor((Date.now() - Number(lokal.startedAt || Date.now())) / 1000));
        const dur = Number(lokal.klip.duration || 0);
        if (!dur || kecen < dur) {
          klipiBaslat(lokal.klip, lokal.qosan || null, lokal.hedef || null, kecen, false, lokal.yazId || "", false);
        } else {
          kartiGizle();
        }
      } else {
        kartiGizle();
      }
    } catch {
      kartiGizle();
    }

    const mRef = ref(rtdb, yeniYol);
    dinlenenMasaRef = mRef;
    dinlenenMasaYolu = yeniYol;

    onValue(mRef, (snap) => {
      const val = snap.val();
      if (!val || !val.klip || !val.klip.id) {
        kartiGizle();
        return;
      }
      if (val.yazId && val.yazId === aktivYazId) return;
      if (val.yazId && val.yazId === sonYazilanId) return;

      const kecen = Math.max(0, Math.floor((Date.now() - Number(val.startedAt || Date.now())) / 1000));
      const dur = Number(val.klip.duration || 0);
      if (dur > 0 && kecen >= dur) {
        kartiGizle();
        return;
      }
      klipiBaslat(val.klip, val.qosan || null, val.hedef || null, kecen, false, val.yazId || "", true);
    });
  }

  window.addEventListener("butulka:klip-ifa", (e) => {
    const detail = e?.detail || {};
    if (detail.klip) {
      klipiBaslat(detail.klip, detail.qosan || null, detail.hedef || null, 0, true, "", true);
    }
  });

  window.addEventListener("hashchange", masaKlipDinle);
  window.addEventListener("popstate", masaKlipDinle);

  clearInterval(masaYoxlaTimer);
  masaYoxlaTimer = setInterval(() => {
    const yeniYol = `masalar/${cariMasaKodu()}/klip`;
    if (dinlenenMasaYolu !== yeniYol) {
      masaKlipDinle();
    }
  }, 1500);

  dokunus?.addEventListener("click", (e) => {
    if (e.target.closest("button, input")) return;
    kart.classList.toggle("kk-acik");
  });

  oynaBtn?.addEventListener("click", () => {
    if (!aktivKlip) return;
    oynayir = !oynayir;
    kart.classList.toggle("oynayir", oynayir);
    if (!oynayir) {
      pleyerEmrVer((p) => p.pauseVideo?.());
    } else {
      pleyerEmrVer((p) => {
        sesiPleyereTetbiqEt();
        p.playVideo?.();
      });
    }
  });

  geriBtn?.addEventListener("click", () => {
    cariVaxt = Math.max(0, cariVaxt - 10);
    vaxtUIYenile();
    pleyerEmrVer((p) => p.seekTo?.(cariVaxt, true));
  });

  iraliBtn?.addEventListener("click", () => {
    cariVaxt = umumiMuddet > 0 ? Math.min(umumiMuddet, cariVaxt + 10) : cariVaxt + 10;
    vaxtUIYenile();
    pleyerEmrVer((p) => p.seekTo?.(cariVaxt, true));
  });

  seekInput?.addEventListener("input", () => {
    if (umumiMuddet <= 0) return;
    const faiz = Number(seekInput.value || 0);
    cariVaxt = Math.round((faiz / 100) * umumiMuddet);
    vaxtUIYenile();
    pleyerEmrVer((p) => p.seekTo?.(cariVaxt, true));
  });

  sesBtn?.addEventListener("click", () => {
    const indiSessiz = !sesBtn.classList.contains("sessiz");
    sesBtn.classList.toggle("sessiz", indiSessiz);
    kart.classList.remove("klik-gozle");
    sesiPleyereTetbiqEt();
  });

  sesInput?.addEventListener("input", () => {
    const val = Number(sesInput.value || 0);
    sesInput.style.setProperty("--d", `${val}%`);
    const sessiz = val === 0;
    sesBtn?.classList.toggle("sessiz", sessiz);
    sesiPleyereTetbiqEt();
  });

  olcuBtn?.addEventListener("click", () => {
    olcuHal = (olcuHal + 1) % 3;
    kart.classList.remove("z1", "z2");
    if (olcuHal === 1) kart.classList.add("z1");
    if (olcuHal === 2) kart.classList.add("z2");
  });

  avatarQutu?.addEventListener("click", () => {
    window.ButulkaKlipPencere?.ac("search");
  });

  ytApiYukle();
  masaKlipDinle();

  window.ButulkaKlip = {
    cal: klipiBaslat,
    bagla: kartiGizle
  };
})();
