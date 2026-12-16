// js/oyun/klip.js
import { rtdb } from "../core/firebase.js";
import { MASA_NOMRESI } from "../core/config.js";
import { ref, set, onValue, off } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

(function initKlipPleyer() {
  if (window.__butulkaKlipAktivInstansiya) return;
  window.__butulkaKlipAktivInstansiya = true;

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
  let klipBaslamaMs = 0;
  let sonBaslananId = "";
  let sonBaslananVaxt = 0;
  let bitisTimer = null;
  let kontrolTimer = null;
  let zorReklamBitis = 0;
  let reklamYaziEl = null;
  const bitenIdler = new Set();

  // ----- İdarə panelinə əlavə düymələr: "Canlı" və "Reklamı keç" -----
  const kontrolEl = document.getElementById("klipKontrol");
  const kontrolUst = kontrolEl ? kontrolEl.querySelector(".kk-ust") || kontrolEl : null;

  let canliBtn = document.getElementById("kkCanli");
  if (!canliBtn && kontrolUst) {
    canliBtn = document.createElement("button");
    canliBtn.id = "kkCanli";
    canliBtn.type = "button";
    canliBtn.textContent = "Canlı";
    kontrolUst.appendChild(canliBtn);
  }

  let reklamBtn = null;
  if (kontrolUst) {
    reklamBtn = document.createElement("button");
    reklamBtn.id = "kkReklam";
    reklamBtn.type = "button";
    reklamBtn.textContent = "Reklamı keç";
    reklamBtn.style.cssText =
      "margin-left:auto;border:0;border-radius:99px;padding:0 calc(var(--k) * 1.6);height:calc(var(--k) * 4);" +
      "font-size:calc(var(--k) * 2.6);font-weight:700;color:#fff;background:rgba(255,255,255,.22);";
    kontrolUst.appendChild(reklamBtn);
  }

  // "Reklam" yazısı: reklam gedəndə videonun küncündə çıxır
  function reklamYaziGoster(goster) {
    const yer = document.getElementById("klipVideo");
    if (!yer) return;
    if (!reklamYaziEl) {
      reklamYaziEl = document.createElement("div");
      reklamYaziEl.id = "klipReklamYazi";
      reklamYaziEl.textContent = "Reklam";
      reklamYaziEl.style.cssText =
        "position:absolute;left:6px;top:6px;z-index:30;padding:2px 8px;border-radius:99px;" +
        "background:rgba(0,0,0,.6);color:#fff;font-weight:700;font-size:calc(var(--k) * 2.2);" +
        "line-height:1.4;pointer-events:none;display:none;";
      yer.appendChild(reklamYaziEl);
    }
    reklamYaziEl.style.display = goster ? "block" : "none";
  }

  // Adi halda toxunuşu bizim qat (#klipDokunus) tutur və idarə paneli açılır.
  // Reklam gedəndə toxunuş birbaşa YouTube-un içinə keçir ki, onun "Keç" düyməsinə toxunmaq olsun.
  function reklamToxunusRejimi(aktiv) {
    kart.classList.toggle("reklam", !!aktiv);
    if (dokunus) dokunus.style.pointerEvents = aktiv ? "none" : "";
    if (oynaticiQutu) {
      oynaticiQutu.style.pointerEvents = aktiv ? "auto" : "none";
      oynaticiQutu.style.zIndex = aktiv ? "25" : "";
    }
    const ifr = cariIframeId ? document.getElementById(cariIframeId) : null;
    if (ifr) ifr.style.pointerEvents = aktiv ? "auto" : "none";
    if (aktiv) {
      clearTimeout(kontrolTimer);
      kart.classList.remove("kk-acik");
    }
    reklamYaziGoster(!!aktiv);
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

  // Masadakı canlı mövqe (saniyə): klip masada başlayandan bəri keçən vaxt
  function canliVaxt() {
    let t = (Date.now() - klipBaslamaMs) / 1000;
    if (umumiMuddet > 0) t = Math.min(t, umumiMuddet);
    return Math.max(0, t);
  }

  // Oyunçu klipi özü irəli/geri çəkibsə (canlıdan 5 saniyədən çox fərqlənirsə) "Canlı" düyməsi görünür
  function serbestYenile() {
    const serbest = !!aktivKlip && Math.abs(cariVaxt - canliVaxt()) > 5;
    kart.classList.toggle("serbest", serbest);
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
    serbestYenile();
  }

  function butunIframeleriOldur() {
    document.querySelectorAll("#ktOnizle iframe, #klipOynatici iframe").forEach((el) => {
      try {
        el.src = "about:blank";
        el.remove();
      } catch {}
    });
    const ktOnizle = document.getElementById("ktOnizle");
    if (ktOnizle) ktOnizle.innerHTML = "";
  }

  // Cari pleyerin iframe-indən başqa bütün YouTube iframe-lərini söndürür (iki səsin qarşısı)
  function digerYoutubeleriSil() {
    document.querySelectorAll("iframe").forEach((el) => {
      const src = el.getAttribute("src") || "";
      const isYt = /youtube(-nocookie)?\.com\/(embed|v)/i.test(src) || el.id?.startsWith("bb_yt_tek_");
      if (!isYt) return;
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
    if (sesBtn && sesBtn.classList.contains("sessiz")) return 0;
    return sesInput ? Math.max(0, Math.min(100, Number(sesInput.value || 85))) : 85;
  }

  function reklamdir() {
    // Oyunçu "Reklamı keç" düyməsinə basıbsa, bir neçə saniyə reklam rejimi (toxunuş YouTube-a keçir)
    if (Date.now() < zorReklamBitis) return true;
    try {
      const vd = player?.getVideoData?.();
      return !!(vd && vd.video_id && aktivKlip && vd.video_id !== aktivKlip.id);
    } catch {
      return false;
    }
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
                if (dur > 0 && (!umumiMuddet || Math.abs(dur - umumiMuddet) > 2)) {
                  umumiMuddet = Math.floor(dur);
                  uiYenile();
                }
              }
            } else if (ev.data === window.YT.PlayerState.ENDED) {
              // Reklamın bitməsi klipin bitməsi deyil
              if (reklamdir()) return;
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
    zorReklamBitis = 0;
    kart.hidden = true;
    kart.classList.remove("oynayir", "kk-acik", "klik-gozle", "reklam", "serbest");
    reklamHali = false;
    reklamToxunusRejimi(false);
    chatYeriEl?.classList.remove("klip-var");
    pleyeriTamMehvEt();
  }

  // Klip təbii olaraq bitəndə: sayğac dayanır, kart qısa müddətdən sonra yox olur
  function klipBitdi() {
    if (!aktivKlip) return;
    const bitenId = aktivYazId;
    if (bitenId) bitenIdler.add(bitenId);

    oynayir = false;
    clearInterval(sayacTimer);
    kart.classList.remove("oynayir");
    if (umumiMuddet > 0) cariVaxt = umumiMuddet;
    uiYenile();

    // Səhifə yenilənəndə / masaya qayıdanda bitmiş klip yenidən açılmasın
    try {
      localStorage.removeItem(`butulka_masa_klip_${cariMasa()}`);
    } catch {}

    clearTimeout(bitisTimer);
    bitisTimer = setTimeout(() => {
      // Bu arada yeni klip başlayıbsa, ona toxunma
      if (aktivYazId === bitenId) kartiBagla();
    }, 700);
  }

  function sayaciBaslat() {
    clearInterval(sayacTimer);
    sayacTimer = setInterval(() => {
      if (window.__masaCixir) {
        kartiBagla();
        return;
      }
      if (!oynayir) return;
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
      if (rek) {
        cariVaxt += 1;
        uiYenile();
        return;
      }
      if (player && typeof player.getCurrentTime === "function") {
        const real = Number(player.getCurrentTime() || 0);
        if (real > 0) cariVaxt = Math.floor(real);
        else cariVaxt += 1;
      } else {
        cariVaxt += 1;
      }
      if (umumiMuddet > 0 && cariVaxt >= umumiMuddet) {
        // Video hələ real oynayırsa (müddət bir neçə saniyə fərqli ola bilər) ENDED hadisəsini gözləyirik
        let st = -1;
        try {
          st = player?.getPlayerState?.();
        } catch {}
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
    zorReklamBitis = 0;

    aktivKlip = klip;
    aktivQosan = qosan;
    aktivHedef = hedef;
    aktivYazId = yazId || `${klip.id}_${indi}`;
    umumiMuddet = Number(klip.duration || 0);
    cariVaxt =
      umumiMuddet > 0
        ? Math.min(umumiMuddet, Math.max(0, Number(startSan) || 0))
        : Math.max(0, Number(startSan) || 0);
    oynayir = true;
    reklamHali = false;
    reklamToxunusRejimi(false);
    // Masadakı canlı mövqenin başlanğıcı ("Canlı" düyməsi bunun əsasında işləyir)
    klipBaslamaMs = Date.now() - cariVaxt * 1000;

    kart.hidden = false;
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
    kart.classList.add("kk-acik");
    clearTimeout(kontrolTimer);
    kontrolTimer = setTimeout(() => kart.classList.remove("kk-acik"), 4500);
  }

  dokunus?.addEventListener("click", (e) => {
    if (reklamHali) return;
    if (e.target.closest("button, input")) {
      kontrolGoster();
      return;
    }
    if (kart.classList.contains("kk-acik")) {
      clearTimeout(kontrolTimer);
      kart.classList.remove("kk-acik");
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

  // "Canlı": masadakı hamının indi baxdığı yerə qayıdır
  canliBtn?.addEventListener("click", () => {
    if (!aktivKlip) return;
    const t = Math.floor(canliVaxt());
    cariVaxt = t;
    oynayir = true;
    kart.classList.add("oynayir");
    uiYenile();
    try {
      player?.seekTo?.(t, true);
      player?.playVideo?.();
    } catch {}
  });

  // "Reklamı keç": reklam gedəndə 10 saniyə toxunuşu birbaşa YouTube-a verir ki, onun "Keç" düyməsinə basa biləsən
  // (YouTube kodla reklamı keçməyə icazə vermir, "Keç" düyməsi yalnız keçilə bilən reklamlarda ~5 saniyədən sonra çıxır)
  reklamBtn?.addEventListener("click", () => {
    if (!aktivKlip) return;
    zorReklamBitis = Date.now() + 10000;
    reklamHali = true;
    reklamToxunusRejimi(true);
    try {
      player?.mute?.();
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

  window.ButulkaKlip = {
    cal: baslat,
    bagla: kartiBagla
  };
})();
