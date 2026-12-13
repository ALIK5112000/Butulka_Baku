// js/oyun/klip-secim.js

// Axtarış heç bir nəticə verməyəndə (internet/API problemi) göstərilən ehtiyat siyahı.
// İstəsən bura özün bildiyin Azərbaycan kliplərinin YouTube id-lərini əlavə edə bilərsən:
// { id: "11 simvollu id", title: "Ad", duration: 0, channel: "" }
const AZ_EHTIYAT_KLIPLER = [];

// "Populyar" bölməsi bu sorğularla YouTube-dan Azərbaycan mahnılarını gətirir
const POPULYAR_SORGULAR = [
  "Azərbaycan mahnıları 2026",
  "Azeri mahnılar yeni",
  "Azərbaycan klip mahnı"
];
const POPULYAR_KESH_KEY = "butulka_populyar_az_v1";
const POPULYAR_KESH_MUDDET = 6 * 60 * 60 * 1000; // 6 saat

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.moomoo.me",
  "https://api.piped.private.coffee"
];

const INVIDIOUS_INSTANCES = [
  "https://inv.nadeko.net",
  "https://yewtu.be",
  "https://invidious.nerdvpn.de"
];

const KESH_KEY = "butulka_klip_kesh_v1";
const KLIP_QIYMETI = 9;
const KLIP_MAKS_SANIYE = 720;

function keshOxu() {
  try {
    return JSON.parse(localStorage.getItem(KESH_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function keshYaz(data) {
  try {
    localStorage.setItem(KESH_KEY, JSON.stringify(data));
  } catch {}
}

// ===== Tarixçənin buludda saxlanması =====
// Dinlədiyin kliplər Firebase-də də saxlanır, ona görə brauzer yaddaşı silinsə,
// başqa cihazdan girsən və ya oyuna yenidən daxil olsan belə itmir.
const TARIX_MAKS = 20;
let buludHal = null; // null = hələ yoxlanmayıb, false = əlçatmazdır

function klipTemiz(k) {
  return {
    id: String(k.id || ""),
    title: String(k.title || "Musiqi"),
    channel: String(k.channel || ""),
    duration: Number(k.duration || 0) || 0
  };
}

// Siyahıları birləşdirir (ilk siyahı öndə), təkrarları atır
function tarixBirlesdir(...siyahilar) {
  const gorulen = new Set();
  const son = [];
  siyahilar.forEach((s) => {
    (Array.isArray(s) ? s : []).forEach((k) => {
      if (!k || !k.id || gorulen.has(k.id)) return;
      gorulen.add(k.id);
      son.push(klipTemiz(k));
    });
  });
  return son.slice(0, TARIX_MAKS);
}

async function buludHazirla() {
  if (buludHal !== null) return buludHal;
  try {
    const [fb, yard, db] = await Promise.all([
      import("../core/firebase.js"),
      import("./yardimci.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js")
    ]);
    const cari = yard.cariOyuncu();
    buludHal =
      cari && cari.docId ? { rtdb: fb.rtdb, db, yol: `klipTarixce/${cari.docId}` } : false;
  } catch (err) {
    console.warn("Klip tarixçəsi buluda qoşulmadı:", err);
    buludHal = false;
  }
  return buludHal;
}

async function tarixBuluddanOxu() {
  const b = await buludHazirla();
  if (!b) return null;
  try {
    const snap = await b.db.get(b.db.ref(b.rtdb, b.yol));
    const v = snap.val();
    return Array.isArray(v) ? v : v ? Object.values(v) : [];
  } catch (err) {
    console.warn("Klip tarixçəsi oxunmadı:", err);
    return null;
  }
}

async function tarixBuludaYaz(list) {
  const b = await buludHazirla();
  if (!b) return;
  try {
    await b.db.set(b.db.ref(b.rtdb, b.yol), list.map(klipTemiz));
  } catch (err) {
    console.warn("Klip tarixçəsi yazılmadı:", err);
  }
}

// Lokal və bulud tarixçəni birləşdirir. Lokal siyahı dəyişibsə true qaytarır.
async function tarixiSinxronla() {
  const bulud = await tarixBuluddanOxu();
  if (bulud === null) return false;

  const kesh = keshOxu();
  const evvel = (Array.isArray(kesh.history) ? kesh.history : []).map((x) => x.id).join(",");
  const birlesmis = tarixBirlesdir(kesh.history, bulud);

  kesh.history = birlesmis;
  keshYaz(kesh);

  const buludIds = tarixBirlesdir(bulud).map((x) => x.id).join(",");
  const yeniIds = birlesmis.map((x) => x.id).join(",");
  if (buludIds !== yeniIds) tarixBuludaYaz(birlesmis);

  return evvel !== yeniIds;
}

function vaxtFormat(san) {
  const s = Math.max(0, Math.floor(Number(san) || 0));
  const d = Math.floor(s / 60);
  const q = s % 60;
  return `${d}:${String(q).padStart(2, "0")}`;
}

function sekilUrl(id) {
  return `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
}

function cariQosanProfiliniTap() {
  const gl = window.CONFIG || window.OYUN_CONFIG || window.ButulkaConfig || {};
  let ad =
    gl.menimAd ||
    gl.ad ||
    window.menimAd ||
    localStorage.getItem("butulka_menim_ad") ||
    localStorage.getItem("ad") ||
    "";

  let avatar =
    gl.menimAvatar ||
    gl.avatar ||
    window.menimAvatar ||
    localStorage.getItem("butulka_menim_avatar") ||
    "";

  if (!avatar) {
    const adayImg =
      document.querySelector(".yer.men .foto, .yer.ozum .foto, #menimAvatar, [data-men='1'] img") ||
      document.querySelector(".yer .foto");
    if (adayImg) {
      if (adayImg.tagName === "IMG" && adayImg.src) {
        avatar = adayImg.src;
      } else {
        const bg = getComputedStyle(adayImg).backgroundImage || "";
        const m = bg.match(/url\(["']?(.*?)["']?\)/i);
        if (m && m[1]) avatar = m[1];
      }
    }
  }

  if (!ad) {
    const adEl = document.querySelector(".yer.men .ad, .yer.ozum .ad, #menimAd");
    if (adEl && adEl.textContent) ad = adEl.textContent.trim();
  }

  return {
    ad: String(ad || "Oyunçu").trim(),
    avatar: String(avatar || "images/avatar/nophoto.svg").trim()
  };
}

async function fetchJsonQisa(url, ms = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function ytIdCixar(raw) {
  const s = String(raw || "");
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const m =
    s.match(/[?&]v=([a-zA-Z0-9_-]{11})/) ||
    s.match(/\/vi\/([a-zA-Z0-9_-]{11})/) ||
    s.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : "";
}

// Xam axtarış (heç bir ehtiyat siyahı qarışdırmır)
async function youtubeAxtarXam(q) {
  const apiKey = typeof window.YT_API_KEY === "string" ? window.YT_API_KEY.trim() : "";
  const region = typeof window.YT_REGION === "string" && window.YT_REGION.trim() ? window.YT_REGION.trim() : "AZ";

  if (apiKey) {
    const u = new URL("https://www.googleapis.com/youtube/v3/search");
    u.searchParams.set("part", "snippet");
    u.searchParams.set("type", "video");
    u.searchParams.set("videoEmbeddable", "true");
    u.searchParams.set("maxResults", "16");
    u.searchParams.set("regionCode", region);
    u.searchParams.set("q", q);
    u.searchParams.set("key", apiKey);

    const json = await fetchJsonQisa(u.toString(), 4000);
    const items = Array.isArray(json?.items) ? json.items : [];
    const list = items
      .map((it) => ({
        id: ytIdCixar(it?.id?.videoId || ""),
        title: String(it?.snippet?.title || "Musiqi"),
        channel: String(it?.snippet?.channelTitle || ""),
        duration: 0
      }))
      .filter((x) => x.id);
    if (list.length) return list;
  }

  for (const base of PIPED_INSTANCES) {
    const data = await fetchJsonQisa(`${base}/search?q=${encodeURIComponent(q)}&filter=videos`, 3500);
    const items = Array.isArray(data?.items) ? data.items : [];
    const list = items
      .map((it) => {
        const id = ytIdCixar(it?.id || it?.url || "");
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
  }

  for (const base of INVIDIOUS_INSTANCES) {
    const data = await fetchJsonQisa(`${base}/api/v1/search?q=${encodeURIComponent(q)}&type=video`, 3500);
    const items = Array.isArray(data) ? data : [];
    const list = items
      .map((it) => ({
        id: ytIdCixar(it?.videoId || ""),
        title: String(it?.title || "Musiqi"),
        channel: String(it?.author || ""),
        duration: Number(it?.lengthSeconds || 0)
      }))
      .filter((x) => x.id && (!x.duration || x.duration <= KLIP_MAKS_SANIYE));
    if (list.length) return list;
  }

  return [];
}

async function youtubeAxtar(sorğu) {
  const q = String(sorğu || "").trim();
  if (!q) return AZ_EHTIYAT_KLIPLER;

  const tapilan = await youtubeAxtarXam(q);
  if (tapilan.length) return tapilan;

  // Heç nə tapılmadısa: tarixçə və sevimlilər + ehtiyat siyahı içində axtar
  const kesh = keshOxu();
  const yigilmis = [
    ...(Array.isArray(kesh.history) ? kesh.history : []),
    ...(Array.isArray(kesh.favorites) ? kesh.favorites : []),
    ...AZ_EHTIYAT_KLIPLER
  ];
  const kicik = q.toLowerCase();
  return yigilmis.filter((x) => String(x.title || "").toLowerCase().includes(kicik));
}

// Populyar bölməsi: Azərbaycan mahnıları (6 saat keşlənir ki, hər açılışda axtarış getməsin)
async function populyarAzYukle() {
  try {
    const k = JSON.parse(localStorage.getItem(POPULYAR_KESH_KEY) || "null");
    if (k && Array.isArray(k.list) && k.list.length && Date.now() - Number(k.t || 0) < POPULYAR_KESH_MUDDET) {
      return k.list;
    }
  } catch {}

  for (const sorgu of POPULYAR_SORGULAR) {
    const list = await youtubeAxtarXam(sorgu);
    if (list.length) {
      try {
        localStorage.setItem(POPULYAR_KESH_KEY, JSON.stringify({ t: Date.now(), list }));
      } catch {}
      return list;
    }
  }

  // Axtarış alınmadı: köhnə keş (vaxtı keçsə də) və ya ehtiyat siyahı
  try {
    const k = JSON.parse(localStorage.getItem(POPULYAR_KESH_KEY) || "null");
    if (k && Array.isArray(k.list) && k.list.length) return k.list;
  } catch {}
  return AZ_EHTIYAT_KLIPLER;
}

function klipSifarisEt(klip) {
  const hedef = window.__klipHedef || null;
  window.__klipHedef = null;
  const qosan = cariQosanProfiliniTap();

  const kesh = keshOxu();
  const history = Array.isArray(kesh.history) ? kesh.history : [];
  kesh.history = [klip, ...history.filter((x) => x.id !== klip.id)].slice(0, TARIX_MAKS);
  keshYaz(kesh);
  // buluddakı tarixçə ilə birləşdirib yazır (heç nə silinmir)
  tarixiSinxronla();

  window.dispatchEvent(
    new CustomEvent("butulka:klip-ifa", {
      detail: {
        klip,
        qiymet: KLIP_QIYMETI,
        qosan,
        hedef
      }
    })
  );
}

function goster(el, aciq) {
  if (!el) return;
  el.hidden = !aciq;
  el.style.display = aciq ? "flex" : "none";
}

function baslatKlipSecim() {
  if (window.__klipSecimHazir) return;

  const pencere = document.getElementById("klipPenceresi");
  const baglaBtn = document.getElementById("kpBagla");
  const baslikEl = document.getElementById("kpBaslik");
  const axtarQutu = document.getElementById("kpAxtarQutu");
  const axtarInput = document.getElementById("kpAxtarInput");
  const siyahiEl = document.getElementById("kpSiyahi");

  const tesdiq = document.getElementById("klipTesdiq");
  const ktBagla = document.getElementById("ktBagla");
  const ktLegv = document.getElementById("ktLegv");
  const ktIfa = document.getElementById("ktIfa");
  const ktOnizle = document.getElementById("ktOnizle");
  const ktQiymet = document.getElementById("ktQiymet");
  const ktMetn = document.getElementById("ktMetn");
  const ktXeber = document.getElementById("ktXeber");

  if (!pencere || !siyahiEl) return;
  window.__klipSecimHazir = true;

  // Oyuna girəndə buluddakı tarixçə yüklənir (lokal yaddaş silinibsə bərpa olunur)
  tarixiSinxronla();

  let aktivTab = "popular";
  let secilmisKlip = null;
  let axtarTimer = null;

  function sevimliMi(id) {
    const kesh = keshOxu();
    return Array.isArray(kesh.favorites) && kesh.favorites.some((x) => x.id === id);
  }

  function sevimliDeyis(klip) {
    const kesh = keshOxu();
    const favs = Array.isArray(kesh.favorites) ? kesh.favorites : [];
    const movcuddur = favs.some((x) => x.id === klip.id);
    kesh.favorites = movcuddur ? favs.filter((x) => x.id !== klip.id) : [klip, ...favs];
    keshYaz(kesh);
  }

  function tesdiqAc(klip) {
    secilmisKlip = klip;
    if (!tesdiq) return;
    if (ktQiymet) ktQiymet.textContent = String(KLIP_QIYMETI);
    if (ktMetn) ktMetn.textContent = ` — ${klip.title}`;
    if (ktOnizle) {
      // mute=1: önizləmə səssiz başlayır ki, masadakı klip ilə üst-üstə düşməsin
      // (istəsən YouTube-un öz düyməsi ilə səsi aça bilərsən)
      ktOnizle.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(klip.id)}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
    }
    if (ktXeber) {
      const kart = document.getElementById("klipKart");
      ktXeber.hidden = !(kart && !kart.hidden);
    }
    goster(tesdiq, true);
  }

  function tesdiqBagla() {
    if (!tesdiq) return;
    goster(tesdiq, false);
    if (ktOnizle) {
      // iframe-i əvvəlcə boşaldırıq ki, səs dərhal kəsilsin
      ktOnizle.querySelectorAll("iframe").forEach((f) => {
        try {
          f.src = "about:blank";
        } catch {}
      });
      ktOnizle.innerHTML = "";
    }
    secilmisKlip = null;
  }

  function kartlariCek(list, bosMetn) {
    siyahiEl.innerHTML = "";
    if (!Array.isArray(list) || !list.length) {
      siyahiEl.classList.add("bos");
      siyahiEl.innerHTML = `<div class="kp-xeta">${bosMetn || "Nəticə tapılmadı"}</div>`;
      return;
    }
    siyahiEl.classList.remove("bos");

    const frag = document.createDocumentFragment();
    list.forEach((klip) => {
      const card = document.createElement("div");
      card.className = "kp-kart";

      const resim = document.createElement("div");
      resim.className = "kp-resim";

      const img = document.createElement("img");
      img.src = sekilUrl(klip.id);
      img.alt = klip.title;
      img.loading = "lazy";
      img.onerror = () => {
        img.src = "images/avatar/nophoto.svg";
      };

      const ulduz = document.createElement("button");
      ulduz.type = "button";
      ulduz.className = "kp-ulduz";
      ulduz.textContent = sevimliMi(klip.id) ? "★" : "☆";
      ulduz.addEventListener("click", (e) => {
        e.stopPropagation();
        sevimliDeyis(klip);
        ulduz.textContent = sevimliMi(klip.id) ? "★" : "☆";
        if (aktivTab === "favorites") tabYukle("favorites");
      });

      resim.append(img, ulduz);
      if (klip.duration > 0) {
        const muddet = document.createElement("span");
        muddet.className = "kp-muddet";
        muddet.textContent = vaxtFormat(klip.duration);
        resim.appendChild(muddet);
      }

      const ad = document.createElement("div");
      ad.className = "kp-ad";
      ad.textContent = klip.title;

      card.append(resim, ad);
      card.addEventListener("click", () => tesdiqAc(klip));
      frag.appendChild(card);
    });

    siyahiEl.appendChild(frag);
  }

  async function tabYukle(tab) {
    aktivTab = tab;
    pencere.querySelectorAll(".kp-tab").forEach((b) => {
      b.classList.toggle("aktiv", b.dataset.tab === tab);
    });

    if (axtarQutu) axtarQutu.hidden = tab !== "search";

    const kesh = keshOxu();
    if (tab === "popular") {
      if (baslikEl) baslikEl.textContent = "Populyar Azərbaycan kliplər";
      siyahiEl.classList.add("bos");
      siyahiEl.textContent = "Yüklənir...";
      const list = await populyarAzYukle();
      if (aktivTab !== "popular") return; // yüklənərkən başqa tab seçilib
      kartlariCek(list, "Populyar klip yüklənmədi, bir azdan yenidən cəhd et");
      return;
    }
    if (tab === "favorites") {
      if (baslikEl) baslikEl.textContent = "Sevimli kliplər";
      kartlariCek(kesh.favorites || [], "Hələ sevimli klip əlavə edilməyib");
      return;
    }
    if (tab === "history") {
      if (baslikEl) baslikEl.textContent = "Son qoşulan kliplər";
      kartlariCek(kesh.history || [], "Hələ klip qoşulmayıb");
      // buluddakı tarixçə gələndə siyahı yenilənir
      tarixiSinxronla().then((degisdi) => {
        if (degisdi && aktivTab === "history") {
          kartlariCek(keshOxu().history || [], "Hələ klip qoşulmayıb");
        }
      });
      return;
    }
    if (tab === "search") {
      if (baslikEl) baslikEl.textContent = "YouTube-da mahnı axtar";
      const q = axtarInput ? axtarInput.value.trim() : "";
      if (!q) {
        siyahiEl.classList.add("bos");
        siyahiEl.textContent = "Mahnı adı yazın";
        const list = await populyarAzYukle();
        if (aktivTab !== "search" || (axtarInput && axtarInput.value.trim())) return;
        kartlariCek(list, "Mahnı adı yazın");
        return;
      }
      siyahiEl.classList.add("bos");
      siyahiEl.textContent = "Axtarılır...";
      const tapilan = await youtubeAxtar(q);
      if (aktivTab !== "search") return;
      kartlariCek(tapilan, `"${q}" üzrə mahnı tapılmadı`);
    }
  }

  function pencereAc(ilkTab = "popular") {
    goster(pencere, true);
    tabYukle(ilkTab);
    if (ilkTab === "search" && axtarInput) {
      setTimeout(() => axtarInput.focus(), 60);
    }
  }

  function pencereBagla() {
    goster(pencere, false);
    tesdiqBagla();
  }

  pencere.querySelectorAll(".kp-tab").forEach((btn) => {
    btn.addEventListener("click", () => tabYukle(btn.dataset.tab || "popular"));
  });

  if (axtarInput) {
    axtarInput.addEventListener("input", () => {
      clearTimeout(axtarTimer);
      axtarTimer = setTimeout(() => {
        if (aktivTab === "search") tabYukle("search");
      }, 320);
    });
  }

  baglaBtn?.addEventListener("click", pencereBagla);
  ktBagla?.addEventListener("click", tesdiqBagla);
  ktLegv?.addEventListener("click", tesdiqBagla);
  ktIfa?.addEventListener("click", () => {
    if (!secilmisKlip) return;
    const gonderilecek = secilmisKlip;
    tesdiqBagla();
    pencereBagla();
    klipSifarisEt(gonderilecek);
  });

  document.addEventListener("click", (e) => {
    const btn1 = e.target.closest("#musiqiBtn1");
    if (btn1) {
      e.preventDefault();
      pencereAc("popular");
      return;
    }
    const btn2 = e.target.closest("#musiqiBtn2");
    if (btn2) {
      e.preventDefault();
      pencereAc("search");
    }
  });

  window.ButulkaKlipPencere = {
    ac: pencereAc,
    bagla: pencereBagla
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", baslatKlipSecim);
} else {
  baslatKlipSecim();
}
