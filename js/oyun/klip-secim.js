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

// ===== Tab ikonları (kod içindədir, ayrıca şəkil faylı lazım deyil) =====
// Aktiv olmayan tabın ikonu CSS ilə solğun boz görünür.
const IKONLAR = {
  popular:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="kpAlov" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb300"/><stop offset="1" stop-color="#ff5722"/></linearGradient></defs><path fill="url(#kpAlov)" d="M13 1.8c.4 3-1.2 4.9-2.9 6.9C8.4 10.7 6.5 12.8 6.5 15.8c0 3.6 2.6 6.2 5.8 6.2s5.7-2.6 5.7-6c0-2.4-1.2-4.5-2.5-6-.2 1.5-.8 2.5-1.8 3.1.5-4-.1-8.6-1.2-11.3z"/><path fill="#ffd54f" d="M12.3 22c-1.9 0-3.2-1.5-3.2-3.4 0-1.6.9-2.6 1.8-3.7.5-.6 1-1.3 1.2-2.2 1.5 1.3 3.4 3.2 3.4 5.7 0 2-1.3 3.6-3.2 3.6z"/></svg>',
  favorites:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffc107" stroke="#ffb300" stroke-width="1" stroke-linejoin="round" d="M12 2.6l2.9 6 6.5.9-4.8 4.6 1.2 6.5L12 17.4l-5.8 3.2 1.2-6.5-4.8-4.6 6.5-.9z"/></svg>',
  history:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#fff" stroke="#5b9bd5" stroke-width="2.2"/><path d="M12 6.6V12l3.6 2.2" fill="none" stroke="#5b9bd5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  search:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.6" fill="#cfeefc" stroke="#7a9bb5" stroke-width="2"/><path d="M6.8 8.2a4 4 0 0 1 3-1.9" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/><path d="M15 15l6 6" stroke="#b5702f" stroke-width="3.4" stroke-linecap="round"/></svg>'
};
const IKON_AXTAR =
  '<svg viewBox="0 0 24 24" fill="none" stroke="#6b6b6b" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
const IKON_BAGLA =
  '<svg viewBox="0 0 24 24" fill="none" stroke="#8bc34a" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
const IKON_ULDUZ =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.9-4.7 4.5 1.2 6.4L12 17.4l-5.7 3.1 1.2-6.4L2.8 9.6l6.4-.9z"/></svg>';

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

// ===== Tarixçənin və sevimlilərin buludda saxlanması =====
// Dinlədiyin kliplər və ulduzladıqların Firebase-də də saxlanır, ona görə brauzer yaddaşı silinsə,
// başqa cihazdan / başqa brauzerdən girsən və ya oyuna yenidən daxil olsan belə itmir.
const TARIX_MAKS = 20;
const SEVIMLI_MAKS = 200;
let buludHal = null; // null = hələ hazır deyil
let favSayac = 0; // ulduz dəyişdikcə artır (sinxron zamanı yarışın qarşısı)

function klipTemiz(k) {
  return {
    id: String(k.id || ""),
    title: String(k.title || "Musiqi"),
    channel: String(k.channel || ""),
    duration: Number(k.duration || 0) || 0
  };
}

// Siyahıları birləşdirir (ilk siyahı öndə), təkrarları atır
function siyahiBirlesdir(maks, ...siyahilar) {
  const gorulen = new Set();
  const son = [];
  siyahilar.forEach((s) => {
    (Array.isArray(s) ? s : []).forEach((k) => {
      if (!k || !k.id || gorulen.has(k.id)) return;
      gorulen.add(k.id);
      son.push(klipTemiz(k));
    });
  });
  return son.slice(0, maks);
}

function tarixBirlesdir(...siyahilar) {
  return siyahiBirlesdir(TARIX_MAKS, ...siyahilar);
}

async function buludHazirla() {
  if (buludHal) return buludHal;
  try {
    const [fb, yard, db] = await Promise.all([
      import("../core/firebase.js"),
      import("./yardimci.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js")
    ]);
    const cari = yard.cariOyuncu();
    // Oyunçu hələ hazır deyilsə nəticə yadda saxlanmır, növbəti dəfə yenidən yoxlanır
    if (!cari || !cari.docId) return false;
    buludHal = { rtdb: fb.rtdb, db, id: cari.docId };
    return buludHal;
  } catch (err) {
    console.warn("Klip tarixçəsi buluda qoşulmadı:", err);
    return false;
  }
}

async function tarixBuluddanOxu() {
  const b = await buludHazirla();
  if (!b) return null;
  try {
    const snap = await b.db.get(b.db.ref(b.rtdb, `klipTarixce/${b.id}`));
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
    await b.db.set(b.db.ref(b.rtdb, `klipTarixce/${b.id}`), list.map(klipTemiz));
  } catch (err) {
    console.warn("Klip tarixçəsi yazılmadı:", err);
  }
}

// Lokal və bulud tarixçəni birləşdirir. Lokal siyahı dəyişibsə true, buluda çatmaq olmursa null qaytarır.
async function tarixiSinxronla() {
  const bulud = await tarixBuluddanOxu();
  if (bulud === null) return null;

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

// ----- Sevimlilər (ulduzlananlar): buludda klipSevimli/<oyunçu id> -----
async function sevimliBuluddanOxu() {
  const b = await buludHazirla();
  if (!b) return null;
  try {
    const snap = await b.db.get(b.db.ref(b.rtdb, `klipSevimli/${b.id}`));
    const v = snap.val();
    if (v === null || v === undefined) return { movcud: false, list: [] };
    const raw = v.list;
    const list = (Array.isArray(raw) ? raw : raw ? Object.values(raw) : [])
      .map(klipTemiz)
      .filter((x) => x.id);
    return { movcud: true, list };
  } catch (err) {
    console.warn("Sevimli kliplər oxunmadı:", err);
    return null;
  }
}

async function sevimliBuludaYaz(list) {
  const b = await buludHazirla();
  if (!b) return false;
  try {
    // t sahəsi boş siyahıda da qeydin mövcud olduğunu göstərir
    await b.db.set(b.db.ref(b.rtdb, `klipSevimli/${b.id}`), {
      t: Date.now(),
      list: list.map(klipTemiz)
    });
    return true;
  } catch (err) {
    console.warn("Sevimli kliplər yazılmadı:", err);
    return false;
  }
}

// Bu cihazın sevimliləri ilə buluddakıları uyğunlaşdırır.
// İlk dəfə: ikisi birləşdirilir. Sonra: bulud əsasdır (başqa cihazdakı dəyişiklik gəlir).
// Dəyişiklik internetsiz qalıbsa (favKirli), lokal siyahı buluda göndərilir.
async function sevimliSinxronla() {
  const bulud = await sevimliBuluddanOxu();
  if (bulud === null) return null;

  const kesh = keshOxu();
  const lokal = (Array.isArray(kesh.favorites) ? kesh.favorites : []).map(klipTemiz).filter((x) => x.id);
  const evvel = lokal.map((x) => x.id).join(",");

  let netice;
  let yazmali = false;
  if (!bulud.movcud) {
    netice = lokal;
    yazmali = lokal.length > 0 || !!kesh.favKirli;
  } else if (!kesh.favBirlesdi) {
    netice = siyahiBirlesdir(SEVIMLI_MAKS, bulud.list, lokal);
    yazmali = true;
  } else if (kesh.favKirli) {
    netice = lokal;
    yazmali = true;
  } else {
    netice = bulud.list;
  }

  const m = favSayac;
  if (yazmali) {
    const ok = await sevimliBuludaYaz(netice);
    if (!ok) return null;
  }
  if (m !== favSayac) return false; // sinxron gedərkən istifadəçi ulduzu dəyişib

  const k2 = keshOxu();
  k2.favorites = netice;
  k2.favBirlesdi = true;
  delete k2.favKirli;
  keshYaz(k2);

  return evvel !== netice.map((x) => x.id).join(",");
}

function sevimliDeyis(klip) {
  const kesh = keshOxu();
  const favs = Array.isArray(kesh.favorites) ? kesh.favorites : [];
  const movcuddur = favs.some((x) => x.id === klip.id);
  kesh.favorites = movcuddur
    ? favs.filter((x) => x.id !== klip.id)
    : siyahiBirlesdir(SEVIMLI_MAKS, [klip], favs);
  kesh.favKirli = true;
  keshYaz(kesh);

  const m = ++favSayac;
  sevimliBuludaYaz(kesh.favorites).then((ok) => {
    if (!ok || m !== favSayac) return;
    const k = keshOxu();
    delete k.favKirli;
    keshYaz(k);
  });
}

function sevimliMi(id) {
  const kesh = keshOxu();
  return Array.isArray(kesh.favorites) && kesh.favorites.some((x) => x.id === id);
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

function ilkMetn(...adaylar) {
  const x = adaylar.find((v) => typeof v === "string" && v.trim());
  return x ? x.trim() : "";
}

function profilFotosu(o) {
  if (!o || typeof o !== "object") return "";
  return ilkMetn(
    o.avatar,
    o.foto,
    o.photo,
    o.photoURL,
    o.photoUrl,
    o.sekil,
    o.sekilUrl,
    o.profilFoto,
    o.profilSekli,
    o.avatarUrl,
    o.imageUrl,
    o.image,
    o.picture
  );
}

function profilAdi(o) {
  if (!o || typeof o !== "object") return "";
  return ilkMetn(o.ad, o.name, o.username, o.istifadeciAdi, o.nick, o.displayName);
}

// Klipi qoşan oyunçunun real profil məlumatı: əvvəl oyunun öz oyunçu qeydindən (cariOyuncu),
// tapılmasa köhnə üsullarla (ekrandakı öz yerindən və s.)
async function cariQosanProfiliniTap() {
  let ad = "";
  let avatar = "";
  let id = "";
  try {
    const y = await import("./yardimci.js");
    const cari = typeof y.cariOyuncu === "function" ? y.cariOyuncu() : null;
    if (cari && typeof cari === "object") {
      [cari, cari.profil, cari.profile, cari.data, cari.user].forEach((o) => {
        if (!avatar) avatar = profilFotosu(o);
        if (!ad) ad = profilAdi(o);
      });
      id = String(cari.docId || cari.id || "");
    }
  } catch {}

  const kohne = cariQosanProfiliniTapKohne();
  return {
    ad: ad || kohne.ad,
    avatar: avatar || kohne.avatar,
    id
  };
}

function cariQosanProfiliniTapKohne() {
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
      document.querySelector(".yer.men .foto, .yer.ozum .foto, #menimAvatar, [data-men='1'] img");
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

// Qısa müddətli sorğu. disSignal gəlsə (başqa sorğu artıq qalib gəlibsə) dərhal dayandırılır.
async function fetchJsonQisa(url, ms = 3500, disSignal = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const dayan = () => controller.abort();
  if (disSignal) {
    if (disSignal.aborted) {
      clearTimeout(timer);
      return null;
    }
    disSignal.addEventListener("abort", dayan, { once: true });
  }
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    if (disSignal) disSignal.removeEventListener("abort", dayan);
  }
}

// İşlərin hamısı eyni anda başlayır, nəticəsi boş olmayan ilk iş qalib gəlir, qalanları dayandırılır.
// (Əvvəl instance-lar növbə ilə yoxlanırdı və bir neçəsi işləməyəndə 10+ saniyə gözləyirdi.)
function ilkUgurlu(isler, ustSignal = null) {
  return new Promise((resolve) => {
    const ctrl = new AbortController();
    let qalan = isler.length;
    let bitdi = false;
    if (!qalan) {
      resolve([]);
      return;
    }
    if (ustSignal) {
      if (ustSignal.aborted) ctrl.abort();
      else ustSignal.addEventListener("abort", () => ctrl.abort(), { once: true });
    }
    isler.forEach((is) => {
      Promise.resolve()
        .then(() => is(ctrl.signal))
        .then((list) => {
          if (bitdi) return;
          if (Array.isArray(list) && list.length) {
            bitdi = true;
            ctrl.abort();
            resolve(list);
          } else if (--qalan === 0) {
            resolve([]);
          }
        })
        .catch(() => {
          if (!bitdi && --qalan === 0) resolve([]);
        });
    });
  });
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

// YouTube API açarı: əvvəl window-dan, yoxdursa core/config.js-dən oxunur
let ytAyarKesh = null;
async function ytAyar() {
  if (ytAyarKesh) return ytAyarKesh;
  let key = typeof window.YT_API_KEY === "string" ? window.YT_API_KEY.trim() : "";
  let region = typeof window.YT_REGION === "string" ? window.YT_REGION.trim() : "";
  try {
    const c = await import("../core/config.js");
    if (!key && typeof c.YT_API_KEY === "string") key = c.YT_API_KEY.trim();
    if (!region && typeof c.YT_REGION === "string") region = c.YT_REGION.trim();
  } catch {}
  ytAyarKesh = { key, region: region || "AZ" };
  return ytAyarKesh;
}

// Xam axtarış (heç bir ehtiyat siyahı qarışdırmır)
async function youtubeAxtarXam(q, ustSignal = null) {
  const { key, region } = await ytAyar();

  if (key) {
    const u = new URL("https://www.googleapis.com/youtube/v3/search");
    u.searchParams.set("part", "snippet");
    u.searchParams.set("type", "video");
    u.searchParams.set("videoEmbeddable", "true");
    u.searchParams.set("maxResults", "16");
    u.searchParams.set("regionCode", region);
    u.searchParams.set("q", q);
    u.searchParams.set("key", key);

    const json = await fetchJsonQisa(u.toString(), 4000, ustSignal);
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

  const isler = [];

  PIPED_INSTANCES.forEach((base) => {
    isler.push(async (signal) => {
      const data = await fetchJsonQisa(
        `${base}/search?q=${encodeURIComponent(q)}&filter=videos`,
        3500,
        signal
      );
      const items = Array.isArray(data?.items) ? data.items : [];
      return items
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
    });
  });

  INVIDIOUS_INSTANCES.forEach((base) => {
    isler.push(async (signal) => {
      const data = await fetchJsonQisa(
        `${base}/api/v1/search?q=${encodeURIComponent(q)}&type=video`,
        3500,
        signal
      );
      const items = Array.isArray(data) ? data : [];
      return items
        .map((it) => ({
          id: ytIdCixar(it?.videoId || ""),
          title: String(it?.title || "Musiqi"),
          channel: String(it?.author || ""),
          duration: Number(it?.lengthSeconds || 0)
        }))
        .filter((x) => x.id && (!x.duration || x.duration <= KLIP_MAKS_SANIYE));
    });
  });

  return ilkUgurlu(isler, ustSignal);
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

// ===== Populyar bölməsi: Azərbaycan mahnıları =====
// Siyahı yaddaşda və localStorage-də saxlanır. Pəncərə açılanda hazır siyahı dərhal göstərilir
// (köhnəlibsə arxa planda yenilənir), oyun açılanda isə siyahı əvvəlcədən yüklənir.
let populyarYaddas = null; // { list, t }
let populyarGelir = null;

function populyarKeshOxu() {
  if (populyarYaddas) return populyarYaddas;
  try {
    const k = JSON.parse(localStorage.getItem(POPULYAR_KESH_KEY) || "null");
    if (k && Array.isArray(k.list) && k.list.length) {
      populyarYaddas = { list: k.list, t: Number(k.t || 0) };
    }
  } catch {}
  return populyarYaddas;
}

function populyarHazir() {
  const k = populyarKeshOxu();
  return k ? k.list : null;
}

function populyarKohne() {
  const k = populyarKeshOxu();
  return !k || Date.now() - k.t > POPULYAR_KESH_MUDDET;
}

function populyarYenile() {
  if (populyarGelir) return populyarGelir;
  populyarGelir = (async () => {
    const list = await ilkUgurlu(POPULYAR_SORGULAR.map((s) => (signal) => youtubeAxtarXam(s, signal)));
    if (list.length) {
      populyarYaddas = { list, t: Date.now() };
      try {
        localStorage.setItem(POPULYAR_KESH_KEY, JSON.stringify(populyarYaddas));
      } catch {}
    }
    return list;
  })().finally(() => {
    populyarGelir = null;
  });
  return populyarGelir;
}

async function klipSifarisEt(klip) {
  const hedef = window.__klipHedef || null;
  window.__klipHedef = null;
  const qosan = await cariQosanProfiliniTap();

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

// Mahnı hədiyyəsi (js/oyun/hediyye/mahni.js) eyni axtarış mühərrikindən istifadə edir
window.ButulkaYtAxtar = {
  axtar: youtubeAxtar,
  populyarHazir,
  populyarYenile,
  populyarKohne
};

function goster(el, aciq) {
  if (!el) return;
  el.hidden = !aciq;
  el.style.display = aciq ? "flex" : "none";
}

// ===== Önizləmə pleyeri üçün YouTube API =====
// klip.js ilə eyni skript (id="yt-iframe-api") paylaşılır, ikinci dəfə yüklənmir.
function ytApiHazir() {
  return new Promise((resolve) => {
    if (window.YT && window.YT.Player) {
      resolve(true);
      return;
    }
    if (!document.getElementById("yt-iframe-api")) {
      const sc = document.createElement("script");
      sc.id = "yt-iframe-api";
      sc.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(sc);
    }
    const kohneCb = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (typeof kohneCb === "function") kohneCb();
      resolve(true);
    };
    setTimeout(() => resolve(!!(window.YT && window.YT.Player)), 8000);
  });
}

// Masadakı klipin səsini kəsir / qaytarır (klip.js bunu təmin edir)
function masaSesiniSusdur(b) {
  try {
    window.ButulkaKlip?.onizleSusdur?.(!!b);
  } catch {}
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

  let aktivTab = "popular";
  let secilmisKlip = null;
  let axtarTimer = null;
  let yukleNo = 0;
  let sonSinxron = 0;
  let onizlePleyer = null;
  let onizleNo = 0;

  // ----- Görünüş: tab ikonları, axtarış xanası, bağlama düyməsi -----
  pencere.querySelectorAll(".kp-tab").forEach((b) => {
    const ik = IKONLAR[b.dataset.tab];
    if (ik) b.innerHTML = ik;
  });
  if (baglaBtn) baglaBtn.innerHTML = IKON_BAGLA;
  if (axtarQutu && !axtarQutu.querySelector(".kp-axtar-ikon")) {
    const s = document.createElement("span");
    s.className = "kp-axtar-ikon";
    s.innerHTML = IKON_AXTAR;
    axtarQutu.prepend(s);
  }
  if (axtarInput) {
    axtarInput.placeholder = "Oyunun axtarış sistemi vasitəsilə";
    axtarInput.setAttribute("autocomplete", "off");
  }

  function ulduzBoya(el, id) {
    el.classList.toggle("aktiv", sevimliMi(id));
  }

  // ----- Önizləmə: klipi qoşmazdan əvvəl dinləmək -----
  // Önizləmə oynayanda masadakı klipin səsi kəsilir. Önizləmə dayananda (pauza/bitmə),
  // bağlananda və ya pəncərə bağlananda masadakı klipin səsi qayıdır.
  function onizleSil() {
    onizleNo++;
    const p = onizlePleyer;
    onizlePleyer = null;
    if (p) {
      try {
        p.stopVideo?.();
      } catch {}
      try {
        p.destroy?.();
      } catch {}
    }
    if (ktOnizle) {
      ktOnizle.querySelectorAll("iframe").forEach((f) => {
        try {
          f.src = "about:blank";
        } catch {}
      });
      ktOnizle.innerHTML = "";
    }
    masaSesiniSusdur(false);
  }

  async function onizleBasla(videoId) {
    onizleSil();
    if (!ktOnizle) return;
    const no = onizleNo;

    // Dinləmək istədiyin üçün masadakı klip dərhal səssizləşir
    masaSesiniSusdur(true);

    const yer = document.createElement("div");
    yer.id = "kt_onizle_" + no;
    ktOnizle.appendChild(yer);

    const hazir = await ytApiHazir();
    if (no !== onizleNo) return;
    if (!hazir || !window.YT || !window.YT.Player || !yer.isConnected) {
      masaSesiniSusdur(false);
      return;
    }

    const vars = {
      autoplay: 1,
      playsinline: 1,
      rel: 0,
      modestbranding: 1,
      controls: 1
    };
    if (location.origin && location.origin !== "null") vars.origin = location.origin;

    onizlePleyer = new window.YT.Player(yer.id, {
      width: "100%",
      height: "100%",
      videoId,
      playerVars: vars,
      events: {
        onReady: (e) => {
          if (no !== onizleNo) return;
          try {
            e.target.unMute?.();
            e.target.setVolume?.(100);
            e.target.playVideo?.();
          } catch {}
        },
        onAutoplayBlocked: () => {
          if (no === onizleNo) masaSesiniSusdur(false);
        },
        onError: () => {
          if (no === onizleNo) masaSesiniSusdur(false);
        },
        onStateChange: (ev) => {
          if (no !== onizleNo || !window.YT || !window.YT.PlayerState) return;
          const S = window.YT.PlayerState;
          if (ev.data === S.PLAYING || ev.data === S.BUFFERING) {
            masaSesiniSusdur(true);
          } else if (ev.data === S.PAUSED || ev.data === S.ENDED || ev.data === S.CUED) {
            masaSesiniSusdur(false);
          }
        }
      }
    });

    // Avtomatik başlamasa (brauzer icazə vermirsə), masadakı klipin səsi qaytarılır
    setTimeout(() => {
      if (no !== onizleNo) return;
      try {
        const st = onizlePleyer?.getPlayerState?.();
        if (st !== 1 && st !== 3) masaSesiniSusdur(false);
      } catch {
        masaSesiniSusdur(false);
      }
    }, 3500);
  }

  function tesdiqAc(klip) {
    secilmisKlip = klip;
    if (!tesdiq) return;
    if (ktQiymet) ktQiymet.textContent = String(KLIP_QIYMETI);
    if (ktMetn) ktMetn.textContent = ` — ${klip.title}`;
    if (ktXeber) {
      const kart = document.getElementById("klipKart");
      ktXeber.hidden = !(kart && !kart.hidden);
    }
    goster(tesdiq, true);
    // Başqası klip qoşubsa, "İfa etdir" düyməsində 60 saniyəlik geri sayım göstərilir
    try {
      window.ButulkaKlipKilid?.tetbiq(ktIfa);
    } catch {}
    onizleBasla(klip.id);
  }

  function tesdiqBagla() {
    if (!tesdiq) return;
    goster(tesdiq, false);
    onizleSil(); // səs dərhal kəsilir və masadakı klipin səsi qayıdır
    secilmisKlip = null;
  }

  // Mətn mesajı (yüklənir / tapılmadı / xəta). xeta=true qırmızı, yeniden verilsə "Yenidən cəhd et" düyməsi çıxır.
  function bosGoster(metn, xeta = false, yeniden = null) {
    siyahiEl.innerHTML = "";
    siyahiEl.classList.add("bos");
    const d = document.createElement("div");
    d.className = xeta ? "kp-xeta" : "kp-bos-metn";
    d.textContent = metn;
    siyahiEl.appendChild(d);
    if (yeniden) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "kp-yeniden";
      b.textContent = "Yenidən cəhd et";
      b.addEventListener("click", yeniden);
      siyahiEl.appendChild(b);
    }
  }

  function kartlariCek(list, bosMetn) {
    if (!Array.isArray(list) || !list.length) {
      bosGoster(bosMetn || "Hər hansı musiqi tapılmadı");
      return;
    }
    siyahiEl.innerHTML = "";
    siyahiEl.classList.remove("bos");

    const sevIds = new Set((keshOxu().favorites || []).map((x) => x.id));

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
      img.draggable = false;
      img.onerror = () => {
        img.src = "images/avatar/nophoto.svg";
      };

      const ulduz = document.createElement("button");
      ulduz.type = "button";
      ulduz.className = "kp-ulduz" + (sevIds.has(klip.id) ? " aktiv" : "");
      ulduz.dataset.id = klip.id;
      ulduz.innerHTML = IKON_ULDUZ;
      ulduz.addEventListener("click", (e) => {
        e.stopPropagation();
        sevimliDeyis(klip);
        ulduzBoya(ulduz, klip.id);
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
    const no = ++yukleNo;
    pencere.querySelectorAll(".kp-tab").forEach((b) => {
      b.classList.toggle("aktiv", b.dataset.tab === tab);
    });

    if (axtarQutu) axtarQutu.hidden = tab !== "search";
    siyahiEl.scrollTop = 0;

    const kesh = keshOxu();

    if (tab === "popular") {
      if (baslikEl) baslikEl.textContent = "Populyar bölməsindən musiqi seç";
      const hazir = populyarHazir();
      if (hazir) {
        // Hazır siyahı dərhal göstərilir; köhnəlibsə arxa planda yenilənir (növbəti açılışda hazır olur)
        kartlariCek(hazir, "");
        if (populyarKohne()) populyarYenile();
        return;
      }
      bosGoster("Yüklənir...");
      const list = await populyarYenile();
      if (no !== yukleNo) return; // yüklənərkən başqa tab seçilib
      if (list.length) kartlariCek(list, "");
      else if (AZ_EHTIYAT_KLIPLER.length) kartlariCek(AZ_EHTIYAT_KLIPLER, "");
      else bosGoster("Populyar klip yüklənmədi. İnternetini yoxla", true, () => tabYukle("popular"));
      return;
    }

    if (tab === "favorites") {
      if (baslikEl) baslikEl.textContent = "Sevimlilər bölməsindən musiqi seç";
      kartlariCek(kesh.favorites || [], "Hələ sevimli klip əlavə edilməyib");
      return;
    }

    if (tab === "history") {
      if (baslikEl) baslikEl.textContent = "Tarixçə bölməsindən musiqi seç";
      kartlariCek(kesh.history || [], "Hələ klip qoşulmayıb");
      return;
    }

    if (tab === "search") {
      if (baslikEl) baslikEl.textContent = "Musiqi axtar";
      const q = axtarInput ? axtarInput.value.trim() : "";
      if (!q) {
        // Boş xanada heç nə göstərilmir (tarixçə yalnız saat tabındadır)
        bosGoster("Hər hansı musiqi tapılmadı");
        return;
      }
      bosGoster("Axtarılır...");
      const tapilan = await youtubeAxtar(q);
      if (no !== yukleNo) return; // yeni sorğu və ya başqa tab
      kartlariCek(tapilan, "Hər hansı musiqi tapılmadı");
    }
  }

  // Buludla sinxron: sevimlilər və tarixçə başqa cihazdan/brauzerdən də gəlir
  async function buludYenile(mecbur = false) {
    if (!mecbur && Date.now() - sonSinxron < 45000) return;
    sonSinxron = Date.now();
    const [h, s] = await Promise.all([tarixiSinxronla(), sevimliSinxronla()]);
    if (h === null && s === null) {
      sonSinxron = 0; // buluda çatmaq olmadı, növbəti açılışda yenidən yoxlanacaq
      return;
    }
    if (pencere.hidden) return;
    if (h && aktivTab === "history") tabYukle("history");
    if (s) {
      if (aktivTab === "favorites") tabYukle("favorites");
      else siyahiEl.querySelectorAll(".kp-ulduz").forEach((u) => ulduzBoya(u, u.dataset.id));
    }
  }

  function pencereAc(ilkTab = "popular") {
    if (axtarInput) axtarInput.value = "";
    goster(pencere, true);
    tabYukle(ilkTab);
    if (ilkTab === "search" && axtarInput) {
      setTimeout(() => axtarInput.focus(), 60);
    }
    buludYenile();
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
    axtarInput.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      clearTimeout(axtarTimer);
      if (aktivTab === "search") tabYukle("search");
      axtarInput.blur();
    });
  }

  baglaBtn?.addEventListener("click", pencereBagla);
  ktBagla?.addEventListener("click", tesdiqBagla);
  ktLegv?.addEventListener("click", tesdiqBagla);
  ktIfa?.addEventListener("click", () => {
    if (!secilmisKlip) return;
    // Başqası klip qoşubsa, 60 saniyə bitənə qədər qoşmaq olmaz (klipi qoşan üçün məhdudiyyət yoxdur)
    try {
      if (window.ButulkaKlipKilid && window.ButulkaKlipKilid.qalan() > 0) return;
    } catch {}
    const gonderilecek = secilmisKlip;
    tesdiqBagla();
    pencereBagla();
    klipSifarisEt(gonderilecek);
  });

  // Səhifə gizlənəndə / bağlananda masadakı klipin səsi qalıcı olaraq susmasın
  window.addEventListener("pagehide", () => masaSesiniSusdur(false));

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

  // Oyun açılandan bir az sonra (açılışı ağırlaşdırmasın deyə): populyar siyahı əvvəlcədən yüklənir,
  // sevimlilər və tarixçə buluddan gətirilir. Beləcə pəncərə açılanda hazır olur.
  setTimeout(() => {
    if (populyarKohne()) populyarYenile();
    buludYenile(true);
  }, 2500);
}

// ===== Səhifədə mətnin qaralanması, kopyalanması və sürüklənməsinin bloklanması =====
// Rəqəmlər, hərflər, adlar seçilmir / kopyalanmır; şəkillər sürüklənmir; sağ klik və uzun basma menyusu açılmır.
// Yazı xanalarında (axtarış və s.) yazmaq və yazını silmək normal işləyir.
// Qeyd: brauzerin Developer Tools-u ilə mətni götürmək yenə mümkündür, bunu tam bloklamaq olmur.
(function seciliBloku() {
  if (window.__seciliBlokuHazir) return;
  window.__seciliBlokuHazir = true;

  // 1) CSS: seçilməyə qadağa (yazı xanaları istisna)
  try {
    const st = document.createElement("style");
    st.id = "butulka-secim-bloku";
    st.textContent = `
      html, body {
        -webkit-user-select: none;
        -moz-user-select: none;
        -ms-user-select: none;
        user-select: none;
        -webkit-touch-callout: none;
        -webkit-tap-highlight-color: transparent;
      }
      input, textarea, [contenteditable="true"] {
        -webkit-user-select: text;
        -moz-user-select: text;
        -ms-user-select: text;
        user-select: text;
      }
      img, svg {
        -webkit-user-drag: none;
        user-drag: none;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  } catch {}

  // 2) JS: CSS-i yan keçən brauzerlər (xüsusən telefonda uzun basma) üçün
  const yazimi = (t) => {
    const el = t && t.nodeType === 1 ? t : t && t.parentElement;
    return !!(el && el.closest && el.closest("input, textarea, [contenteditable='true']"));
  };

  ["selectstart", "copy", "cut", "dragstart", "contextmenu"].forEach((ad) => {
    document.addEventListener(
      ad,
      (e) => {
        if (yazimi(e.target)) return;
        e.preventDefault();
      },
      true
    );
  });
})();

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", baslatKlipSecim);
} else {
  baslatKlipSecim();
}
