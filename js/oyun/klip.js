// js/oyun/klip.js
import { rtdb } from "../core/firebase.js";
import { MASA_NOMRESI } from "../core/config.js";
import { ref, set, push, onValue, off, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

(function initKlipPleyer() {
  if (window.__butulkaKlipAktivInstansiya) return;
  window.__butulkaKlipAktivInstansiya = true;

  // DÜZƏLİŞ: klip sətrini çata artıq chat.js çəkir (şəkil + not + ad + yaşıl ox + hədəf şəkli).
  // true etsən köhnə mətn sətri yenidən çıxar.
  const KLIP_JS_CHAT_YAZSIN = false;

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
  let player = null;
  let pleyerNo = 0;
  let aktivKlip = null;
  let aktivQosan = null;
  let aktivHedef = null;
  let aktivYazId = "";
  let cariVaxt = 0;
  let umumiMuddet = 0;
  let oynayir = false;
  let sayacTimer = null;
  let olcuHal = 0;
  let sonYazilanId = "";
  let sonBildirisYazId = "";
  let dinlenenRef = null;
  let dinlenenYol = "";
  let baslatKilidi = 0;
  let istifadeciToxundu = false;
  let cariIframeId = "";
  let reklamHali = false;
  let sonBaslananId = "";
  let sonBaslananVaxt = 0;
  let bitisTimer = null;
  let kontrolTimer = null;
  let klipQosmaMs = 0;
  let onizleSusdur = false;
  let klipOzum = false;
  // Klipin real müddəti (reklamı klipdən ayırmaq üçün: reklamın müddəti bundan fərqli olur)
  let klipRealDur = 0;
  const KILID_SANIYE = 60;
  const bitenIdler = new Set();

  // Köhnə versiyadan qalmış "Canlı", "Reklamı keç" və "Reklam" yazıları klipin üstündən silinir
  ["kkCanli", "kkReklam", "klipReklamYazi"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.remove();
  });

  const kontrolEl = document.getElementById("klipKontrol");
  // İdarə paneli (pauza / geri / irəli) bağlı olanda heç nəyi tutmur, "Ötür" düyməsinə toxunuş keçir
  if (kontrolEl) kontrolEl.style.pointerEvents = "none";
  function kontrolGizle() {
    clearTimeout(kontrolTimer);
    kart.classList.remove("kk-acik");
    if (kontrolEl) kontrolEl.style.pointerEvents = "none";
  }

  // Adi halda toxunuşu bizim qat (#klipDokunus) tutur və idarə paneli açılır.
  // Reklam gedəndə toxunuş birbaşa YouTube-un içinə keçir və YouTube-un öz "Ötür" yazısına toxunmaq olur.
  function reklamToxunusRejimi(aktiv) {
    kart.classList.toggle("reklam", !!aktiv);
    if (dokunus) dokunus.style.pointerEvents = aktiv ? "none" : "";
    if (kontrolEl) kontrolEl.style.display = aktiv ? "none" : "";
    // Avatar / halqa qutusu iframe-in üstünə düşüb "Ötür" düyməsini tuta bilər, reklamda toxunuşu keçirir
    if (avatarQutu) avatarQutu.style.pointerEvents = aktiv ? "none" : "";
    if (oynaticiQutu) {
      oynaticiQutu.style.pointerEvents = aktiv ? "auto" : "none";
      oynaticiQutu.style.zIndex = aktiv ? "25" : "";
    }
    const ifr = cariIframeId ? document.getElementById(cariIframeId) : null;
    if (ifr) ifr.style.pointerEvents = aktiv ? "auto" : "none";
    if (aktiv) {
      clearTimeout(kontrolTimer);
      kart.classList.remove("kk-acik");
      if (kontrolEl) kontrolEl.style.pointerEvents = "none";
    }
  }

  function sesIcazesiVar() {
    if (istifadeciToxundu) return true;
    try {
      return !!(navigator.userActivation && navigator.userActivation.hasBeenActive);
    } catch {
      return false;
    }
  }

  ["pointerdown", "touchend", "click", "keydown"].forEach((tip) => {
    document.addEventListener(
      tip,
      () => {
        istifadeciToxundu = true;
        if (kart.classList.contains("klik-gozle")) {
          sesiTetbiqEt();
          if (oynayir && !reklamHali) {
            try {
              player?.playVideo?.();
            } catch {}
          }
        }
      },
      { capture: true, passive: true }
    );
  });

  // ----- 60 saniyəlik kilid: kimsə klip qoşubsa, başqaları 60 saniyə gözləməlidir -----
  function menimKimlik() {
    try {
      const c = JSON.parse(localStorage.getItem("currentUser") || "null") || {};
      return { id: String(c.docId || ""), ad: String(c.username || "") };
    } catch {
      return { id: "", ad: "" };
    }
  }

  function qosanOzumdur(q) {
    if (!q) return false;
    const m = menimKimlik();
    const id = String(q.uid || q.id || q.docId || "");
    if (id && m.id) return id === m.id;
    const ad = String(q.ad || q.username || "");
    return !!(ad && m.ad && ad === m.ad);
  }

  function qalanSaniye() {
    if (!klipQosmaMs || klipOzum) return 0;
    const q = Math.ceil(KILID_SANIYE - (Date.now() - klipQosmaMs) / 1000);
    return q > 0 ? q : 0;
  }

  function kilidTetbiq(btn) {
    if (!btn || btn.__kilidTimer || qalanSaniye() <= 0) return;
    const ad = btn.dataset.kilidAd || btn.textContent.trim();
    btn.dataset.kilidAd = ad;
    const yenile = () => {
      const q = qalanSaniye();
      if (q > 0 && btn.isConnected) {
        btn.disabled = true;
        btn.style.opacity = "0.45";
        btn.style.filter = "grayscale(0.35)";
        btn.style.pointerEvents = "none";
        btn.textContent = String(q);
      } else {
        clearInterval(btn.__kilidTimer);
        btn.__kilidTimer = null;
        btn.disabled = false;
        btn.style.opacity = "";
        btn.style.filter = "";
        btn.style.pointerEvents = "";
        btn.textContent = ad;
      }
    };
    yenile();
    btn.__kilidTimer = setInterval(yenile, 500);
  }

  // Klip qoşma pəncərəsindəki "İfa etdir" düyməsini tapıb geri sayıma bağlayır
  function duymeleriTap() {
    if (qalanSaniye() <= 0) return;
    document.querySelectorAll("button, [role=button], a, div, span").forEach((el) => {
      if (el.children.length || kart.contains(el)) return;
      if ((el.textContent || "").trim() !== "İfa etdir") return;
      kilidTetbiq(el.closest("button, [role=button]") || el);
    });
  }

  let kilidTapTimer = null;
  new MutationObserver(() => {
    if (qalanSaniye() <= 0) return;
    clearTimeout(kilidTapTimer);
    kilidTapTimer = setTimeout(duymeleriTap, 150);
  }).observe(document.body, { childList: true, subtree: true });

  function cariMasa() {
    const uMasa = new URLSearchParams(location.search).get("masa");
    const dMasa = document.getElementById("masaNo")?.textContent?.trim();
    return String(uMasa || dMasa || MASA_NOMRESI || "511").trim();
  }

  function vaxtYaz(san) {
    const s = Math.max(0, Math.floor(Number(san) || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function halqaYenile() {
    if (!halqaDolu) return;
    const r = umumiMuddet > 0 ? Math.min(1, cariVaxt / umumiMuddet) : 0;
    halqaDolu.style.strokeDasharray = String(HALQA_UZUNLUQ);
    halqaDolu.style.strokeDashoffset = String(HALQA_UZUNLUQ * (1 - r));
  }

  function uiYenile() {
    if (vaxtEl) vaxtEl.textContent = vaxtYaz(cariVaxt);
    if (muddetEl) muddetEl.textContent = vaxtYaz(umumiMuddet);
    if (seekInput && umumiMuddet > 0) {
      const p = Math.min(100, Math.max(0, Math.round((cariVaxt / umumiMuddet) * 100)));
      seekInput.value = String(p);
      seekInput.style.setProperty("--d", `${p}%`);
    }
    halqaYenile();
  }

  function butunIframeleriOldur() {
    document.querySelectorAll("#klipOynatici iframe").forEach((el) => {
      try {
        el.src = "about:blank";
        el.remove();
      } catch {}
    });
  }

  // Cari pleyerin iframe-indən başqa bütün YouTube iframe-lərini söndürür (iki səsin qarşısı)
  function digerYoutubeleriSil() {
    document.querySelectorAll("iframe").forEach((el) => {
      const src = el.getAttribute("src") || "";
      const isYt = /youtube(-nocookie)?\.com\/(embed|v)/i.test(src) || el.id?.startsWith("bb_yt_tek_");
      if (!isYt) return;
      if (el.closest("#ktOnizle")) return; // klip seçimində önizləmə iframe-ini toxunma
      if (oynaticiQutu.contains(el) && el.id === cariIframeId) return;
      try {
        el.src = "about:blank";
        el.remove();
      } catch {}
    });
  }

  let silmeTimer = null;
  new MutationObserver(() => {
    if (kart.hidden) return;
    clearTimeout(silmeTimer);
    silmeTimer = setTimeout(digerYoutubeleriSil, 100);
  }).observe(document.body, { childList: true, subtree: true });

  function pleyeriTamMehvEt() {
    pleyerNo++;
    cariIframeId = "";
    const kohnePlayer = player;
    player = null;
    if (kohnePlayer) {
      try {
        kohnePlayer.mute?.();
      } catch {}
      try {
        kohnePlayer.stopVideo?.();
      } catch {}
      try {
        kohnePlayer.destroy?.();
      } catch {}
    }
    butunIframeleriOldur();
    oynaticiQutu.innerHTML = "";
  }

  function cariSes() {
    if (onizleSusdur) return 0;
    if (sesBtn && sesBtn.classList.contains("sessiz")) return 0;
    return sesInput ? Math.max(0, Math.min(100, Number(sesInput.value || 85))) : 85;
  }

  function pleyerHali() {
    try {
      return player?.getPlayerState?.();
    } catch {
      return -1;
    }
  }

  // Reklam tanıma. YouTube reklam zamanı çox vaxt video_id-ni dəyişmir, ona görə
  // ikinci yoxlama kimi pleyerin bildirdiyi müddət klipin real müddəti ilə müqayisə edilir.
  function reklamdir() {
    // Klip bitibsə, bu reklam deyil
    if (pleyerHali() === 0) return false;
    try {
      if (player?.getAdState?.() === 1) return true;
      const vd = player?.getVideoData?.();
      if (vd && vd.video_id && aktivKlip && vd.video_id !== aktivKlip.id) return true;

      const gozlenen = Number((aktivKlip && aktivKlip.duration) || 0) || klipRealDur;
      const dur = Number(player?.getDuration?.() || 0);
      if (gozlenen > 0 && dur > 0 && Math.abs(dur - gozlenen) > 6) return true;
    } catch {}
    return false;
  }

  function sesiTetbiqEt() {
    if (!player) return;
    if (reklamHali || reklamdir()) {
      try {
        player.mute?.();
      } catch {}
      return;
    }
    const s = cariSes();
    try {
      if (s === 0) {
        player.mute?.();
        return;
      }
      if (!sesIcazesiVar()) {
        player.mute?.();
        kart.classList.add("klik-gozle");
        return;
      }
      player.unMute?.();
      player.setVolume?.(s);
      kart.classList.remove("klik-gozle");
    } catch {}
  }

  function xeberYaz(metn) {
    if (!mesajlarEl) return;
    const sira = document.createElement("div");
    sira.className = "mesaj";
    const govde = document.createElement("div");
    govde.className = "mgovde klip-bildiris";
    const setir = document.createElement("div");
    setir.className = "klip-musiqi";
    setir.textContent = metn;
    govde.appendChild(setir);
    sira.appendChild(govde);
    mesajlarEl.appendChild(sira);
    mesajlarEl.scrollTop = mesajlarEl.scrollHeight;
  }

  function iframeStilVer() {
    try {
      const f = player && player.getIframe ? player.getIframe() : null;
      if (f) {
        f.style.cssText = `width:100%;height:100%;border:0;display:block;pointer-events:${reklamHali ? "auto" : "none"};`;
      }
    } catch {}
  }

  // YouTube pleyeri YALNIZ API vasitəsilə qurulur (tək iframe, ikiqat yükləmə yoxdur)
  function tekPleyerYarat(videoId, startSan) {
    pleyeriTamMehvEt();
    const token = pleyerNo;
    window.__TEK_KLIP_PLEYER_TOKEN__ = token;

    const iframeId = "bb_yt_tek_" + token + "_" + Date.now();
    cariIframeId = iframeId;

    const yer = document.createElement("div");
    yer.id = iframeId;
    oynaticiQutu.appendChild(yer);

    const qur = () => {
      if (token !== pleyerNo || window.__TEK_KLIP_PLEYER_TOKEN__ !== token) return;
      if (!yer.isConnected || !window.YT || !window.YT.Player) return;

      const playerVars = {
        autoplay: 1,
        mute: 1,
        start: Math.max(0, Math.floor(startSan || 0)),
        controls: 0,
        rel: 0,
        modestbranding: 1,
        playsinline: 1,
        iv_load_policy: 3,
        disablekb: 1
      };
      if (location.origin && location.origin !== "null") playerVars.origin = location.origin;

      player = new window.YT.Player(iframeId, {
        width: "100%",
        height: "100%",
        videoId,
        playerVars,
        events: {
          onReady: (e) => {
            if (token !== pleyerNo || window.__TEK_KLIP_PLEYER_TOKEN__ !== token) return;
            iframeStilVer();
            try {
              e.target.mute?.();
              e.target.playVideo?.();
            } catch {}
            setTimeout(() => {
              if (token === pleyerNo && window.__TEK_KLIP_PLEYER_TOKEN__ === token) sesiTetbiqEt();
            }, 400);
          },
          onAutoplayBlocked: () => {
            if (token !== pleyerNo) return;
            kart.classList.add("klik-gozle");
          },
          onError: (ev) => {
            if (token !== pleyerNo) return;
            const kod = ev && ev.data;
            console.error("YouTube klip xətası:", kod, videoId);
            const sebeb =
              kod === 101 || kod === 150
                ? "Bu klipin sahibi başqa saytda oynadılmasına icazə vermir"
                : kod === 100
                ? "Klip tapılmadı və ya silinib"
                : "Klip yüklənmədi";
            xeberYaz(`${sebeb} (xəta ${kod})`);
            klipQosmaMs = 0;
            kartiBagla();
          },
          onStateChange: (ev) => {
            if (token !== pleyerNo || window.__TEK_KLIP_PLEYER_TOKEN__ !== token) return;
            if (!window.YT || !window.YT.PlayerState) return;
            if (ev.data === window.YT.PlayerState.PLAYING) {
              oynayir = true;
              kart.classList.add("oynayir");
              digerYoutubeleriSil();
              const rek = reklamdir();
              reklamHali = rek;
              reklamToxunusRejimi(rek);
              if (rek) {
                try {
                  player?.mute?.();
                } catch {}
              } else {
                sesiTetbiqEt();
                const dur = Number(player?.getDuration?.() || 0);
                // Müddəti məlum olmayan klipdə real müddət ilk uzun (reklam olmayan) oynatmadan yadda saxlanır
                if (dur > 60 && !klipRealDur && !(aktivKlip && Number(aktivKlip.duration) > 0)) {
                  klipRealDur = Math.floor(dur);
                }
                if (dur > 0 && (!umumiMuddet || Math.abs(dur - umumiMuddet) > 2)) {
                  umumiMuddet = Math.floor(dur);
                  uiYenile();
                }
              }
            } else if (ev.data === window.YT.PlayerState.ENDED) {
              // Klip bitdi: kart yox olur
              reklamHali = false;
              reklamToxunusRejimi(false);
              klipBitdi();
            }
          }
        }
      });
      iframeStilVer();
    };

    if (window.YT && window.YT.Player) {
      qur();
    } else {
      if (!document.getElementById("yt-iframe-api")) {
        const sc = document.createElement("script");
        sc.id = "yt-iframe-api";
        sc.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(sc);
      }
      const kohneCb = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (typeof kohneCb === "function") kohneCb();
        qur();
      };
    }

    setTimeout(() => {
      if (token !== pleyerNo || !oynayir) return;
      try {
        const st = player?.getPlayerState?.();
        if (st !== 1 && st !== 3) kart.classList.add("klik-gozle");
      } catch {}
    }, 3000);
  }

  function avatarGoster(qosan, hedef) {
    if (!avatarImg) return;
    // Yalnız klipi qoşan oyunçunun şəkli (hədəf oyunçunun şəkli ilə əvəz edilmir)
    const foto = (qosan && qosan.avatar) || "images/avatar/nophoto.svg";
    avatarImg.src = foto;
    avatarImg.onerror = () => {
      avatarImg.src = "images/avatar/nophoto.svg";
    };
  }

  function chataYaz(klip, qosan, hedef, yazId = "") {
    // DÜZƏLİŞ: klip sətrini artıq chat.js çəkir, burada ikinci (köhnə görünüşlü) sətir yazılmır
    if (!KLIP_JS_CHAT_YAZSIN) return;
    if (!mesajlarEl) return;
    if (yazId && yazId === sonBildirisYazId) return;
    if (yazId) sonBildirisYazId = yazId;

    const qosanAd = (qosan && qosan.ad) || "Oyunçu";
    const qosanFoto = (qosan && qosan.avatar) || "images/avatar/nophoto.svg";
    const hedefAd = hedef && hedef.ad ? String(hedef.ad).trim() : "";

    const sira = document.createElement("div");
    sira.className = "mesaj";

    const fotoEl = document.createElement("div");
    fotoEl.className = "mfoto";
    fotoEl.style.backgroundImage = `url("${qosanFoto.replace(/"/g, "")}")`;

    const govde = document.createElement("div");
    govde.className = "mgovde klip-bildiris";

    const setir = document.createElement("div");
    setir.className = "klip-musiqi";
    setir.textContent = hedefAd
      ? `${qosanAd} → ${hedefAd}: ♪ ${klip.title}`
      : `${qosanAd}: ♪ ${klip.title}`;

    govde.appendChild(setir);
    sira.append(fotoEl, govde);
    mesajlarEl.appendChild(sira);
    mesajlarEl.scrollTop = mesajlarEl.scrollHeight;
  }

  function kartiBagla() {
    clearTimeout(bitisTimer);
    clearTimeout(kontrolTimer);
    oynayir = false;
    clearInterval(sayacTimer);
    aktivKlip = null;
    aktivQosan = null;
    aktivHedef = null;
    aktivYazId = "";
    sonBaslananId = "";
    klipRealDur = 0;
    kart.hidden = true;
    kart.style.display = "none";
    kart.classList.remove("oynayir", "kk-acik", "klik-gozle", "reklam", "serbest");
    reklamHali = false;
    reklamToxunusRejimi(false);
    chatYeriEl?.classList.remove("klip-var");
    pleyeriTamMehvEt();
  }

  // Klip təbii olaraq bitəndə: kart dərhal yox olur
  function klipBitdi() {
    if (!aktivKlip) return;
    const bitenId = aktivYazId;
    if (bitenId) bitenIdler.add(bitenId);

    oynayir = false;
    clearInterval(sayacTimer);
    if (umumiMuddet > 0) cariVaxt = umumiMuddet;
    uiYenile();

    // Səhifə yenilənəndə / masaya qayıdanda bitmiş klip yenidən açılmasın
    try {
      localStorage.removeItem(`butulka_masa_klip_${cariMasa()}`);
    } catch {}

    clearTimeout(bitisTimer);
    // Bu arada yeni klip başlayıbsa, ona toxunma
    if (aktivYazId === bitenId) kartiBagla();
  }

  function sayaciBaslat() {
    clearInterval(sayacTimer);
    sayacTimer = setInterval(() => {
      if (window.__masaCixir) {
        kartiBagla();
        return;
      }
      if (!oynayir) return;

      // YouTube klipin bitdiyini bildirirsə, nə olursa olsun kartı bağla
      if (pleyerHali() === 0) {
        reklamHali = false;
        reklamToxunusRejimi(false);
        klipBitdi();
        return;
      }

      const rek = reklamdir();
      if (rek !== reklamHali) {
        reklamHali = rek;
        reklamToxunusRejimi(rek);
        if (rek) {
          try {
            player?.mute?.();
          } catch {}
        } else {
          sesiTetbiqEt();
        }
      }
      // Reklam gedəndə klipin sayğacı dayanır
      if (rek) return;

      if (player && typeof player.getCurrentTime === "function") {
        const real = Number(player.getCurrentTime() || 0);
        if (real > 0) cariVaxt = Math.floor(real);
      }
      if (umumiMuddet > 0 && cariVaxt >= umumiMuddet) {
        // Video hələ real oynayırsa (müddət bir neçə saniyə fərqli ola bilər) ENDED hadisəsini gözləyirik
        const st = pleyerHali();
        if ((st !== 1 && st !== 3) || cariVaxt >= umumiMuddet + 5) {
          klipBitdi();
          return;
        }
      }
      uiYenile();
    }, 500);
  }

  function baslat(klip, qosan = null, hedef = null, startSan = 0, masaYazi = true, yazId = "", bildirisYaz = false) {
    if (!klip || !klip.id) return;
    if (window.__masaCixir) return;

    // Başqası klip qoşubsa, 60 saniyə ərzində yeni klip qoşmaq olmaz (klipi qoşan üçün məhdudiyyət yoxdur)
    if (masaYazi && qalanSaniye() > 0) return;

    // Artıq bitmiş klip masadan yenidən gəlirsə, açma
    if (!masaYazi && yazId && bitenIdler.has(yazId)) return;

    const indi = Date.now();
    if (masaYazi && indi - baslatKilidi < 1500) return;
    if (masaYazi) baslatKilidi = indi;

    // Eyni klip artıq oynayırsa, yenidən başlatma
    if (!kart.hidden && oynayir && aktivKlip && aktivKlip.id === klip.id) {
      if (yazId) aktivYazId = yazId;
      if (bildirisYaz) chataYaz(klip, qosan || aktivQosan, hedef || aktivHedef, yazId);
      sesiTetbiqEt();
      return;
    }

    // Eyni klip 4 saniyə içində yenə gəlirsə (başqa yazId ilə də olsa), ikinci pleyer yaratma
    if (player && sonBaslananId === klip.id && indi - sonBaslananVaxt < 4000) {
      if (yazId) aktivYazId = yazId;
      return;
    }
    sonBaslananId = klip.id;
    sonBaslananVaxt = indi;

    clearTimeout(bitisTimer);
    clearTimeout(kontrolTimer);

    aktivKlip = klip;
    aktivQosan = qosan;
    aktivHedef = hedef;
    aktivYazId = yazId || `${klip.id}_${indi}`;
    umumiMuddet = Number(klip.duration || 0);
    klipRealDur = 0;
    cariVaxt =
      umumiMuddet > 0
        ? Math.min(umumiMuddet, Math.max(0, Number(startSan) || 0))
        : Math.max(0, Number(startSan) || 0);
    oynayir = true;
    reklamHali = false;
    reklamToxunusRejimi(false);
    klipQosmaMs = Date.now() - cariVaxt * 1000;
    klipOzum = qosanOzumdur(qosan);
    duymeleriTap();

    // DÜZƏLİŞ: kiminsə adına qoşulubsa hədəfin ID-si chat.js üçün yazılır (yaşıl ox + onun şəkli).
    // Heç kimin adına deyilsə təmizlənir, sətrin sonu boş qalır.
    if (masaYazi) {
      const hedefId = hedef ? String(hedef.uid || hedef.id || hedef.docId || "") : "";
      window.__klipHedef = hedefId || null;
      if (hedefId) setTimeout(() => { if (window.__klipHedef === hedefId) window.__klipHedef = null; }, 35000);
    }

    kart.hidden = false;
    kart.style.display = "";
    kart.classList.add("oynayir");
    kart.classList.remove("klik-gozle", "kk-acik", "serbest");
    chatYeriEl?.classList.add("klip-var");

    avatarGoster(aktivQosan, aktivHedef);
    uiYenile();
    sayaciBaslat();
    tekPleyerYarat(klip.id, cariVaxt);

    const masa = cariMasa();
    try {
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
    } catch {}

    if (bildirisYaz) {
      chataYaz(klip, aktivQosan, aktivHedef, aktivYazId);
    }

    if (masaYazi) {
      // Klipi qoşan oyunçuya hər qoşmada 9 musiqi xalı (yalnız qoşan oyunçunun cihazında, masadan gələn klipdə yox)
      // (+9 xalı chat.js verir: bildiriş çata düşəndə. Burada ikinci dəfə verilmir.)
      sonYazilanId = aktivYazId;
      try {
        const yuk = JSON.parse(
          JSON.stringify({
            yazId: aktivYazId,
            klip,
            qosan: aktivQosan,
            hedef: aktivHedef,
            startedAt: Date.now()
          })
        );
        set(ref(rtdb, `masalar/${masa}/klip`), yuk).catch((err) => {
          console.error("Klip masaya yazılmadı:", err);
        });

        // Çat bildirişi: chat.js bunu "[şəkil] ♫ klipin adı » [hədəfin şəkli]" sətri kimi çəkir
        const kimlik = menimKimlik();
        const qosanId = String((aktivQosan && (aktivQosan.id || aktivQosan.uid || aktivQosan.docId)) || kimlik.id || "");
        if (qosanId) {
          const hedefId = aktivHedef ? String(aktivHedef.uid || aktivHedef.id || aktivHedef.docId || "") : "";
          const bildiris = {
            isMusicNotice: true,
            uid: qosanId,
            ad: String((aktivQosan && aktivQosan.ad) || kimlik.ad || "Oyunçu"),
            metn: String(klip.title || "Musiqi"),
            vaxt: serverTimestamp()
          };
          if (hedefId) bildiris.hedef = hedefId;
          push(ref(rtdb, `masalar/${masa}/chat`), bildiris).catch((err) => {
            console.error("Klip bildirişi çata yazılmadı:", err);
          });
        }
      } catch (err) {
        console.error("Klip masaya yazılmadı:", err);
      }
    }
  }

  function masaniDinle() {
    const masa = cariMasa();
    const yol = `masalar/${masa}/klip`;
    if (dinlenenRef && dinlenenYol === yol) return;

    if (dinlenenRef) {
      off(dinlenenRef);
      dinlenenRef = null;
      dinlenenYol = "";
    }

    try {
      const lokal = JSON.parse(localStorage.getItem(`butulka_masa_klip_${masa}`) || "null");
      if (lokal && lokal.klip && lokal.klip.id) {
        const kecen = Math.max(0, Math.floor((Date.now() - Number(lokal.startedAt || Date.now())) / 1000));
        const dur = Number(lokal.klip.duration || 0);
        if (!dur || kecen < dur) {
          baslat(lokal.klip, lokal.qosan || null, lokal.hedef || null, kecen, false, lokal.yazId || "", false);
        } else {
          kartiBagla();
        }
      } else {
        kartiBagla();
      }
    } catch {
      kartiBagla();
    }

    const r = ref(rtdb, yol);
    dinlenenRef = r;
    dinlenenYol = yol;

    onValue(r, (snap) => {
      const val = snap.val();
      if (!val || !val.klip || !val.klip.id) {
        kartiBagla();
        return;
      }
      if (val.yazId && (val.yazId === aktivYazId || val.yazId === sonYazilanId)) return;
      if (val.yazId && bitenIdler.has(val.yazId)) return;

      const kecen = Math.max(0, Math.floor((Date.now() - Number(val.startedAt || Date.now())) / 1000));
      const dur = Number(val.klip.duration || 0);
      if (dur > 0 && kecen >= dur) {
        kartiBagla();
        return;
      }
      baslat(val.klip, val.qosan || null, val.hedef || null, kecen, false, val.yazId || "", true);
    });
  }

  window.addEventListener("butulka:klip-ifa", (e) => {
    const d = e?.detail || {};
    if (d.klip) baslat(d.klip, d.qosan || null, d.hedef || null, 0, true, "", true);
  });

  window.addEventListener("hashchange", masaniDinle);
  window.addEventListener("popstate", masaniDinle);
  setInterval(() => {
    if (dinlenenYol !== `masalar/${cariMasa()}/klip`) masaniDinle();
  }, 1500);

  // ----- İdarə paneli: videoya toxunanda açılır, 4,5 saniyə sonra özü bağlanır -----
  // Hər şey yalnız toxunan oyunçuya aiddir: irəli/geri çəkmə masadakı başqalarına təsir etmir.
  function kontrolGoster() {
    if (reklamHali) return;
    kart.classList.add("kk-acik");
    if (kontrolEl) kontrolEl.style.pointerEvents = "";
    clearTimeout(kontrolTimer);
    kontrolTimer = setTimeout(kontrolGizle, 4500);
  }

  dokunus?.addEventListener("click", (e) => {
    if (reklamHali) return;
    if (e.target.closest("button, input")) {
      kontrolGoster();
      return;
    }
    if (kart.classList.contains("kk-acik")) {
      kontrolGizle();
    } else {
      kontrolGoster();
    }
  });

  oynaBtn?.addEventListener("click", () => {
    if (!aktivKlip) return;
    oynayir = !oynayir;
    kart.classList.toggle("oynayir", oynayir);
    if (!oynayir) {
      try {
        player?.pauseVideo?.();
      } catch {}
    } else {
      sesiTetbiqEt();
      try {
        player?.playVideo?.();
      } catch {}
    }
  });

  geriBtn?.addEventListener("click", () => {
    cariVaxt = Math.max(0, cariVaxt - 10);
    uiYenile();
    try {
      player?.seekTo?.(cariVaxt, true);
    } catch {}
  });

  iraliBtn?.addEventListener("click", () => {
    cariVaxt = umumiMuddet > 0 ? Math.min(umumiMuddet, cariVaxt + 10) : cariVaxt + 10;
    uiYenile();
    try {
      player?.seekTo?.(cariVaxt, true);
    } catch {}
  });

  seekInput?.addEventListener("input", () => {
    if (umumiMuddet <= 0) return;
    kontrolGoster();
    const p = Number(seekInput.value || 0);
    cariVaxt = Math.round((p / 100) * umumiMuddet);
    uiYenile();
    try {
      player?.seekTo?.(cariVaxt, true);
    } catch {}
  });

  sesBtn?.addEventListener("click", () => {
    const sessiz = !sesBtn.classList.contains("sessiz");
    sesBtn.classList.toggle("sessiz", sessiz);
    kart.classList.remove("klik-gozle");
    sesiTetbiqEt();
  });

  sesInput?.addEventListener("input", () => {
    const val = Number(sesInput.value || 0);
    sesInput.style.setProperty("--d", `${val}%`);
    sesBtn?.classList.toggle("sessiz", val === 0);
    sesiTetbiqEt();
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

  masaniDinle();

  window.ButulkaKlipKilid = {
    qalan: qalanSaniye,
    tetbiq: kilidTetbiq,
    ozumdurmu: () => klipOzum
  };

  // Klip seçimində önizləmə dinlənəndə masadakı klipin səsi kəsilir, önizləmə dayananda qayıdır
  function onizleSusdurDeyis(b) {
    onizleSusdur = !!b;
    sesiTetbiqEt();
  }

  window.ButulkaKlip = {
    cal: baslat,
    bagla: kartiBagla,
    onizleSusdur: onizleSusdurDeyis,
    qosanUid: () => String((aktivQosan && (aktivQosan.id || aktivQosan.uid || aktivQosan.docId)) || "")
  };
})();
