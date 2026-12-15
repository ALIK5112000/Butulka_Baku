/* reytinq.js - Reytinqlər pəncərəsi (ayrıca fayl, real vaxt, ilk 50, xal dondurma dəstəyi) */
import { fsdb } from "../core/firebase.js";
import { cariOyuncu } from "./yardimci.js";
import {
  collection, query, orderBy, limit, where, onSnapshot, doc, getCountFromServer
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

/* ====== FIELD ADLARI (users sənədi) ====== */
const KOLLEKSIYA = "users";
const AD_FIELD = "name";
const SEKIL_FIELD = "photo";
const XAL_FIELD = {
  kiss: "kisses", music: "music", heart: "meftunQiymet", hearts: "cutUrek",
  smile: "smiles", crown: "gifts", time: "playTime"
};
const FREEZE_FIELD_MAP = {
  kisses: "freeze_kisses",
  music: "freeze_music",
  smiles: "freeze_smiles"
};
const AD_ALT = ["name", "ad", "username", "nick", "nickname", "displayName", "login", "isim", "adi"];
const SEKIL_ALT = ["photo", "sekil", "avatar", "photoURL", "photoUrl", "avatarUrl", "img", "image", "imageUrl", "pp", "foto", "pic", "picture", "profilePhoto"];
const LIMIT = 50;
const IMG_QOVLUQ = "images/reytinqler/";
const IMG_FORMAT = ".webp";

const TABS = [
  { id: "kiss",   emo: "💋", title: "Ən çox öpülən" },
  { id: "music",  emo: "🎵", title: "Ən çox mahnı" },
  { id: "heart",  emo: "💙", title: "Ən çox bəyənilən" },
  { id: "hearts", emo: "💞", title: "Ən çox cütlük" },
  { id: "smile",  emo: "😄", title: "Ən çox smaylik" },
  { id: "crown",  emo: "👑", title: "Ən çox hədiyyə" },
  { id: "time",   emo: "🕒", title: "Ən çox oyun vaxtı" }
];

const state = { tab: "kiss" };
let root, unsubList = null, unsubMe = null, meData = null, listDocs = [];
let renderT = null, meSeq = 0, yerKesh = { key: "", yer: null };
const donmaCagrildi = new Set();

const fmt = (n) => Number(n || 0).toLocaleString("fr-FR").replace(/\u202f/g, " ");

function vaxtMs(val) {
  if (!val) return 0;
  if (typeof val === "number") return val > 0 && val < 1e12 ? val * 1000 : val;
  if (val && typeof val.toMillis === "function") return val.toMillis();
  if (val && typeof val.seconds === "number") return val.seconds * 1000;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n < 1e12 ? n * 1000 : n;
}

function donmaBitisVaxti(p, field) {
  if (!p) return 0;
  let maxMs = 0;
  if (p.dondurulmusXallar && p.dondurulmusXallar[field]) {
    maxMs = Math.max(maxMs, vaxtMs(p.dondurulmusXallar[field]));
  }
  const fKey = FREEZE_FIELD_MAP[field];
  if (fKey && p[fKey]) {
    maxMs = Math.max(maxMs, vaxtMs(p[fKey]));
  }
  return maxMs;
}

function xalDondurulubMu(p, field) {
  return donmaBitisVaxti(p, field) > Date.now();
}

/* eyni sənəd üçün donmaYoxla təkrar-təkrar çağırılmasın (yazı → snapshot → yazı dövrəsi olmasın) */
function donmaCagir(id, p) {
  if (!window.Xallar || typeof window.Xallar.donmaYoxla !== "function") return;
  if (donmaCagrildi.has(id)) return;
  donmaCagrildi.add(id);
  setTimeout(() => donmaCagrildi.delete(id), 15000);
  window.Xallar.donmaYoxla(id, p);
}

function gorunenXal(p, field) {
  if (!p) return 0;
  if (xalDondurulubMu(p, field)) return 0;
  if (field === "meftunQiymet") return Math.max(1, Number(p[field] || 0));
  return Number(p[field] || 0);
}

function ilk(p, secilen, alt) {
  for (const k of [secilen, ...alt]) {
    const v = p[k];
    if (typeof v === "string" && v.trim()) return v;
  }
  return "";
}

function ikon(t) {
  const img = document.createElement("img");
  img.alt = t.title || t.id;
  img.decoding = "async";
  img.src = IMG_QOVLUQ + t.id + IMG_FORMAT;
  img.onerror = () => {
    const s = document.createElement("span");
    s.className = "emo";
    s.textContent = t.emo;
    img.replaceWith(s);
  };
  return img;
}

/* uid: oyunçunun users sənəd id-si. Şəkilə toxunanda profil kartı açılır */
function sira(place, p, xal, mine, uid) {
  const t = TABS.find(x => x.id === state.tab);
  const d = document.createElement("div");
  d.className = "rtq-row" + (mine ? " mine" : "");
  d.dataset.tab = state.tab;

  const foto = document.createElement("img");
  foto.className = "foto"; foto.alt = "";
  foto.loading = "lazy"; foto.decoding = "async";
  const src = ilk(p, SEKIL_FIELD, SEKIL_ALT);
  if (src) foto.src = src;
  foto.onerror = () => { foto.removeAttribute("src"); };
  if (uid) {
    foto.style.cursor = "pointer";
    foto.onclick = (e) => {
      e.stopPropagation();
      if (window.ProfilKart) window.ProfilKart.ac(uid);
    };
  }

  const info = document.createElement("div"); info.className = "rtq-info";
  const pl = document.createElement("span"); pl.className = "rtq-place"; pl.textContent = place + ".";
  const nm = document.createElement("span"); nm.className = "rtq-name"; nm.textContent = ilk(p, AD_FIELD, AD_ALT);
  info.append(pl, nm);

  const sc = document.createElement("div"); sc.className = "rtq-score";
  const ic = document.createElement("span"); ic.className = "ic"; ic.appendChild(ikon(t));
  const say = document.createElement("span"); say.className = "say"; say.textContent = fmt(xal);
  sc.append(ic, say);

  d.append(foto, info, sc);
  return d;
}

function aktivSiyahi() {
  const f = XAL_FIELD[state.tab];
  return listDocs.filter(s => {
    const p = s.data();
    if (!p) return false;
    if (donmaBitisVaxti(p, f) > 0) {
      if (xalDondurulubMu(p, f)) return false;
      donmaCagir(s.id, p);
    }
    return true;
  }).slice(0, LIMIT);
}

/* Qrup ayırıcıları: 10 / 25 / 50-ci yerdən sonra "İlk-N ən yaxşı oyunçu" yazısı + xətt + növbəti qrupun yazısı */
const ESIKLER = [10, 25, 50];
const yaziDiv = (cls, n) => {
  const d = document.createElement("div");
  d.className = cls;
  d.textContent = "İlk-" + n + " ən yaxşı oyunçu";
  return d;
};
function ayirici(bitenN, novbetiN) {
  const w = document.createElement("div");
  w.className = "rtq-sep";
  const xett = document.createElement("div");
  xett.className = "rtq-sep-line";
  w.append(yaziDiv("rtq-sep-a", bitenN), xett, yaziDiv("rtq-sep-b", novbetiN));
  return w;
}

function cizList() {
  if (!root) return;
  const list = root.querySelector("#rtq-list");
  const st = list.scrollTop;
  const f = XAL_FIELD[state.tab];
  const gorunenler = aktivSiyahi();
  const frag = document.createDocumentFragment();
  gorunenler.forEach((s, i) => {
    const p = s.data();
    frag.appendChild(sira(i + 1, p, gorunenXal(p, f), false, s.id));
    const k = ESIKLER.indexOf(i + 1);
    if (k >= 0) {
      if (k < ESIKLER.length - 1) {
        if (i + 1 < gorunenler.length) frag.appendChild(ayirici(ESIKLER[k], ESIKLER[k + 1]));
      } else {
        frag.appendChild(yaziDiv("rtq-sep-a rtq-end", ESIKLER[k]));
      }
    }
  });
  list.replaceChildren(frag);
  list.scrollTop = st;
}

async function cizMe() {
  if (!root) return;
  const box = root.querySelector("#rtq-me");
  const seq = ++meSeq;
  const cari = cariOyuncu();
  const meUid = cari && cari.docId ? cari.docId : null;
  if (!meData) { box.replaceChildren(); return; }
  const f = XAL_FIELD[state.tab];

  if (xalDondurulubMu(meData, f)) {
    box.replaceChildren(sira("-", meData, 0, true, meUid));
    return;
  }

  const xal = gorunenXal(meData, f);
  let yer = null;
  const idx = meUid ? aktivSiyahi().findIndex(s => s.id === meUid) : -1;
  if (idx >= 0) {
    yer = idx + 1;
  } else {
    const key = f + ":" + xal;
    if (yerKesh.key === key) {
      yer = yerKesh.yer;
    } else {
      try {
        const c = await getCountFromServer(query(collection(fsdb, KOLLEKSIYA), where(f, ">", xal)));
        yer = c.data().count + 1;
        yerKesh = { key, yer };
      } catch (e) { yer = "-"; }
    }
  }
  if (seq !== meSeq) return; // arada tab dəyişib / yeni çağırış olub
  box.replaceChildren(sira(yer, meData, xal, true, meUid));
}

/* snapshot-lar tez-tez gələ bilər, render-i birləşdiririk */
function planla() {
  if (renderT) return;
  renderT = setTimeout(() => {
    renderT = null;
    cizList(); cizMe();
  }, 150);
}

function yenileTabGorunusu() {
  if (!root) return;
  const activeTab = TABS.find(t => t.id === state.tab) || TABS[0];
  root.querySelector("#rtq-title").textContent = activeTab.title;
  root.querySelectorAll(".rtq-tab").forEach((el) => {
    const isActive = el.dataset.id === state.tab;
    el.classList.toggle("active", isActive);
    el.setAttribute("aria-selected", isActive ? "true" : "false");
  });
}

function dinleList() {
  if (unsubList) { unsubList(); unsubList = null; }
  const f = XAL_FIELD[state.tab];
  yenileTabGorunusu();
  listDocs = [];              // köhnə tabın sənədləri qalmasın
  cizList();
  root.querySelector("#rtq-list").scrollTop = 0;

  unsubList = onSnapshot(
    query(collection(fsdb, KOLLEKSIYA), orderBy(f, "desc"), limit(80)),
    (snap) => { listDocs = snap.docs; planla(); },
    (err) => console.error("reytinq:", err)
  );
}

function dinleMe() {
  if (unsubMe) return;
  const cari = cariOyuncu();
  if (cari && cari.docId) {
    unsubMe = onSnapshot(doc(fsdb, KOLLEKSIYA, cari.docId), (s) => {
      meData = s.data() || null;
      if (meData) donmaCagir(cari.docId, meData);
      planla();
    });
  }
}

const X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#2f8cff" stroke-width="3.6" stroke-linecap="round"><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>';

function qur() {
  root = document.createElement("div");
  root.id = "rtq-overlay";
  root.innerHTML =
    '<div id="rtq-box">' +
      '<button id="rtq-close" type="button">' + X_SVG + "</button>" +
      '<div id="rtq-head">' +
        '<div id="rtq-tabs" role="tablist"></div>' +
        '<div id="rtq-sub"><span id="rtq-title"></span>' +
          '<select id="rtq-period"><option>hər zaman</option></select></div>' +
      "</div>" +
      '<div id="rtq-list"></div>' +
      '<div id="rtq-me"></div>' +
    "</div>";
  document.body.appendChild(root);

  const tabs = root.querySelector("#rtq-tabs");
  TABS.forEach(t => {
    const el = document.createElement("div");
    el.className = "rtq-tab" + (t.id === state.tab ? " active" : "");
    el.dataset.id = t.id;
    el.setAttribute("role", "tab");
    el.appendChild(ikon(t));
    el.onclick = () => {
      if (state.tab === t.id) return;
      state.tab = t.id;
      dinleList();
      cizMe();
    };
    tabs.appendChild(el);
  });

  yenileTabGorunusu();

  /* uzun basanda seçmə/kopyalama menyusu çıxmasın */
  root.addEventListener("contextmenu", (e) => e.preventDefault());
  root.addEventListener("selectstart", (e) => e.preventDefault());
  root.querySelector("#rtq-close").onclick = bagla;
  root.addEventListener("click", (e) => { if (e.target === root) bagla(); });
}

function ac() {
  if (!root) qur();
  root.classList.add("open");
  dinleMe();
  dinleList();
}
function bagla() {
  if (!root) return;
  root.classList.remove("open");
  if (renderT) { clearTimeout(renderT); renderT = null; }
  if (unsubList) { unsubList(); unsubList = null; }
  if (unsubMe) { unsubMe(); unsubMe = null; }
}

window.Reytinq = { ac, bagla };

if (!document.getElementById("rtq-css")) {
  const l = document.createElement("link");
  l.id = "rtq-css"; l.rel = "stylesheet"; l.href = "css/reytinq.css";
  document.head.appendChild(l);
}

document.addEventListener("menyu-sec", (e) => { if (e.detail === "reytinqler") ac(); });
