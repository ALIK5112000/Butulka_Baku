import { rtdb, fsdb } from "../core/firebase.js";
import { MASA_NOMRESI } from "../core/config.js";
import { cariOyuncu, cinsTap, vipMi, adRengi, toast } from "./yardimci.js";
import { tanisYaz } from "./dostlar.js";
import { topMu, topDeyis, TOP_RENG } from "./top-oyuncular.js";
import { ref, push, get, remove, update, query, limitToLast, limitToFirst, onChildAdded, onChildChanged, onValue, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { doc, getDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Masaya yeni girən oyunçu çatın yalnız son bu qədər mesajını görür
const SON_MESAJ_SAYI = 10;

const NOTA_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#f5a21b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5.5l11-2V16"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>';

const OX_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#7cc92f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 6l6 6-6 6M12 6l6 6-6 6"/></svg>';

// Təpik sətirləri üçün ikonlar (hamısı SVG, şəkil faylı lazım deyil)
const BOT_SVG = '<svg viewBox="0 0 64 48"><path d="M10 36V29Q10 23 17 23L30 25Q38 26 40 18V6H58V36Z" fill="#f7b928" stroke="#e59a12" stroke-width="2" stroke-linejoin="round"/><rect x="7" y="34" width="54" height="8" rx="3" fill="#7a3f1a"/><circle cx="19" cy="29.500" r="1.800" fill="#7a3f1a"/><circle cx="26" cy="30.500" r="1.800" fill="#7a3f1a"/><path d="M44 10V30" stroke="#fff3b0" stroke-width="2.500" stroke-linecap="round" opacity=".7"/></svg>';
const KAPI_SVG = '<svg viewBox="0 0 44 44"><rect x="5" y="4" width="20" height="36" rx="3" fill="#ee4d2d"/><circle cx="11" cy="22" r="2" fill="#fff"/><path d="M25 10l12 5v22l-12 3z" fill="#c9a0c0"/><path d="M22 24l5 5 11-13" fill="none" stroke="#f7b733" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const QALXAN_SVG = '<svg viewBox="0 0 40 46"><path d="M20 2l16 5v14c0 11-7 19-16 23C11 40 4 32 4 21V7z" fill="#f4a31f"/><path d="M20 6l12 4v11c0 8.5-5 15-12 18-7-3-12-9.5-12-18V10z" fill="#e8483a"/><path d="M20 13l2.6 5.4 5.9.8-4.3 4.1 1 5.9L20 26.4l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="#ffc93d"/></svg>';
const QALXAN_YASIL_SVG = '<svg viewBox="0 0 40 46"><path d="M20 4l14 4.5v12c0 9.5-6 16.5-14 20C12 37 6 30 6 20.5v-12z" fill="none" stroke="#7bc043" stroke-width="3.5" stroke-linejoin="round"/><path d="M20 13l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.7z" fill="#7bc043"/></svg>';

// Məftun sətirləri üçün qıfıl ikonları (narıncı xətt, ortada ürək): bağlı = valeh olmağa başladı, açıq = tərk etdi
const QIFIL_BAGLI_SVG = '<svg viewBox="0 0 40 48" fill="none" stroke="#f4a548" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M11 21V14a9 9 0 0 1 18 0v7"/><rect x="4" y="21" width="32" height="23" rx="6"/><path d="M20 39C11 33 11 26 15.5 26C18 26 19.5 27.5 20 29C20.5 27.5 22 26 24.5 26C29 26 29 33 20 39Z" fill="#f0782a" stroke="none"/></svg>';
const QIFIL_ACIQ_SVG = '<svg viewBox="0 0 40 48" fill="none" stroke="#f4a548" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M11 15v-1a9 9 0 0 1 18 0v7"/><rect x="4" y="21" width="32" height="23" rx="6"/><path d="M20 39C11 33 11 26 15.5 26C18 26 19.5 27.5 20 29C20.5 27.5 22 26 24.5 26C29 26 29 33 20 39Z" fill="#f0782a" stroke="none"/></svg>';

const cari = cariOyuncu();
const yol = `masalar/${MASA_NOMRESI}/chat`;
// Gizli mesajlar ayrı yola yazılır: hər oyunçunun öz "qutusu" var, yalnız onu dinləyir (ümumi çatda görünmür)
const gizliKok = `masalar/${MASA_NOMRESI}/gizli`;
const qutu = document.getElementById("mesajlar");
const inp = document.getElementById("mesajInput");
const panel = document.getElementById("smayPanel");
let men = null;
// Çatda görünən oyunçuların adı → ID-si (kiminsə adına vurub yazanda həmin oyunçunu tanımaq üçün)
const adUid = new Map();
if (cari && cari.docId && cari.username) adUid.set(cari.username, cari.docId);

// ---- BLOK: bloklanmış oyunçunun çatdakı yazıları gizlədilir (profil-kart.js window.blokluMu verir) ----
const blokdaMi = (uid) => !!(uid && window.blokluMu && window.blokluMu(uid));
// Sətrə yazanın uid-i yazılır və bloklusa gizlədilir
function blokGizle(el, uid) {
  if (!el) return;
  el.dataset.muid = uid || "";
  el.style.display = blokdaMi(uid) ? "none" : "";
}
// Blok siyahısı dəyişəndə çatdakı bütün sətirlər yenidən yoxlanılır (blokdan çıxarılanda köhnə yazılar qayıdır)
document.addEventListener("blok-deyisdi", () => {
  qutu.querySelectorAll("[data-muid]").forEach((el) => {
    el.style.display = blokdaMi(el.dataset.muid) ? "none" : "";
  });
  qutu.scrollTop = qutu.scrollHeight;
});

// Çatda ad rəngi: TOP-10 da olan oyunçunun adı TOP lentinin sarı tonunda, qalanlar əvvəlki kimi
const adRengiTop = (uid, cins, vip) => (topMu(uid) ? TOP_RENG : adRengi(cins, vip));
// TOP siyahısı dəyişəndə çatda artıq yazılmış mesajların ad rəngləri də avtomatik yenilənir
topDeyis(() => {
  qutu.querySelectorAll(".mad[data-uid]").forEach((el) => {
    el.style.color = adRengiTop(el.dataset.uid, el.dataset.cins, el.dataset.vip === "1");
  });
});

// Mesaj kiminsə adına yazılıbsa ("Ad, ..." ilə başlayırsa) həmin oyunçunun ID-sini qaytarır, yoxsa null
function mesajHedefi(m) {
  if (m.hedefUid) return m.hedefUid;
  const metn = String(m.metn || "");
  let tapilan = null, uzun = 0;
  for (const [ad, uid] of adUid) {
    if (uid !== m.uid && ad.length > uzun && metn.startsWith(ad + ",")) { tapilan = uid; uzun = ad.length; }
  }
  return tapilan;
}

// Çatda ada toxunanda da, profil kartındakı mavi məktub düyməsində də bu işləyir.
// - Menyuda "Gizli" seçilibsə (sexsi-mesaj.js): həmin oyunçu gizli yazının hədəfi olur, mesaj ona gizli gedir.
// - Seçilməyibsə: yazı xanasına "Ad, " əlavə olunur (həmin oyunçuya müraciət, əvvəlki kimi).
function hedefeYaz(ad, uid) {
  if (!ad) return;
  if (uid && window.SexsiMesaj && window.SexsiMesaj.sec && window.SexsiMesaj.sec(uid, ad)) {
    inp.focus();
    return;
  }
  if (uid) adUid.set(ad, uid); // oyunçu hələ çatda yazmasa belə mesajın kimə getdiyi bilinsin
  const mur = ad + ", ";
  if (!inp.value.startsWith(mur)) inp.value = mur + inp.value;
  inp.focus();
}
window.CatHedef = hedefeYaz;

// Kimsə mənim adıma vurub mənə yazanda (və ya mənə gizli yazanda) çalınan səs (sesler/mesaj.mp3)
const mesajSesi = new Audio("sesler/mesaj.mp3");
mesajSesi.preload = "auto";
let sesHazir = false;
function sesHazirla() {
  if (sesHazir) return;
  sesHazir = true;
  mesajSesi.muted = true;
  mesajSesi.play().then(() => { mesajSesi.pause(); mesajSesi.currentTime = 0; mesajSesi.muted = false; }).catch(() => { mesajSesi.muted = false; sesHazir = false; });
}
// Brauzer icazəsi üçün ilk toxunuşda səs "hazırlanır" (raund.js-dəki növbə səsi kimi)
["pointerdown", "touchend", "click"].forEach((o) => document.addEventListener(o, sesHazirla, { passive: true }));
function mesajSesiCal() {
  try {
    mesajSesi.currentTime = 0;
    const p = mesajSesi.play();
    if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}
// Çatın ilk yüklənməsi bitənə qədər (köhnə mesajlar gələndə) səs çalınmır
let catYuklendi = false;

if (cari && cari.docId) {
  onSnapshot(doc(fsdb, "users", cari.docId), (s) => {
    men = s.data();
    if (men && men.username) adUid.set(men.username, cari.docId);
    if (men && men.banned) {
      alert("Admin tərəfindən ban olunmusunuz!");
      localStorage.removeItem("currentUser");
      location.href = "index.html";
    }
  });
}

// Bütün oyuna məcburi yeniləmə (Force Reload) dinləyicisi
let ilkYenilemeYuklendi = false;
onValue(ref(rtdb, "sistem/yenileme"), (s) => {
  if (!ilkYenilemeYuklendi) {
    ilkYenilemeYuklendi = true;
    return;
  }
  if (s.exists()) {
    location.replace("oyun.html?masa=" + MASA_NOMRESI + "&v=" + Date.now());
  }
});

// Admin tərəfindən masadan atılma (Kick) dinləyicisi
if (cari && cari.docId) {
  onValue(ref(rtdb, `sistem/kick/${cari.docId}`), (s) => {
    if (s.exists() && s.val() > Date.now() - 10000) {
      alert("Admin tərəfindən masadan çıxarıldınız!");
      location.href = "profil.html";
    }
  });
}

const sekiller = {};
function sekil(uid) {
  if (!sekiller[uid]) sekiller[uid] = getDoc(doc(fsdb, "users", uid)).then((s) => (s.data() || {}).avatar || "").catch(() => "");
  return sekiller[uid];
}

// Şəkil: toxunanda həmin oyunçunun profil kartı açılır (öz şəklin olsa öz kartın)
function fotoVer(f, uid) {
  f.style.backgroundImage = 'url("images/avatar/nophoto.svg")';
  if (uid) {
    f.dataset.uid = uid;
    f.style.cursor = "pointer";
    f.onclick = () => { if (window.ProfilKart) window.ProfilKart.ac(uid); };
    sekil(uid).then((u) => { if (u) f.style.backgroundImage = `url("${String(u).replace(/"/g, "%22")}")`; });
  }
}

// ---- Musiqi qoşana +9 xal: qoşma bildirişi gələndə (yalnız təzə bildirişə, bir dəfə) ----
const PUSH_CHARS = "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";
function pushVaxti(key) {
  let t = 0;
  for (let i = 0; i < 8; i++) t = t * 64 + PUSH_CHARS.indexOf(key.charAt(i));
  return t;
}
let serverOffset = 0;
onValue(ref(rtdb, ".info/serverTimeOffset"), (x) => { serverOffset = x.val() || 0; });

function musiqiXalVer(key) {
  if (!cari || !cari.docId || !window.Xallar) return;
  if (Date.now() + serverOffset - pushVaxti(key) > 30000) return; // köhnə bildiriş (səhifə yenilənəndə təkrar oxunur)
  let list = [];
  try { list = JSON.parse(localStorage.getItem("xalMusiqi") || "[]"); } catch (e) {}
  if (list.includes(key)) return;
  list.push(key);
  localStorage.setItem("xalMusiqi", JSON.stringify(list.slice(-50)));
  window.Xallar.musiqiQosdu(cari.docId);
  toast("+9 musiqi xalı");
}

// Klip bildirişi sətri: [qoşanın şəkli] ♫ mahnının adı  (kiminsə adına olsa:  » [onun şəkli])
// Ad uzundursa sığan qədəri görünür, sonu "…" olur; ox və hədəfin şəkli həmişə yerində qalır.
// Kiminsə adına qoşulmayıbsa ox və ikinci şəkil çıxmır, sonu boş qalır.
const musiqiSatirlari = {};
function musiqiSatiri(m) {
  const d = document.createElement("div");
  d.className = "mesaj";
  const f = document.createElement("div");
  f.className = "mfoto";
  fotoVer(f, m.uid);

  const g = document.createElement("div");
  g.className = "klip-musiqi";
  g.style.cssText = "display:flex!important;flex-wrap:nowrap!important;align-items:center!important;gap:2.4vw!important;min-width:0!important;background:none!important;border:0!important;padding:0!important;box-shadow:none!important;";

  // Not ikonu (ölçüsü _olcu-da qurulur)
  const nt = document.createElement("div");
  nt.style.cssText = "flex:none;display:flex;align-items:center;justify-content:center;";
  nt.innerHTML = NOTA_SVG;

  // Mahnının adı: uzundursa sığan qədəri görünür, qalanı "…"
  const ks = document.createElement("span");
  ks.textContent = m.metn;
  ks.style.cssText = "flex:0 1 auto!important;min-width:0!important;overflow:hidden!important;white-space:nowrap!important;text-overflow:ellipsis!important;color:#777;font-weight:400;line-height:1.2;";

  g.append(nt, ks);

  // Yalnız kiminsə adına qoşulubsa: yaşıl ox + onun şəkli. Yoxdursa sonu boş qalır.
  let ox = null;
  if (m.hedef) {
    ox = document.createElement("span");
    ox.style.cssText = "flex:none;display:flex;align-items:center;";
    ox.innerHTML = OX_SVG;
    const f2 = document.createElement("div");
    f2.className = "mfoto";
    f2.style.cssText = "flex:none!important;";
    fotoVer(f2, m.hedef);
    g.append(ox, f2);
  }

  d.append(f, g);

  // Ölçülər: qoşanın şəkli (.mfoto) nə qədərdirsə ona görə (sətir yerləşdirildikdən sonra)
  d._olcu = () => {
    const w = f.offsetWidth || 40;
    nt.style.width = nt.style.height = Math.round(w * 0.62) + "px";
    const ns = nt.querySelector("svg");
    if (ns) { ns.style.width = "100%"; ns.style.height = "100%"; ns.style.display = "block"; }
    ks.style.fontSize = Math.round(w * 0.42) + "px";
    if (ox) {
      const s = ox.querySelector("svg");
      if (s) { s.style.width = s.style.height = Math.round(w * 0.42) + "px"; }
    }
    // Qutunun maksimum eni: sətir eni - qoşanın şəkli - boşluqlar (ox və hədəf şəkli həmişə sığsın)
    const tam = qutu.clientWidth || window.innerWidth;
    g.style.maxWidth = Math.max(60, tam - w - 24) + "px";
  };
  return d;
}

// ---- Təpik sətirləri (tepik-baglanti.js chat yoluna isTepikNotice kimi yazır) ----
//  vur : [vuran] təpik » [vurulan] (yaşıl qalxan düyməsi: bonusla qorumaq)
//  at  : [atan] qapı » [atılan]     (təpiklə masadan çıxarıldı)
//  qoru: [qoruyan] qalxan » [qorunan]
function tepikSatiri(m) {
  const d = document.createElement("div");
  d.className = "mesaj";
  const f = document.createElement("div");
  f.className = "mfoto";
  fotoVer(f, m.uid);

  const g = document.createElement("div");
  g.className = "tepik-sat";
  g.style.cssText = "display:flex;flex-wrap:nowrap;align-items:center;gap:2.4vw;min-width:0;max-width:80vw;min-height:7.8vw;";

  // İkon qutusu: ölçü aşağıda şəklin (.mfoto) eninə görə qurulur
  const ik = document.createElement("div");
  ik.style.cssText = "flex:none;display:flex;align-items:center;justify-content:center;";
  ik.innerHTML = m.tip === "vur" ? BOT_SVG : m.tip === "at" ? KAPI_SVG : QALXAN_SVG;

  const ox = document.createElement("span");
  ox.style.cssText = "flex:none;display:flex;align-items:center;";
  ox.innerHTML = OX_SVG;

  const f2 = document.createElement("div");
  f2.className = "mfoto";
  f2.style.cssText = "flex:none!important;";
  fotoVer(f2, m.hedef);

  g.append(ik, ox, f2);

  let btn = null, un = null, tm = null;
  if (m.tip === "vur") {
    btn = document.createElement("button");
    btn.type = "button";
    btn.innerHTML = QALXAN_YASIL_SVG;
    btn.style.cssText = "flex:none;border:0;padding:0;margin-left:1vw;display:flex;align-items:center;justify-content:center;background:#e3efd2;opacity:.4;touch-action:manipulation;";
    btn.onclick = () => {
      if (btn.dataset.aktiv === "1" && window.TepikVur) window.TepikVur.qoru(m.hedef);
    };
    g.appendChild(btn);
    // Düymə yalnız bu təpik hələ qüvvədədirsə (qorunmayıb, 30 saniyə bitməyib) aktivdir
    const bit = () => {
      btn.dataset.aktiv = "0";
      btn.style.opacity = ".4";
      clearTimeout(tm);
      if (un) { un(); un = null; }
    };
    un = onValue(ref(rtdb, "tepik/" + m.hedef), (s) => {
      const v = s.val(), n = Date.now() + serverOffset;
      if (v && m.baslama && v.baslama === m.baslama && !v.xilas && v.terkVaxti > n) {
        btn.dataset.aktiv = "1";
        btn.style.opacity = "1";
        clearTimeout(tm);
        tm = setTimeout(bit, v.terkVaxti - n);
      } else bit();
    });
  }

  d.append(f, g);

  // Ölçülər: şəkil (.mfoto) nə qədərdirsə ona görə (sətir yerləşdirildikdən sonra)
  d._olcu = () => {
    const w = f.offsetWidth || 40;
    const ikW = Math.round(w * 0.85);
    ik.style.width = ik.style.height = ikW + "px";
    const svg = ik.querySelector("svg");
    if (svg) { svg.style.width = "100%"; svg.style.height = "100%"; }
    const oxs = ox.querySelector("svg");
    if (oxs) { oxs.style.width = Math.round(w * 0.42) + "px"; oxs.style.height = Math.round(w * 0.42) + "px"; }
    if (btn) {
      btn.style.width = Math.round(w * 0.95) + "px";
      btn.style.height = Math.round(w * 0.75) + "px";
      btn.style.borderRadius = Math.round(w * 0.4) + "px";
      const bs = btn.querySelector("svg");
      if (bs) { bs.style.width = Math.round(w * 0.42) + "px"; bs.style.height = Math.round(w * 0.48) + "px"; }
    }
  };
  return d;
}

// ---- Hədiyyə sətirləri (hediyye.js chat yoluna isHediyyeNotice kimi yazır) ----
//  [göndərən] [hədiyyənin şəkli] xN » [alan]
//  Hədiyyənin şəkli mesajın içində (img) gəlir, ona görə hediyye.js-ə yeni hədiyyə əlavə edəndə burada heç nə dəyişmir.
//  Eyni hədiyyə ardıcıl göndəriləndə yeni sətir açılmır, mövcud sətirdəki say (xN) artır (onChildChanged).
const hediyyeSatirlari = {};
function hediyyeSatiri(m) {
  const d = document.createElement("div");
  d.className = "mesaj";
  const f = document.createElement("div");
  f.className = "mfoto";
  fotoVer(f, m.uid);

  const g = document.createElement("div");
  g.className = "hediyye-sat";
  g.style.cssText = "display:flex;flex-wrap:nowrap;align-items:center;gap:2.4vw;min-width:0;max-width:80vw;min-height:7.8vw;";

  // Hədiyyənin şəkli (yüklənməsə əvvəl əsas şəklə, o da olmasa emojiyə keçir)
  const ik = document.createElement("div");
  ik.style.cssText = "flex:none;display:flex;align-items:center;justify-content:center;";
  const im = document.createElement("img");
  im.alt = "";
  im.style.cssText = "width:100%;height:100%;object-fit:contain;display:block;pointer-events:none;";
  let ikinciDene = false;
  const emoji = () => {
    ik.textContent = m.e || "🎁";
    ik.style.fontSize = "5.6vw";
    ik.style.lineHeight = "1";
  };
  im.onerror = () => {
    if (!ikinciDene && m.img0 && im.getAttribute("src") !== m.img0) { ikinciDene = true; im.src = m.img0; }
    else emoji();
  };
  if (m.img) im.src = m.img; else if (m.img0) im.src = m.img0; else emoji();
  if (!ik.firstChild) ik.appendChild(im);

  // Say: x5, x3 ... (1-dirsə görünmür). Yaşıl rəngdə.
  const say = document.createElement("span");
  say.style.cssText = "flex:none;color:#7cc92f;font-weight:800;font-size:5.2vw;line-height:1;";

  const ox = document.createElement("span");
  ox.style.cssText = "flex:none;display:flex;align-items:center;";
  ox.innerHTML = OX_SVG;

  const f2 = document.createElement("div");
  f2.className = "mfoto";
  f2.style.cssText = "flex:none!important;";
  fotoVer(f2, m.hedef);

  g.append(ik, say, ox, f2);
  d.append(f, g);

  const sayYaz = (c) => {
    c = Number(c) || 1;
    say.textContent = c > 1 ? "x" + c : "";
    say.style.display = c > 1 ? "" : "none";
  };
  sayYaz(m.c);

  // Sonradan say və ya şəkil dəyişəndə (hediyye.js yeniləyir) sətir yenilənir
  d._yenile = (yeni) => {
    sayYaz(yeni.c);
    if (yeni.img && im.isConnected && im.getAttribute("src") !== yeni.img) im.src = yeni.img;
  };

  // Ölçülər: şəkil (.mfoto) nə qədərdirsə ona görə (sətir yerləşdirildikdən sonra)
  d._olcu = () => {
    const w = f.offsetWidth || 40;
    const ikW = Math.round(w * 0.85);
    ik.style.width = ik.style.height = ikW + "px";
    const oxs = ox.querySelector("svg");
    if (oxs) { oxs.style.width = Math.round(w * 0.42) + "px"; oxs.style.height = Math.round(w * 0.42) + "px"; }
    say.style.fontSize = Math.round(w * 0.5) + "px";
  };
  return d;
}

// ---- Məftun sətirləri (profil-kart.js chat yoluna isMeftunNotice kimi yazır; yeni formatda tip + hedef + q olur) ----
//  tip "ol"  : [hərəkət edən] bağlı qıfıl  "valeh olmağa başladı" ❤N [o biri oyunçu]
//  tip "terk": [hərəkət edən] açıq qıfıl   "aşiqini tərk etdi"    ❤N [o biri oyunçu]
//  Köhnə mesajlarda (tip yoxdur) əvvəlki çəhrayı yazı qalır.
function meftunSatiri(m) {
  const d = document.createElement("div");
  d.className = "mesaj";
  const f = document.createElement("div");
  f.className = "mfoto";
  fotoVer(f, m.uid);

  const g = document.createElement("div");
  g.className = "meftun-sat";
  g.style.cssText = "display:flex;flex-wrap:nowrap;align-items:center;gap:2.4vw;min-width:0;max-width:80vw;min-height:7.8vw;";

  // Qıfıl ikonu (ölçü aşağıda şəklin eninə görə qurulur)
  const qf = document.createElement("div");
  qf.style.cssText = "flex:none;display:flex;align-items:center;justify-content:center;";
  qf.innerHTML = m.tip === "terk" ? QIFIL_ACIQ_SVG : QIFIL_BAGLI_SVG;

  // Yazı və altında ürək + say
  const tb = document.createElement("div");
  tb.style.cssText = "flex:0 1 auto;min-width:0;display:flex;flex-direction:column;justify-content:center;";
  const tx = document.createElement("span");
  tx.style.cssText = "color:#777;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.15;font-weight:400;";
  tx.textContent = m.tip === "terk" ? "aşiqini tərk etdi" : "valeh olmağa başladı";
  const ur = document.createElement("div");
  ur.style.cssText = "display:flex;align-items:center;gap:1.2vw;line-height:1;";
  const him = document.createElement("img");
  him.src = "images/profil/tek_urek.png";
  him.alt = "";
  him.style.cssText = "display:block;height:auto;pointer-events:none;";
  const say = document.createElement("span");
  say.style.cssText = "color:#777;font-weight:400;line-height:1;";
  say.textContent = String(Number(m.q) || 0);
  ur.append(him, say);
  tb.append(tx, ur);

  const f2 = document.createElement("div");
  f2.className = "mfoto";
  f2.style.cssText = "flex:none!important;";
  fotoVer(f2, m.hedef);

  g.append(qf, tb, f2);
  d.append(f, g);

  // Ölçülər: şəkil (.mfoto) nə qədərdirsə ona görə (sətir yerləşdirildikdən sonra)
  d._olcu = () => {
    const w = f.offsetWidth || 40;
    qf.style.width = Math.round(w * 0.62) + "px";
    const qs = qf.querySelector("svg");
    if (qs) { qs.style.width = "100%"; qs.style.height = "auto"; qs.style.display = "block"; }
    tx.style.fontSize = Math.round(w * 0.34) + "px";
    say.style.fontSize = Math.round(w * 0.4) + "px";
    him.style.width = Math.round(w * 0.4) + "px";
  };
  return d;
}

// Mesaja sonradan "hedef" əlavə olunanda (kiminsə adına qoşulduqda) həmin sətir yenilənir.
// Hədiyyə sətrində isə say (xN) artanda yenilənir.
onChildChanged(query(ref(rtdb, yol), limitToLast(SON_MESAJ_SAYI)), (s) => {
  const m = s.val();
  if (!m) return;

  if (m.isHediyyeNotice) {
    const sat = hediyyeSatirlari[s.key];
    if (sat && sat.isConnected && sat._yenile) sat._yenile(m);
    return;
  }

  const köhnə = musiqiSatirlari[s.key];
  if (!m.isMusicNotice || !köhnə || !köhnə.isConnected) return;
  const yeni = musiqiSatiri(m);
  blokGizle(yeni, m.uid);
  köhnə.replaceWith(yeni);
  musiqiSatirlari[s.key] = yeni;
  yeni._olcu();
  requestAnimationFrame(() => { yeni._olcu(); qutu.scrollTop = qutu.scrollHeight; });
});

onChildAdded(query(ref(rtdb, yol), limitToLast(SON_MESAJ_SAYI)), (s) => {
  const m = s.val();
  if (!m) return;
  const d = document.createElement("div");
  d.className = "mesaj";

  // Hədiyyə bildirişi (bütün masada görünür): [göndərən] [hədiyyə] xN » [alan]
  if (m.isHediyyeNotice) {
    const sat = hediyyeSatiri(m);
    blokGizle(sat, m.uid);
    hediyyeSatirlari[s.key] = sat;
    qutu.appendChild(sat);
    sat._olcu();
    while (qutu.children.length > 60) qutu.removeChild(qutu.firstChild);
    qutu.scrollTop = qutu.scrollHeight;
    requestAnimationFrame(() => { sat._olcu(); qutu.scrollTop = qutu.scrollHeight; });
    return;
  }

  // Təpik bildirişi (bütün masada görünür): vurdu / masadan atıldı / qorudu
  if (m.isTepikNotice) {
    const sat = tepikSatiri(m);
    blokGizle(sat, m.uid);
    qutu.appendChild(sat);
    sat._olcu();
    while (qutu.children.length > 60) qutu.removeChild(qutu.firstChild);
    qutu.scrollTop = qutu.scrollHeight;
    requestAnimationFrame(() => { sat._olcu(); qutu.scrollTop = qutu.scrollHeight; });
    return;
  }

  // Klip qoşulma bildirişi (bütün masada görünür): qoşan oyunçunun şəkli + klipin adı (+ kimin adına olduğu)
  if (m.isMusicNotice) {
    window.__sonDJ = { uid: m.uid, key: s.key }; // hədiyyə xalı üçün: son musiqini kim qoşub
    if (cari && m.uid === cari.docId) {
      musiqiXalVer(s.key);
      // Kiminsə adına qoşulubsa və bildirişdə hələ yoxdursa, əlavə et (klip.js dəyişməsə də işləyir)
      if (!m.hedef && window.__klipHedef && Date.now() + serverOffset - pushVaxti(s.key) <= 30000) {
        update(ref(rtdb, yol + "/" + s.key), { hedef: window.__klipHedef }).catch(() => {});
      }
    }
    const sat = musiqiSatiri(m);
    blokGizle(sat, m.uid);
    musiqiSatirlari[s.key] = sat;
    qutu.appendChild(sat);
    sat._olcu();
    while (qutu.children.length > 60) qutu.removeChild(qutu.firstChild);
    qutu.scrollTop = qutu.scrollHeight;
    requestAnimationFrame(() => { sat._olcu(); qutu.scrollTop = qutu.scrollHeight; });
    return;
  }

  // Məftun bildirişi: kim kimə məftun oldu / kim tərk etdi
  if (m.isMeftunNotice) {
    // Yeni format (tip + hedef var): [şəkil] qıfıl "yazı" ❤N [şəkil]
    if (m.tip && m.hedef) {
      const sat = meftunSatiri(m);
      blokGizle(sat, m.uid);
      qutu.appendChild(sat);
      sat._olcu();
      while (qutu.children.length > 60) qutu.removeChild(qutu.firstChild);
      qutu.scrollTop = qutu.scrollHeight;
      requestAnimationFrame(() => { sat._olcu(); qutu.scrollTop = qutu.scrollHeight; });
      return;
    }
    // Köhnə format: əvvəlki kimi çəhrayı yazı
    const f = document.createElement("div");
    f.className = "mfoto";
    fotoVer(f, m.uid);
    const g = document.createElement("div");
    g.className = "mgovde klip-bildiris";
    g.style.cssText = "background:#fff0f6;border-color:#f06aa8;";
    g.textContent = m.metn;
    d.append(f, g);
    blokGizle(d, m.uid);
    qutu.appendChild(d);
    while (qutu.children.length > 60) qutu.removeChild(qutu.firstChild);
    qutu.scrollTop = qutu.scrollHeight;
    return;
  }

  // Profilsiz "Admin" elanı və ya qovulma bildirişi:
  if (m.isAdminBroadcast) {
    const yazilanSoz = m.metn || m.text || m.mesaj || "";
    const g = document.createElement("div");
    g.className = "mgovde";
    g.style.cssText = "background:#fffbeb; border:1.5px solid #f59e0b; border-radius:12px; padding:7px 12px; width:100%;";
    const a = document.createElement("span");
    a.className = "mad";
    a.style.cssText = "color:#dc2626; font-weight:800;";
    a.textContent = "🛡️ Admin: ";
    const t = document.createElement("span");
    t.style.cssText = "color:#111827; font-weight:700;";
    t.textContent = yazilanSoz;
    g.append(a, t);
    d.append(g);
    qutu.appendChild(d);
    while (qutu.children.length > 60) qutu.removeChild(qutu.firstChild);
    qutu.scrollTop = qutu.scrollHeight;
    return;
  }

  const f = document.createElement("div");
  f.className = "mfoto";
  fotoVer(f, m.uid);
  const g = document.createElement("div");
  if (m.ad && m.uid) adUid.set(m.ad, m.uid);
  // Kiminsə adına vurub yazılıbsa və bu yazışmada mən varamsa (mən yazmışam və ya mənə yazılıb):
  // mesaj qalın qara yazı ilə görünür. Başqalarının öz aralarındakı yazışması sadə qalır.
  const hed = mesajHedefi(m);
  const menimle = !!(cari && cari.docId && hed && (m.uid === cari.docId || hed === cari.docId));
  // Mənə yazılan təzə mesaj (başqasından, köhnə tarixçə deyil) → səs dərhal çalınır (bloklu oyunçudan səs çalınmır)
  if (catYuklendi && cari && cari.docId && hed === cari.docId && m.uid !== cari.docId && !blokdaMi(m.uid) && Date.now() + serverOffset - pushVaxti(s.key) <= 30000) mesajSesiCal();
  g.className = "mgovde mkart" + (m.cins === "q" ? " qiz" : "") + (menimle ? " mene" : "");
  const a = document.createElement("span");
  a.className = "mad";
  // Ad rəngi: TOP-10 oyunçularda sarı (TOP lentinin tonu). data-* sonradan TOP dəyişəndə rəngi yeniləmək üçündür
  a.dataset.uid = m.uid || "";
  a.dataset.cins = m.cins || "";
  a.dataset.vip = m.vip ? "1" : "";
  a.style.color = adRengiTop(m.uid, m.cins, m.vip);
  a.textContent = m.ad + ": ";   // VIP oyunçunun adından əvvəl tac ikonu çıxmır (VIP rəngi qalır)
  // Ada toxunanda: Gizli seçilibsə həmin oyunçuya gizli yazılır, yoxsa yazı xanasına "Ad, " əlavə olunur
  if (!cari || m.uid !== cari.docId) {
    a.style.cursor = "pointer";
    a.onclick = () => hedefeYaz(m.ad, m.uid);
  }
  const t = document.createElement("span");
  t.textContent = m.metn;
  // Hər mesajın altında "Tərcüməni göstər" sətri (hələlik yalnız yazı)
  const tr = document.createElement("span");
  tr.className = "mtercume";
  tr.textContent = "Tərcüməni göstər";
  g.append(a, t, tr);
  d.append(f, g);
  blokGizle(d, m.uid);
  qutu.appendChild(d);
  while (qutu.children.length > 60) qutu.removeChild(qutu.firstChild);
  qutu.scrollTop = qutu.scrollHeight;
});

// Çatın ilk yükü (son mesajlar) gəlib bitəndən sonra gələn mesajlar "təzə" sayılır
onValue(query(ref(rtdb, yol), limitToLast(SON_MESAJ_SAYI)), () => { catYuklendi = true; }, { onlyOnce: true });

// Səs mesajı oynadıcısı: ▶/⏸ düyməsi + irəliləyiş xətti + müddət (eyni anda yalnız bir səs oxunur)
let aktivSes = null;
function sesOynadici(m) {
  const w = document.createElement("div");
  w.style.cssText = "display:flex;align-items:center;gap:2vw;min-width:46vw;margin-top:.6vw;";
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = "▶";
  b.style.cssText = "flex:none;width:9vw;height:9vw;border:0;border-radius:50%;background:#7b5bd6;color:#fff;font-size:3.6vw;padding:0;display:flex;align-items:center;justify-content:center;touch-action:manipulation;";
  const pr = document.createElement("div");
  pr.style.cssText = "flex:1;height:1.4vw;background:#d9cdf7;border-radius:1vw;overflow:hidden;";
  const dol = document.createElement("div");
  dol.style.cssText = "height:100%;width:0;background:#7b5bd6;";
  pr.appendChild(dol);
  const sr = document.createElement("span");
  const fmt = (x) => Math.floor(x / 60) + ":" + ("0" + Math.floor(x % 60)).slice(-2);
  sr.style.cssText = "flex:none;font-size:3.2vw;color:#5b4a8e;font-weight:700;";
  sr.textContent = fmt(Number(m.sure) || 0);
  w.append(b, pr, sr);
  let au = null;
  const sifirla = () => { b.textContent = "▶"; dol.style.width = "0"; };
  b.onclick = () => {
    if (!au) {
      au = new Audio(m.ses);
      au.ontimeupdate = () => { dol.style.width = Math.min(100, (au.currentTime / (Number(m.sure) || au.duration || 1)) * 100) + "%"; };
      au.onended = sifirla;
    }
    if (au.paused) {
      if (aktivSes && aktivSes !== au) { aktivSes.pause(); if (aktivSes._sifirla) aktivSes._sifirla(); }
      au._sifirla = sifirla;
      aktivSes = au;
      au.play().catch(() => {});
      b.textContent = "⏸";
    } else {
      au.pause();
      b.textContent = "▶";
    }
  };
  return w;
}

// Gizli səs mesajı göndərmək (sexsi-mesaj.js-dəki 🎤 düyməsi bunu çağırır)
window.CatGizliSes = function (o) {
  if (!o || !o.to || !o.data || !men || !cari) return;
  if (men.mutedUntil && Number(men.mutedUntil) > Date.now()) { toast("Admin tərəfindən chatda susdurulmusunuz"); return; }
  if (!window.SexsiMesaj || !window.SexsiMesaj.icazeVarmi(o.to)) { toast("Bu oyunçuya gizli yazmaq üçün şəxsi mesajı açmalısan"); return; }
  const mesaj = {
    uid: cari.docId,
    ad: men.username,
    vip: vipMi(men),
    cins: cinsTap(men.gender),
    metn: "🎤 Səs mesajı",
    ses: o.data,
    sure: o.sure,
    gizli: true,
    hedefUid: o.to,
    hedefAd: o.ad || "",
    vaxt: serverTimestamp()
  };
  push(ref(rtdb, `${gizliKok}/${o.to}`), mesaj);
  push(ref(rtdb, `${gizliKok}/${cari.docId}`), mesaj);
};

// ---- GİZLİ MESAJLAR ----
// Hər oyunçu yalnız öz qutusunu (masalar/N/gizli/MENİM_ID) dinləyir. Göndərən mesajı həm qarşı tərəfin, həm də öz qutusuna yazır.
// Mesaj fərqli fonla ("sxm-gizli", sexsi-mesaj.js verir) görünür. Mənə gələn təzə gizli mesajda səs çalınır
// və göndərənə cavab yazmaq icazəsi açılır (o rejimi almasa belə).
let gizliYuklendi = false;
if (cari && cari.docId) {
  const menimQutu = ref(rtdb, `${gizliKok}/${cari.docId}`);

  onChildAdded(query(menimQutu, limitToLast(SON_MESAJ_SAYI)), (s) => {
    const m = s.val();
    if (!m || !m.uid) return;
    const menYazdim = m.uid === cari.docId;
    const teze = gizliYuklendi && Date.now() + serverOffset - pushVaxti(s.key) <= 30000;
    if (m.ad && m.uid) adUid.set(m.ad, m.uid);

    // Mənə gələn təzə gizli mesaj: cavab icazəsi + səs (bloklu oyunçudan səs çalınmır)
    if (!menYazdim && teze) {
      if (window.SexsiMesaj && window.SexsiMesaj.gelen) window.SexsiMesaj.gelen(m.uid, m.ad);
      if (!blokdaMi(m.uid)) mesajSesiCal();
    }

    const d = document.createElement("div");
    d.className = "mesaj";
    const f = document.createElement("div");
    f.className = "mfoto";
    fotoVer(f, m.uid);
    const g = document.createElement("div");
    g.className = "mgovde mkart" + (m.cins === "q" ? " qiz" : "") + " mene " + (window.SexsiMesaj ? window.SexsiMesaj.gizliSinif(true) : "sxm-gizli");
    const a = document.createElement("span");
    a.className = "mad";
    a.dataset.uid = m.uid || "";
    a.dataset.cins = m.cins || "";
    a.dataset.vip = m.vip ? "1" : "";
    a.style.color = adRengiTop(m.uid, m.cins, m.vip);
    // Öz mesajımda "Ad → Kimə", gələn mesajda sadəcə göndərənin adı (VIP adından əvvəl tac ikonu yoxdur)
    a.textContent = m.ad + (menYazdim && m.hedefAd ? " → " + m.hedefAd : "") + ": ";
    if (!menYazdim) {
      a.style.cursor = "pointer";
      a.onclick = () => hedefeYaz(m.ad, m.uid);
    }
    if (m.ses && typeof m.ses === "string" && m.ses.length < 600000) {
      g.append(a, sesOynadici(m));
    } else {
      const t = document.createElement("span");
      t.textContent = m.metn;
      g.append(a, t);
    }
    d.append(f, g);
    blokGizle(d, m.uid);
    qutu.appendChild(d);
    while (qutu.children.length > 60) qutu.removeChild(qutu.firstChild);
    qutu.scrollTop = qutu.scrollHeight;
  });

  onValue(query(menimQutu, limitToLast(SON_MESAJ_SAYI)), () => { gizliYuklendi = true; }, { onlyOnce: true });
}

function gonder() {
  const metn = inp.value.trim();
  tanisYaz(metn, cari.docId);
  if (!metn || !men) return;

  if (men.mutedUntil && Number(men.mutedUntil) > Date.now()) {
    toast("Admin tərəfindən chatda susdurulmusunuz");
    return;
  }

  if (!vipMi(men) && /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(metn)) {
    toast("Smaylik göndərmək yalnız VIP üçündür");
    return;
  }

  // Hamı / Gizli seçimi (sexsi-mesaj.js-dən)
  const p = window.SexsiMesaj ? window.SexsiMesaj.param() : { gizli: false };
  if (p.gizli && !window.SexsiMesaj.icazeVarmi(p.to)) {
    toast("Bu oyunçuya gizli yazmaq üçün şəxsi mesajı açmalısan");
    return;
  }

  inp.value = "";
  const mesaj = {
    uid: cari.docId,
    ad: men.username,
    vip: vipMi(men),
    cins: cinsTap(men.gender),
    metn: metn.slice(0, 300),
    vaxt: serverTimestamp()
  };

  // Gizli mesaj: ümumi çata yox, qarşı tərəfin və öz qutuma yazılır
  if (p.gizli) {
    mesaj.gizli = true;
    mesaj.hedefUid = p.to;
    mesaj.hedefAd = p.ad || "";
    push(ref(rtdb, `${gizliKok}/${p.to}`), mesaj);
    push(ref(rtdb, `${gizliKok}/${cari.docId}`), mesaj);
    return;
  }

  // Kiminsə adına vurub yazılıbsa ("Ad, ..." ilə başlayırsa) həmin oyunçunun ID-si də mesaja yazılır
  const hedefUid = mesajHedefi(mesaj);
  if (hedefUid) mesaj.hedefUid = hedefUid;
  push(ref(rtdb, yol), mesaj);
}
document.getElementById("gonderBtn").onclick = gonder;
inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); gonder(); } });

"😀 😂 😍 😘 😎 🥰 😉 😢 😡 👍 🙏 🔥 ❤️ 💋 🍾 🎁".split(" ").forEach((e) => {
  const s = document.createElement("span");
  s.textContent = e;
  s.onclick = () => {
    if (!vipMi(men)) { toast("Smaylik göndərmək yalnız VIP üçündür"); return; }
    inp.value += e;
    inp.focus();
  };
  panel.appendChild(s);
});
document.getElementById("smayBtn").onclick = () => panel.classList.toggle("ac");

onValue(query(ref(rtdb, yol), limitToFirst(1)), (s) => { if (!s.exists()) qutu.innerHTML = ""; });

// Masa boşdursa (özümdən başqa oturan oyunçu yoxdursa) köhnə çat avtomatik silinir (gizli mesajlar da).
// (Hamı çıxanda çatda heç kim qalmır, ona görə təmizləmə növbəti girişdə edilir; nəticə eynidir.)
if (cari && cari.docId) {
  get(ref(rtdb, `masalar/${MASA_NOMRESI}/oturacaqlar`)).then((s) => {
    const v = s.val() || {};
    const baskasi = Object.values(v).some((o) => o && o.uid && o.uid !== cari.docId);
    if (!baskasi) {
      remove(ref(rtdb, yol)).catch(() => {});
      remove(ref(rtdb, gizliKok)).catch(() => {});
    }
  }).catch(() => {});
    }
