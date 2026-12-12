import { rtdb, fsdb } from "../core/firebase.js";
import { MASA_NOMRESI, OTURACAQ_SAYI } from "../core/config.js";
import { cariOyuncu, toast } from "./yardimci.js";
import { dostBolmesi } from "./dostlar.js";
import { ref, get, set, remove, onValue, push, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { doc, getDoc, updateDoc, deleteDoc, runTransaction, collection, query, where, getDocs, limit } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="css/masalar.css">');
document.head.insertAdjacentHTML("beforeend", `
  <style id="masalarNoSelect">
    #modalYer, #modalYer * {
      -webkit-user-select: none !important;
      -moz-user-select: none !important;
      -ms-user-select: none !important;
      user-select: none !important;
      -webkit-touch-callout: none !important;
    }
    #modalYer input, #modalYer textarea {
      -webkit-user-select: text !important;
      -moz-user-select: text !important;
      -ms-user-select: text !important;
      user-select: text !important;
      -webkit-touch-callout: default !important;
    }
    #modalYer .mk2 {
      width: min(94vw, 392px) !important;
      max-width: 392px !important;
      max-height: 86vh !important;
      border-radius: 22px !important;
      overflow: hidden !important;
    }
    #modalYer .mk2 .ic {
      padding: 16px 16px 12px !important;
      max-height: calc(86vh - 64px) !important;
      overflow-y: auto !important;
      box-sizing: border-box !important;
    }
    #modalYer .mk2 h2 {
      font-size: 18px !important;
      line-height: 1.25 !important;
      margin: 0 28px 6px 0 !important;
    }
    #modalYer .mk2 p {
      font-size: 12.5px !important;
      line-height: 1.42 !important;
      margin: 0 0 12px 0 !important;
      color: #6f6782 !important;
    }
    .mm-input {
      width: 100% !important;
      box-sizing: border-box !important;
      padding: 10px 12px !important;
      border-radius: 11px !important;
      border: 1.5px solid #7f57d8 !important;
      background: #ffffff !important;
      color: #241e33 !important;
      font-size: 13.5px !important;
      outline: none !important;
    }
    .mm-dash-btn {
      width: 100% !important;
      box-sizing: border-box !important;
      margin-top: 8px !important;
      padding: 9px 11px !important;
      border-radius: 11px !important;
      border: 1.5px dashed #c8b8f0 !important;
      background: #fcfbff !important;
      color: #5b3cc4 !important;
      font-weight: 700 !important;
      font-size: 13px !important;
      cursor: pointer !important;
      text-align: center !important;
    }
    .mm-dash-btn.danger {
      border-color: #f3c6c6 !important;
      background: #fffafa !important;
      color: #c62828 !important;
    }
    .mm-dash-btn.gold {
      border-color: #d6c5f0 !important;
      background: #faf8ff !important;
      color: #4f359b !important;
    }
    .mm-invite-row {
      display: flex !important;
      gap: 8px !important;
      align-items: center !important;
      margin-top: 12px !important;
    }
    .mm-invite-row .mm-input {
      flex: 1 !important;
      border-color: #c9c3d8 !important;
      font-size: 13px !important;
      padding: 9px 11px !important;
    }
    .mm-invite-btn {
      flex-shrink: 0 !important;
      padding: 9px 13px !important;
      border: 0 !important;
      border-radius: 10px !important;
      background: linear-gradient(135deg, #c6379c, #9a2bb5) !important;
      color: #ffffff !important;
      font-weight: 700 !important;
      font-size: 12.5px !important;
      cursor: pointer !important;
    }
    .mm-sub {
      margin-top: 12px !important;
      font-size: 13px !important;
      font-weight: 700 !important;
      color: #2d263d !important;
    }
    .mm-muted {
      margin-top: 4px !important;
      font-size: 12px !important;
      color: #7c748f !important;
    }
    #modalYer .mk2 .alt {
      display: flex !important;
      gap: 10px !important;
      padding: 10px 16px 14px !important;
      box-sizing: border-box !important;
    }
    #modalYer .mk2 .alt .ok {
      flex: 2.2 !important;
      border-radius: 12px !important;
      padding: 11px 12px !important;
      font-size: 14px !important;
      font-weight: 700 !important;
    }
    #modalYer .mk2 .alt .ig {
      flex: 1 !important;
      border-radius: 12px !important;
      padding: 11px 10px !important;
      font-size: 13.5px !important;
      font-weight: 700 !important;
    }
    #masaDevetOverlay {
      position: fixed;
      inset: 0;
      z-index: 2147483646;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: rgba(0, 0, 0, 0.62);
      font-family: 'Segoe UI', Roboto, Arial, sans-serif;
    }
    #masaDevetOverlay.open {
      display: flex;
    }
    .md-box {
      width: 100%;
      max-width: 340px;
      background: #ffffff;
      color: #231e30;
      border-radius: 18px;
      padding: 18px 16px;
      box-shadow: 0 16px 42px rgba(0, 0, 0, 0.35);
      text-align: center;
    }
    .md-title {
      font-size: 16px;
      font-weight: 700;
      margin-bottom: 8px;
      color: #2b2240;
    }
    .md-text {
      font-size: 14px;
      line-height: 1.45;
      color: #4b4360;
      margin-bottom: 16px;
    }
    .md-actions {
      display: flex;
      gap: 10px;
    }
    .md-btn {
      flex: 1;
      padding: 10px 12px;
      border: 0;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    .md-accept {
      background: linear-gradient(135deg, #7c4dff, #5e35b1);
      color: #fff;
    }
    .md-decline {
      background: #ece8f5;
      color: #38304d;
    }
  </style>
`);

const cari = cariOyuncu() || {};
const QIYMET = 5000, GUN30 = 30 * 86400000, ADMIN = "511";
const AYRILMA_LIMIT = 5000;
const $ = (id) => document.getElementById(id);
const xetaGoster = (e) => toast("Xəta: " + ((e && (e.message || (e.reason && e.reason.message))) || e) + (e && e.filename ? " [" + e.filename.split("/").pop() + ":" + e.lineno + "]" : ""));
window.addEventListener("unhandledrejection", xetaGoster);
window.addEventListener("error", xetaGoster);
const COIN = '<svg class="coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#f5b800"/><circle cx="12" cy="12" r="8" fill="#ffd84d" stroke="#d99a00" stroke-width="1.5"/><path d="M12 6l1.8 3.8 4.2.5-3.1 2.9.8 4.1L12 15.2 8.3 17.3l.8-4.1L6 10.3l4.2-.5z" fill="#d99a00"/></svg>';
const IK_O = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#cfcfcf"/><path d="M5 11C4 4 20 4 19 11C16 7 8 7 5 11Z" fill="#8c8c8c"/><circle cx="9" cy="13.5" r="1.2" fill="#fff"/><circle cx="15" cy="13.5" r="1.2" fill="#fff"/></svg>';
const IK_Q = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#cfcfcf"/><path d="M4 18C2 6 8 3 12 3C16 3 22 6 20 18C19 12 17 8 12 8C7 8 5 12 4 18Z" fill="#8c8c8c"/><circle cx="9" cy="13.5" r="1.2" fill="#fff"/><circle cx="15" cy="13.5" r="1.2" fill="#fff"/></svg>';

let serverOffset = 0;
onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => {
  serverOffset = Number(s.val() || 0);
});

async function hash(s) {
  if (!s) return "";
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("butulka:" + s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

async function melumat(n) {
  const s = await getDoc(doc(fsdb, "masalar", String(n)));
  const d = s.exists() ? s.data() : null;
  return d && d.bitis > Date.now() ? d : null;
}

const KK = "kilitK2";
const kilitKesh = new Map();
try { Object.entries(JSON.parse(localStorage.getItem(KK)) || {}).forEach(([k, v]) => kilitKesh.set(k, v)); } catch (e) {}
const kilitSaxla = () => { try { localStorage.setItem(KK, JSON.stringify(Object.fromEntries(kilitKesh))); } catch (e) {} };
const kilitOxu = (n) => { const k = kilitKesh.get(String(n)); return k ? k.v : undefined; };
const kilitYazBirbasa = (n, v) => {
  kilitKesh.set(String(n), { v: !!v, t: Date.now() });
  kilitSaxla();
  document.dispatchEvent(new CustomEvent("masaKilidDeyisdi", { detail: { masaNo: String(n), kilidli: !!v } }));
};
const kilidli = async (n) => {
  n = String(n);
  const k = kilitKesh.get(n);
  if (k && Date.now() - k.t < 30000) return k.v;
  const d = await melumat(n);
  const v = !!(d && d.parolHash);
  kilitKesh.set(n, { v, t: Date.now() });
  kilitSaxla();
  return v;
};

const SAHIB = "sahibMasalar_" + cari.docId;
const sahibOxu = () => { try { const x = JSON.parse(localStorage.getItem(SAHIB)); return Array.isArray(x) ? x.map(String) : []; } catch (e) { return []; } };
const sahibYaz = (a) => { try { localStorage.setItem(SAHIB, JSON.stringify([...new Set((a || []).map(String))])); } catch (e) {} };

async function menimAktivMasalarimiTap() {
  if (!cari.docId) return [];
  const kesh = sahibOxu();
  for (const n of kesh) {
    const d = await melumat(n);
    if (d && d.sahib === cari.docId) {
      return [{ id: String(n), data: d }];
    }
  }
  const q = await getDocs(query(collection(fsdb, "masalar"), where("sahib", "==", cari.docId)));
  const aktivler = q.docs
    .map((docSnap) => ({ id: String(docSnap.id), data: docSnap.data() }))
    .filter((item) => item.data && Number(item.data.bitis) > Date.now());
  sahibYaz(aktivler.map((x) => x.id));
  return aktivler;
}

function saylariHesabla(rawVal, ayrilmaVal = {}) {
  let o = 0;
  let q = 0;
  if (!rawVal || typeof rawVal !== "object") return { o: 0, q: 0 };

  const ayr = (ayrilmaVal && typeof ayrilmaVal === "object") ? ayrilmaVal : {};
  const indi = Date.now() + serverOffset;
  const items = Array.isArray(rawVal) ? rawVal : Object.values(rawVal);
  const gorulenUid = new Set();

  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const uid = item.uid !== undefined && item.uid !== null ? String(item.uid).trim() : "";
    if (!uid) continue;
    if (gorulenUid.has(uid)) continue;

    const ayrVaxt = Number(ayr[uid] || 0);
    if (ayrVaxt > 0 && (indi - ayrVaxt) >= AYRILMA_LIMIT) continue;

    gorulenUid.add(uid);

    const c = String(item.cins || item.gender || "").trim().toLowerCase();
    if (c === "q" || c === "qadin" || c === "qadın" || c === "female" || c === "f") {
      q++;
    } else {
      o++;
    }
  }
  return { o, q };
}

const sayKesh = new Map();

const SON = "sonMasalar_" + cari.docId;
function sonOxu() {
  try {
    const x = JSON.parse(localStorage.getItem(SON));
    if (Array.isArray(x)) return { a: x.map(String), t: 0 };
    if (x && Array.isArray(x.a)) return { a: x.a.map(String), t: Number(x.t) || 0 };
  } catch (e) {}
  return { a: [], t: 0 };
}
const sonlar = () => sonOxu().a;
function sonYaz(a, t) {
  try { localStorage.setItem(SON, JSON.stringify({ a: a.slice(0, 10), t })); } catch (e) {}
}
function sonFs(a, t) {
  if (!cari.docId) return;
  updateDoc(doc(fsdb, "users", cari.docId), { sonMasalar: a.slice(0, 10), sonMasalarT: t }).catch(() => {});
}
let sonYenile = null;
function sonaYaz(n) {
  const a = sonlar().filter((x) => x !== String(n)); a.unshift(String(n));
  const t = Date.now();
  sonYaz(a, t);
  sonFs(a, t);
}

(async () => {
  if (!cari.docId) return;
  try {
    const d = (await getDoc(doc(fsdb, "users", cari.docId))).data() || {};
    const L = sonOxu();
    const sT = Number(d.sonMasalarT) || 0;
    if (Array.isArray(d.sonMasalar) && d.sonMasalar.length && sT > L.t) {
      sonYaz(d.sonMasalar.map(String), sT);
      if (sonYenile) sonYenile();
    } else if (L.a.length && L.t > sT) {
      sonFs(L.a, L.t);
    } else if (L.a.length && !Array.isArray(d.sonMasalar)) {
      sonFs(L.a, L.t || Date.now());
    }
  } catch (e) {}
})();

export async function girisIcazesi(n) {
  n = String(n);
  const d = n === ADMIN ? null : await melumat(n);
  const ok = !d || !d.parolHash || d.sahib === cari.docId || sessionStorage.getItem("icaze_" + n) === d.parolHash;
  if (ok) sonaYaz(n);
  return ok;
}

async function git(n) {
  window.__masaCixir = true;
  sessionStorage.setItem("sonMasa", MASA_NOMRESI);
  try { sessionStorage.setItem("masaKecidiNoYukleme", "1"); } catch (e) {}
  try { sessionStorage.removeItem("masaYoneldirilir"); } catch (e) {}

  if (cari.docId) {
    const sid = sessionStorage.getItem(`tabSession_${cari.docId}`) || `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    try { sessionStorage.setItem(`tabSession_${cari.docId}`, sid); } catch (_) {}
    await set(ref(rtdb, `aktifOyun/${cari.docId}`), {
      sessionId: sid,
      masaNo: String(n),
      sonAktiv: serverTimestamp(),
      clientTime: Date.now()
    }).catch(() => {});
  }

  const temizle = (async () => {
    const yolu = `masalar/${MASA_NOMRESI}/oturacaqlar`;
    const hamisi = (await get(ref(rtdb, yolu))).val() || {};
    await Promise.all(Object.keys(hamisi)
      .filter((k) => hamisi[k] && String(hamisi[k].uid) === String(cari.docId))
      .map((k) => remove(ref(rtdb, `${yolu}/${k}`))));
    await remove(ref(rtdb, `masalar/${MASA_NOMRESI}/opus/${cari.docId}`));
    await remove(ref(rtdb, "prezans/" + cari.docId));
  })().catch(() => {});

  await Promise.race([temizle, new Promise((r) => setTimeout(r, 250))]);
  location.replace("oyun.html?masa=" + encodeURIComponent(String(n)));
}

const yer = document.createElement("div"); yer.id = "modalYer"; document.body.appendChild(yer);

yer.addEventListener("selectstart", (e) => {
  if (e.target && e.target.closest && e.target.closest("input, textarea")) return;
  e.preventDefault();
});
yer.addEventListener("copy", (e) => {
  if (e.target && e.target.closest && e.target.closest("input, textarea")) return;
  e.preventDefault();
});
yer.addEventListener("cut", (e) => {
  if (e.target && e.target.closest && e.target.closest("input, textarea")) return;
  e.preventDefault();
});
yer.addEventListener("contextmenu", (e) => {
  if (e.target && e.target.closest && e.target.closest("input, textarea")) return;
  e.preventDefault();
});

yer.addEventListener("pointerdown", (e) => {
  const t = e.target.closest && e.target.closest(".btn-get,.btn-tes,.btn-yar,.sira,.mx,.mm-invite-btn,.mm-dash-btn");
  if (!t || !yer.contains(t)) return;
  const r = t.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
  const s = document.createElement("span");
  s.className = "rpl";
  s.style.cssText = "width:" + d + "px;height:" + d + "px;left:" + (e.clientX - r.left - d / 2) + "px;top:" + (e.clientY - r.top - d / 2) + "px";
  if (getComputedStyle(t).position === "static") t.style.position = "relative";
  t.appendChild(s);
  setTimeout(() => s.remove(), 650);
});

yer.addEventListener("click", (e) => {
  const s = e.target.closest && e.target.closest(".sira");
  if (!s || !yer.contains(s)) return;
  e.stopPropagation();
  e.preventDefault();
  if (typeof s.onclick === "function") s.onclick(e);
}, true);

yer.addEventListener("click", (e) => { if (e.target === yer) bagla(); });
let unsubs = [];
const ac = (html) => {
  bagla();
  window.__pencereAciqdir = true;
  yer.innerHTML = html;
  yer.style.display = "block";
};
function bagla() {
  unsubs.forEach((f) => f());
  unsubs = [];
  sonYenile = null;
  window.__pencereAciqdir = false;
  yer.style.display = "none";
  yer.innerHTML = "";
}
function nomreOxu(v) {
  v = String(v).trim();
  if (!/^\d{1,6}$/.test(v) || +v < 1) return null;
  return String(+v);
}

const yBtn = [...document.querySelectorAll("#ustPanel .ub")].pop();
const ikon = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="width:64.8%;height:auto;display:block;pointer-events:none;filter:drop-shadow(0 0 2px rgba(255,255,255,.9))"><path d="M20 12a8 8 0 0 0-14.3-4.9"/><path d="M5.7 3.5v3.6h3.6"/><path d="M4 12a8 8 0 0 0 14.3 4.9"/><path d="M18.3 20.5v-3.6h-3.6"/></svg>';
const sayiStil = (() => {
  try {
    const l = [...document.querySelectorAll("#ustPanel *")]
      .filter((e) => /^\s*Masa/.test(e.textContent))
      .sort((x, y) => x.getElementsByTagName("*").length - y.getElementsByTagName("*").length)[0];
    if (!l) return "";
    const c = getComputedStyle(l);
    return `font-family:${c.fontFamily};font-size:${c.fontSize};font-weight:${c.fontWeight};line-height:1;color:${c.color};text-shadow:${c.textShadow};letter-spacing:${c.letterSpacing};`;
  } catch (e) { return ""; }
})();
let sayac = 9, sayT = null;
const goster = () => { yBtn.innerHTML = sayac > 0 ? `<b class="gerisay" style="${sayiStil}">${sayac}</b>` : ikon; };
goster();
function baslatSayac() {
  clearInterval(sayT);
  sayac = 9; goster();
  sayT = setInterval(() => { sayac--; goster(); if (sayac <= 0) clearInterval(sayT); }, 1000);
}
const gozle = setInterval(() => {
  if ($("oyunEkrani").classList.contains("aktiv")) { clearInterval(gozle); baslatSayac(); }
}, 200);
window.addEventListener("oyuncuYerDeyisdi", (e) => { if (e.detail && e.detail.uid === cari.docId) baslatSayac(); });
yBtn.onclick = () => { if (sayac > 0) return; deyisModal(); };

function menimMasamTriggerMi(el) {
  if (!el || !el.closest) return false;
  const hit = el.closest("#menimMasamBtn, .menim-masam, [data-menim-masam], [data-action='menim-masam']");
  if (hit) return true;
  const candidate = el.closest("button, a, div, span, li");
  if (!candidate || !candidate.textContent) return false;
  const txt = candidate.textContent.replace(/\s+/g, " ").trim().toLowerCase();
  if (txt === "mənim masam" || txt === "menim masam" || /^mənim masam\s*#?\d*$/i.test(txt)) {
    return true;
  }
  return false;
}

document.addEventListener("click", async (e) => {
  if (!menimMasamTriggerMi(e.target)) return;
  if (yer.contains(e.target) && e.target.id === "mYar") return;
  e.preventDefault();
  e.stopPropagation();
  const aktivler = await menimAktivMasalarimiTap();
  if (aktivler.length > 0) {
    menimMasamModal(aktivler[0].id, aktivler[0].data);
  } else {
    yaratModal();
  }
}, true);

export async function deyisModal() {
  ac(`<div class="mk"><button class="mx" id="mX">✕</button><h2>Masanı dəyiş</h2><div class="mb" id="mB">
    <div class="et">🔍 Masa axtar</div>
    <div class="arama"><input id="mAra" type="text" inputmode="numeric" placeholder="Masa nömrəsi, məs. 666"><button class="btn-get" id="mGet">Get</button></div>
    <button class="btn-tes" id="mTes">Təsadüfi seçilmiş masa!</button>
    <button class="btn-yar" id="mYar">👑 Masa yarat / Mənim masam</button>
    <div class="bolum">Dostlar və tanışlar</div><div class="siyahi" id="mDost"></div>
    <div class="bolum">Ən son baş çəkmiş olduğun masalar</div><div class="siyahi" id="mSiya"></div></div></div>`);
  $("mX").onclick = bagla;
  $("mB").addEventListener("scroll", () => $("mB").parentElement.classList.toggle("kay", $("mB").scrollTop > 4), { passive: true });
  $("mGet").onclick = () => masayaGir($("mAra").value);
  $("mAra").addEventListener("keydown", (e) => { if (e.key === "Enter") masayaGir($("mAra").value); });
  $("mTes").onclick = tesadufi;
  $("mYar").onclick = async () => {
    const aktivler = await menimAktivMasalarimiTap();
    if (aktivler.length > 0) {
      menimMasamModal(aktivler[0].id, aktivler[0].data);
    } else {
      yaratModal();
    }
  };

  const dostBox = $("mDost"), box = $("mSiya");
  const satirlar = new Map(), bekle = [];
  let hazir = false;

  const kilitGoster = (r, k) => { r.querySelector(".kl").textContent = k ? "🔒 " : ""; };

  function saylariYaz(n, r, oturacaqRaw, ayrilmaRaw) {
    if (!r || !r.isConnected) return;
    const { o, q } = saylariHesabla(oturacaqRaw, ayrilmaRaw);
    sayKesh.set(n, { o, q, t: Date.now() });
    r.querySelector(".so").textContent = String(o);
    r.querySelector(".sq").textContent = String(q);
  }

  function canli(n, r) {
    let sonOturacaq = null;
    let sonAyrilma = {};

    unsubs.push(onValue(ref(rtdb, `masalar/${n}/oturacaqlar`), (s) => {
      sonOturacaq = s.val();
      saylariYaz(n, r, sonOturacaq, sonAyrilma);
    }));

    unsubs.push(onValue(ref(rtdb, `masalar/${n}/ayrilma`), (s) => {
      sonAyrilma = s.val() || {};
      if (sonOturacaq !== null) {
        saylariYaz(n, r, sonOturacaq, sonAyrilma);
      }
    }));

    Promise.all([
      get(ref(rtdb, `masalar/${n}/oturacaqlar`)),
      get(ref(rtdb, `masalar/${n}/ayrilma`))
    ]).then(([oSnap, aSnap]) => {
      if (!r.isConnected) return;
      sonOturacaq = oSnap.val();
      sonAyrilma = aSnap.val() || {};
      saylariYaz(n, r, sonOturacaq, sonAyrilma);
    }).catch(() => {});
  }

  function masaSirasi(n, basa) {
    n = String(n);
    const var_ = satirlar.get(n);
    if (var_) { if (basa && box.firstChild !== var_) box.prepend(var_); return; }
    const r = document.createElement("div"); r.className = "sira";
    r.innerHTML = `<div class="mtum"><img src="images/butulka/butulka.png" alt=""></div><div class="mad"><span class="kl"></span>#${n}</div>` +
      `<div class="say"><span>${IK_O}<b class="so">0</b></span><span>${IK_Q}<b class="sq">0</b></span></div>`;
    r.querySelector(".mad").insertAdjacentHTML("beforeend", '<div class="tsay" style="display:none;color:#e8335f;font-weight:700;font-size:.8em"></div>');
    r.dataset.masaId = n;
    const k0 = sayKesh.get(n);
    const tazeK0 = k0 && (Date.now() - Number(k0.t || 0)) < 15000;
    r.querySelector(".so").textContent = tazeK0 ? String(k0.o) : "0";
    r.querySelector(".sq").textContent = tazeK0 ? String(k0.q) : "0";
    kilitGoster(r, kilitOxu(n));
    r.onclick = () => masayaGir(n);
    satirlar.set(n, r);
    if (basa) box.prepend(r); else box.appendChild(r);
    if (hazir) { canli(n, r); kilidli(n).then((k) => { if (r.isConnected) kilitGoster(r, k); }); }
    else bekle.push([n, r]);
  }

  const onKilidDeyisdi = (ev) => {
    const det = ev && ev.detail;
    if (!det) return;
    const r = satirlar.get(String(det.masaNo));
    if (r && r.isConnected) {
      kilitGoster(r, !!det.kilidli);
    }
  };
  document.addEventListener("masaKilidDeyisdi", onKilidDeyisdi);
  unsubs.push(() => document.removeEventListener("masaKilidDeyisdi", onKilidDeyisdi));

  const son5 = () => sonlar().slice(0, 5);
  son5().forEach((n) => masaSirasi(n));

  const TV = window.TepikVur;
  if (TV) {
    TV.qadagaMasalari().forEach((n) => masaSirasi(n, true));
    const tik = () => satirlar.forEach((r, n) => {
      const t = r.querySelector(".tsay"); if (!t) return;
      const q = TV.qadagaQalan(n);
      t.style.display = q > 0 ? "block" : "none";
      if (q > 0) t.textContent = "⏱ " + TV.dqSan(q);
    });
    tik();
    const tikT = setInterval(tik, 500);
    unsubs.push(() => clearInterval(tikT));
  }

  sahibOxu().slice().reverse().forEach((n) => masaSirasi(n, true));
  sonYenile = () => { if (box.isConnected) son5().forEach((n) => masaSirasi(n)); };

  requestAnimationFrame(() => setTimeout(async () => {
    if (!box.isConnected) return;
    hazir = true;
    unsubs.push(dostBolmesi(dostBox, masayaGir, IK_O, IK_Q));
    bekle.splice(0).forEach(([n, r]) => {
      canli(n, r);
      kilidli(n).then((k) => { if (r.isConnected) kilitGoster(r, k); });
    });
    try {
      const q = await getDocs(query(collection(fsdb, "masalar"), where("sahib", "==", cari.docId)));
      const sahibler = q.docs.filter((d) => d.data().bitis > Date.now()).map((d) => d.id);
      if (!box.isConnected) return;
      const eski = sahibOxu();
      sahibYaz(sahibler);
      sahibler.slice().reverse().forEach((n) => { if (!satirlar.has(n)) masaSirasi(n, true); });
      eski.filter((n) => !sahibler.includes(n) && !son5().includes(n)).forEach((n) => {
        const r = satirlar.get(n); if (r) { r.remove(); satirlar.delete(n); }
      });
    } catch (e) {}
  }, 0));
}

async function masayaGir(v) {
  const n = nomreOxu(v);
  if (!n) return toast("Masa nömrəsi 1-999999 arasında olmalıdır");
  if (window.TepikVur && window.TepikVur.qadagaVarmi(n)) return;
  if (n === MASA_NOMRESI) {
    bagla();
    Promise.resolve(window.yerDeyis && window.yerDeyis()).then((ok) => {
      if (ok === false) toast("Bu masada boş yer yoxdur");
    });
    return;
  }
  const d = n === ADMIN ? null : await melumat(n);
  if (d && d.parolHash && d.sahib !== cari.docId) return parolModal(n, d);
  git(n);
}

async function tesadufi() {
  for (let k = 0; k < 20; k++) {
    const n = String(1 + Math.floor(Math.random() * 40));
    if (window.TepikVur && window.TepikVur.qadagaVarmi(n, true)) continue;
    if (n === MASA_NOMRESI || (await kilidli(n))) continue;
    const [oSnap, aSnap] = await Promise.all([
      get(ref(rtdb, `masalar/${n}/oturacaqlar`)),
      get(ref(rtdb, `masalar/${n}/ayrilma`))
    ]);
    const { o, q } = saylariHesabla(oSnap.val(), aSnap.val() || {});
    if (o + q >= OTURACAQ_SAYI) continue;
    return git(n);
  }
  toast("Uyğun masa tapılmadı");
}

function parolModal(n, d) {
  ac(`<div class="mk2"><button class="mx2" id="pX">✕</button><div class="ic"><h2>🔒 Masa #${n}</h2>
    <p>Bu masa parolludur. Girmək üçün parolu yaz.</p>
    <input id="pInp" type="text" placeholder="Parol" style="margin-top:4vw"></div>
    <div class="alt"><button class="ok" id="pGir">Daxil ol</button><button class="ig" id="pLegv">Ləğv et</button></div></div>`);
  $("pX").onclick = $("pLegv").onclick = bagla;
  $("pGir").onclick = async () => {
    const h = await hash($("pInp").value.trim());
    if (h === d.parolHash) { sessionStorage.setItem("icaze_" + n, h); git(n); }
    else toast("Parol yanlışdır");
  };
}

async function masaAl(n, parolHash) {
  const mref = doc(fsdb, "masalar", n), uref = doc(fsdb, "users", cari.docId);
  await runTransaction(fsdb, async (tx) => {
    const m = await tx.get(mref), u = await tx.get(uref);
    if (m.exists() && m.data().bitis > Date.now()) throw new Error("MESGUL");
    const j = Number((u.data() || {}).jetons || 0);
    if (j < QIYMET) throw new Error("JETON");
    tx.update(uref, { jetons: j - QIYMET });
    tx.set(mref, { sahib: cari.docId, sahibAd: u.data().username || "", parolHash, yaradildi: Date.now(), bitis: Date.now() + GUN30 });
  });
  kilitYazBirbasa(n, !!parolHash);
  sahibYaz([...sahibOxu(), String(n)]);
}

async function hedefOyuncunuTap(axtaris) {
  const s = String(axtaris || "").trim();
  if (!s) return null;

  const byId = await getDoc(doc(fsdb, "users", s)).catch(() => null);
  if (byId && byId.exists()) {
    const d = byId.data() || {};
    return {
      uid: String(byId.id),
      ad: d.username || d.name || d.ad || d.id || byId.id
    };
  }

  const byUser = await getDocs(query(collection(fsdb, "users"), where("username", "==", s), limit(1))).catch(() => null);
  if (byUser && !byUser.empty) {
    const snap = byUser.docs[0];
    const d = snap.data() || {};
    return {
      uid: String(snap.id),
      ad: d.username || d.name || d.ad || s
    };
  }

  const byIdField = await getDocs(query(collection(fsdb, "users"), where("id", "==", s), limit(1))).catch(() => null);
  if (byIdField && !byIdField.empty) {
    const snap = byIdField.docs[0];
    const d = snap.data() || {};
    return {
      uid: String(snap.id),
      ad: d.username || d.name || d.ad || s
    };
  }

  return null;
}

async function oyuncuOyundadirMi(uid) {
  if (!uid) return false;
  const s = await get(ref(rtdb, `aktifOyun/${uid}`)).catch(() => null);
  const v = s && typeof s.val === "function" ? s.val() : null;
  if (!v) return false;
  const t = Number(v.sonAktiv || v.clientTime || 0);
  return !t || (Date.now() - t) < 60000;
}

async function devetGonder(masaNo, daxilEdilen) {
  if (!cari.docId) return toast("Hesaba giriş edilməyib");
  const hedef = await hedefOyuncunuTap(daxilEdilen);
  if (!hedef) return toast("Bu ID və ya ad ilə oyunçu tapılmadı");
  if (String(hedef.uid) === String(cari.docId)) return toast("Özünüzə dəvət göndərə bilməzsiniz");

  const aktiv = await oyuncuOyundadirMi(hedef.uid);
  if (!aktiv) return toast("Oyunçu hazırda oyunda deyil");

  const gonderenAd = cari.username || cari.name || cari.ad || "Oyunçu";
  await push(ref(rtdb, `masaDevetleri/${hedef.uid}`), {
    gonderenUid: String(cari.docId),
    gonderenAd,
    masaNo: String(masaNo),
    vaxt: Date.now()
  });
  toast(`${hedef.ad} oyunçusuna dəvət göndərildi`);
}

function devetModaliniQur() {
  if ($("masaDevetOverlay")) return;
  const ov = document.createElement("div");
  ov.id = "masaDevetOverlay";
  ov.innerHTML = `
    <div class="md-box">
      <div class="md-title">👑 Masaya dəvət</div>
      <div class="md-text" id="mdMetn"></div>
      <div class="md-actions">
        <button type="button" class="md-btn md-accept" id="mdGet">Masaya get</button>
        <button type="button" class="md-btn md-decline" id="mdImtina">İmtina et</button>
      </div>
    </div>`;
  document.body.appendChild(ov);

  let cariDevet = null;
  const baglaDevet = async (sil = true) => {
    ov.classList.remove("open");
    if (sil && cari.docId && cariDevet && cariDevet.key) {
      await remove(ref(rtdb, `masaDevetleri/${cari.docId}/${cariDevet.key}`)).catch(() => {});
    }
    cariDevet = null;
  };

  $("mdImtina").onclick = () => baglaDevet(true);
  ov.addEventListener("click", (e) => {
    if (e.target === ov) baglaDevet(true);
  });

  $("mdGet").onclick = async () => {
    if (!cariDevet || !cariDevet.masaNo) return baglaDevet(true);
    const hedefMasa = String(cariDevet.masaNo);
    await baglaDevet(true);
    if (hedefMasa === String(MASA_NOMRESI)) {
      window.yerDeyis && window.yerDeyis();
    } else {
      git(hedefMasa);
    }
  };

  if (cari.docId) {
    const gorulenKeyler = new Set();
    onValue(ref(rtdb, `masaDevetleri/${cari.docId}`), (snap) => {
      const val = snap.val();
      if (!val || typeof val !== "object") return;
      const entries = Object.entries(val)
        .filter(([, d]) => d && d.masaNo && (!d.vaxt || (Date.now() - Number(d.vaxt)) < 120000))
        .sort((a, b) => Number((a[1] && a[1].vaxt) || 0) - Number((b[1] && b[1].vaxt) || 0));

      if (!entries.length) return;
      const [key, dev] = entries[entries.length - 1];
      if (cariDevet && cariDevet.key === key) return;
      if (gorulenKeyler.has(key) && ov.classList.contains("open")) return;
      gorulenKeyler.add(key);
      cariDevet = { key, ...dev };
      const ad = dev.gonderenAd || "Oyunçu";
      $("mdMetn").textContent = `${ad} sizi #${dev.masaNo} masasına dəvət edir`;
      ov.classList.add("open");
    });
  }
}
devetModaliniQur();

export async function menimMasamModal(masaNo = MASA_NOMRESI, ilkinData = null) {
  const n = String(masaNo || MASA_NOMRESI);
  const d = ilkinData || (await melumat(n));
  if (!d || d.sahib !== cari.docId) {
    return yaratModal();
  }

  const qalanGun = Math.max(1, Math.ceil((Number(d.bitis) - Date.now()) / 86400000));
  const parolVar = !!d.parolHash;

  ac(`<div class="mk2"><button class="mx2" id="mmX">✕</button><div class="ic">
    <h2>👑 Mənim masam #${n}</h2>
    <p id="mmStatus">${qalanGun} gün qalıb. Parol: ${parolVar ? "qoyulub 🔒" : "yoxdur 🔓"}. Yeni parol yaz və ya boş saxlayıb parolu sil. Sən masadan çıxsan da parol qalır - yalnız sən silə bilərsən.</p>

    <input id="mmParInput" class="mm-input" type="text" placeholder="Yeni parol (boş - parolu sil)">
    <button type="button" class="mm-dash-btn" id="mmParDeyis">✏️ Nömrəni, adı və ya parolu dəyiş</button>
    <button type="button" class="mm-dash-btn danger" id="mmParSil">🗑️ Parolu sil</button>
    <button type="button" class="mm-dash-btn gold" id="mmMasaUzat">👑 Mənim Masam: uzat · hədiyyə · ikinci masa</button>

    <div class="mm-invite-row">
      <input id="mmDevetInput" class="mm-input" type="text" placeholder="Oyunçunun ID-si">
      <button type="button" class="mm-invite-btn" id="mmDevetBtn">ID ilə dəvət et</button>
    </div>

    <div class="mm-sub">💌 Dostlarını masana dəvət et</div>
    <div class="mm-muted" id="mmDostKutle">Hələ dostun və izləmə əlaqən yoxdur</div>
  </div>
  <div class="alt">
    <button class="ok" id="mmYaddaSaxla">Yadda saxla</button>
    <button class="ig" id="mmLegv">Ləğv et</button>
  </div></div>`);

  $("mmX").onclick = $("mmLegv").onclick = bagla;

  const paroluTetbiqEt = async (yeniParolMetni, silRejimi = false) => {
    const temiz = silRejimi ? "" : String(yeniParolMetni || "").trim();
    const h = temiz ? await hash(temiz) : "";
    await updateDoc(doc(fsdb, "masalar", n), { parolHash: h });
    kilitYazBirbasa(n, !!h);
    $("mmStatus").textContent = `${qalanGun} gün qalıb. Parol: ${h ? "qoyulub 🔒" : "yoxdur 🔓"}. Yeni parol yaz və ya boş saxlayıb parolu sil. Sən masadan çıxsan da parol qalır - yalnız sən silə bilərsən.`;
    toast(h ? "Parol yeniləndi" : "Parol silindi, masa parolsuzdur");
  };

  $("mmParDeyis").onclick = async () => {
    try {
      await paroluTetbiqEt($("mmParInput").value, false);
    } catch (e) {
      toast("Xəta: " + e.message);
    }
  };

  $("mmParSil").onclick = async () => {
    try {
      $("mmParInput").value = "";
      await paroluTetbiqEt("", true);
    } catch (e) {
      toast("Xəta: " + e.message);
    }
  };

  $("mmMasaUzat").onclick = async () => {
    try {
      const mref = doc(fsdb, "masalar", n);
      const uref = doc(fsdb, "users", cari.docId);
      await runTransaction(fsdb, async (tx) => {
        const [mSnap, uSnap] = await Promise.all([tx.get(mref), tx.get(uref)]);
        const j = Number((uSnap.data() || {}).jetons || 0);
        if (j < QIYMET) throw new Error("JETON");
        const cariBitis = Math.max(Date.now(), Number((mSnap.data() || {}).bitis || Date.now()));
        tx.update(uref, { jetons: j - QIYMET });
        tx.update(mref, { bitis: cariBitis + GUN30 });
      });
      toast(`Masa #${n} müddəti 30 gün uzadıldı`);
      menimMasamModal(n);
    } catch (e) {
      toast(e.message === "JETON" ? "Kifayət qədər jetonunuz yoxdur" : "Xəta: " + e.message);
    }
  };

  $("mmYaddaSaxla").onclick = async () => {
    try {
      await paroluTetbiqEt($("mmParInput").value, false);
      bagla();
    } catch (e) {
      toast("Xəta: " + e.message);
    }
  };

  const devetEtClick = async () => {
    const deyer = $("mmDevetInput").value.trim();
    if (!deyer) return toast("Oyunçunun ID-sini və ya ID adını yaz");
    await devetGonder(n, deyer);
  };
  $("mmDevetBtn").onclick = devetEtClick;
  $("mmDevetInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") devetEtClick();
  });

  try {
    const uSnap = await getDoc(doc(fsdb, "users", cari.docId));
    const uData = (uSnap && uSnap.exists() ? uSnap.data() : {}) || {};
    const dostlar = Array.isArray(uData.friends) ? uData.friends : (Array.isArray(uData.dostlar) ? uData.dostlar : []);
    if (dostlar.length) {
      $("mmDostKutle").innerHTML = dostlar.slice(0, 8).map((dost) => {
        const dId = typeof dost === "string" ? dost : (dost.uid || dost.docId || dost.id || "");
        const dAd = typeof dost === "string" ? dost : (dost.username || dost.name || dost.ad || dId);
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-top:1px solid #e6e0f2;"><span>${dAd}</span><button type="button" class="mm-invite-btn" data-devet-id="${dId}" style="padding:5px 10px;font-size:12px;">Dəvət et</button></div>`;
      }).join("");
      $("mmDostKutle").querySelectorAll("[data-devet-id]").forEach((btn) => {
        btn.onclick = () => devetGonder(n, btn.getAttribute("data-devet-id"));
      });
    }
  } catch (_) {}
}

async function yaratModal() {
  const m = await melumat(MASA_NOMRESI);
  const menimki = m && m.sahib === cari.docId;
  if (menimki) {
    return menimMasamModal(MASA_NOMRESI, m);
  }
  ac(`<div class="mk2"><button class="mx2" id="yX">✕</button><div class="ic"><h2>Masa yarat</h2>
    <p>Öz masan: ${QIYMET} ${COIN}, 30 gün sənindir. Şifrə yazsan, masaya yalnız şifrəni bilənlər gir bilər. Sən masadan çıxsan da masa kilidli qalır (müddət bitənə qədər); 30 gün ərzində şifrəni istədiyin vaxt dəyişə və ya silə bilərsən. Müddət bitəndə masa adi masa olur. Jeton yalnız masa yaranında çıxılır.</p>
    <label>Masa nömrəsi</label><input id="yNo" type="text" inputmode="numeric" placeholder="Masa nömrəsi: 1-999999 (boş - avtomatik)">
    <label>Şifrə</label><input id="yPar" type="text" placeholder="Şifrə (istəyə bağlı)"></div>
    <div class="alt"><button class="ok" id="yYarat">Yarat · ${COIN} ${QIYMET}</button><button class="ig" id="yLegv">Ləğv et</button></div></div>`);
  $("yX").onclick = $("yLegv").onclick = bagla;
  let is = false;
  $("yYarat").onclick = async () => {
    if (is) return;
    let n = $("yNo").value.trim();
    if (n) { n = nomreOxu(n); if (!n) return toast("Masa nömrəsi 1-999999 arasında olmalıdır"); }
    if (n === ADMIN) return toast("Bu adminin masasıdır, ala bilməzsiniz");
    is = true;
    try {
      for (let k = 0; !n && k < 20; k++) {
        const t = String(1 + Math.floor(Math.random() * 999999));
        if (t !== ADMIN && !(await melumat(t))) n = t;
      }
      if (!n) { is = false; return toast("Boş nömrə tapılmadı, yenidən cəhd et"); }
      await masaAl(n, await hash($("yPar").value.trim()));
      toast("Masa yaradıldı! 30 gün sənindir");
      setTimeout(() => git(n), 800);
    } catch (e) {
      is = false;
      toast(e.message === "MESGUL" ? "Bu masa nömrəsi artıq istifadə olunur"
        : e.message === "JETON" ? "Kifayət qədər jetonunuz yoxdur" : "Xəta: " + e.message);
    }
  };
}
