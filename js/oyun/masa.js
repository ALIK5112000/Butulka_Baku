import { rtdb, fsdb } from "../core/firebase.js";
import { MASA_NOMRESI, OTURACAQ_SAYI } from "../core/config.js";
import { cinsTap, vipMi } from "./yardimci.js";
import { girisIcazesi } from "./masalar.js";
import { novbeBaxis, novbeBaslat } from "./novbe.js";
import { ref, get, set, remove, onValue, onDisconnect, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { doc, getDoc, getDocFromCache } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const yol = `masalar/${MASA_NOMRESI}/oturacaqlar`;
const ayrYol = `masalar/${MASA_NOMRESI}/ayrilma`;
const opusYol = `masalar/${MASA_NOMRESI}/opus`;
const yigimYol = `masalar/${MASA_NOMRESI}/yigim`;
const yapisanYol = `masalar/${MASA_NOMRESI}/hediyyeYapisan`;
const masa = document.getElementById("masa");
const yerler = [];

const GRACE = 120000;
const GORUNEN_GRACE = 5000;

const ALT_YERLER = [];
if (masa && !document.getElementById("altYerStil")) {
  const st = document.createElement("style");
  st.id = "altYerStil";
  st.textContent = ".yer.alt-yer .ad{display:none!important}";
  document.head.appendChild(st);
}

const gozle = (ms) => new Promise((r) => setTimeout(r, ms));

const offlineXetasiMi = (e) => {
  const msg = String((e && (e.code || e.message)) || "").toLowerCase();
  return msg.includes("offline") || msg.includes("unavailable") || msg.includes("network");
};

async function senediOxuGuvenli(docRef, cehdSayi = 2) {
  for (let c = 0; c < cehdSayi; c++) {
    try {
      return await getDoc(docRef);
    } catch (e) {
      if (c === 0) {
        try {
          const cached = await getDocFromCache(docRef);
          if (cached && cached.exists()) return cached;
        } catch (_) {}
      }
      if (!offlineXetasiMi(e) || c === cehdSayi - 1) throw e;
      await gozle(500 * (c + 1));
    }
  }
}

let aktivOyuncu = null;
let sonData = {};
let xamData = {};
let ayrilma = {};
let offset = 0;
let oturmusam = false;
let berpaTimer = null;
let ozSmaylAciqdir = false;
let oturacaqlarDinlenir = false;

const cariIstifadeciOxu = () => {
  try { return JSON.parse(localStorage.getItem("currentUser")) || null; } catch (e) { return null; }
};

const girisVar = () => {
  const c = cariIstifadeciOxu();
  return !!(c && c.docId);
};

const menimUid = () => {
  if (aktivOyuncu && aktivOyuncu.uid) return String(aktivOyuncu.uid);
  const c = cariIstifadeciOxu();
  return (c && c.docId) ? String(c.docId) : null;
};

const yerAcar = (uid) => {
  const id = uid || menimUid();
  return id ? `sonYer_${MASA_NOMRESI}_${id}` : null;
};

function smaylPanelAciqdir() {
  const S = window.SmaylPanel;
  const rootEl = document.querySelector(".sp-root");
  const byClass = !!(rootEl && (rootEl.classList.contains("open") || getComputedStyle(rootEl).display !== "none"));
  const byApi = !!(S && typeof S.acikdir === "function" && S.acikdir());
  return byClass || byApi;
}

function ozSekleToxunanda(uid) {
  const S = window.SmaylPanel;
  const H = window.HediyyePanel;

  if (typeof window.HediyyePenceresiBagla === "function") {
    window.HediyyePenceresiBagla();
  }
  if (H && typeof H.bagla === "function") {
    H.bagla();
  }

  if (smaylPanelAciqdir()) {
    ozSmaylAciqdir = false;
    if (S && typeof S.bagla === "function") S.bagla();
    if (window.ProfilKart && typeof window.ProfilKart.ac === "function") {
      window.ProfilKart.ac(uid);
    }
    return;
  }

  if (S && typeof S.ac === "function") {
    ozSmaylAciqdir = true;
    S.ac();
    return;
  }

  if (window.ProfilKart && typeof window.ProfilKart.ac === "function") {
    window.ProfilKart.ac(uid);
  }
}

document.addEventListener("click", (e) => {
  if (e.target && e.target.closest && e.target.closest(".sp-x")) {
    ozSmaylAciqdir = false;
  }
});

if (masa) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < OTURACAQ_SAYI; i++) {
    const d = document.createElement("div");
    d.className = "yer yer-" + i + (ALT_YERLER.includes(i) ? " alt-yer" : "");
    d.innerHTML = '<div class="foto"></div><div class="ad"></div>';

    d.querySelector(".foto").addEventListener("click", (e) => {
      const o = d._oyuncu;
      if (!o || !o.uid) return;

      if (String(o.uid) === String(menimUid())) {
        e.stopPropagation();
        e.stopImmediatePropagation();
        ozSekleToxunanda(o.uid);
        return;
      }

      ozSmaylAciqdir = false;
      if (typeof window.HediyyePenceresiAc === "function") {
        window.HediyyePenceresiAc(o);
      }
    }, true);

    frag.appendChild(d);
    yerler.push(d);
  }
  masa.appendChild(frag);
}

onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => { offset = s.val() || 0; });
onValue(ref(rtdb, ayrYol), (s) => {
  ayrilma = s.val() || {};
  yeniden();
  temizle();
});

function ayrilmisMi(o) {
  if (!o || !o.uid || String(o.uid) === String(menimUid())) return false;
  const t = ayrilma[o.uid];
  return !!t && (Date.now() + offset - t) >= GORUNEN_GRACE;
}

function yeniden() {
  cizdir(gosterData(xamData));
}

function hediyyeTemizle(uid) {
  if (!uid) return;
  remove(ref(rtdb, `${yigimYol}/${uid}`)).catch(() => {});
  remove(ref(rtdb, `${yapisanYol}/${uid}`)).catch(() => {});
}

async function oyuncunuTamSil(uid) {
  if (!uid) return;
  const hamisi = (await get(ref(rtdb, yol))).val() || {};
  await Promise.all(
    Object.keys(hamisi)
      .filter((k) => hamisi[k] && String(hamisi[k].uid) === String(uid))
      .map((k) => remove(ref(rtdb, `${yol}/${k}`)))
  );
  await Promise.all([
    remove(ref(rtdb, `${opusYol}/${uid}`)).catch(() => {}),
    remove(ref(rtdb, `${yigimYol}/${uid}`)).catch(() => {}),
    remove(ref(rtdb, `${yapisanYol}/${uid}`)).catch(() => {}),
    remove(ref(rtdb, `${ayrYol}/${uid}`)).catch(() => {}),
    remove(ref(rtdb, "prezans/" + uid)).catch(() => {})
  ]);
}

let zencir = Promise.resolve();
function ardicil(fn) {
  const p = zencir.then(fn);
  zencir = p.catch(() => {});
  return p;
}

const sonYerOxu = (uid) => {
  try {
    const key = yerAcar(uid);
    if (!key) return null;
    const v = sessionStorage.getItem(key);
    if (v === null || v === "") return null;
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 && n < OTURACAQ_SAYI ? n : null;
  } catch (e) { return null; }
};

const sonYerYaz = (i, uid) => {
  try {
    const key = yerAcar(uid);
    if (!key) return;
    sessionStorage.setItem(key, String(i));
  } catch (e) {}
};

function presenceKur(uid) {
  const r = ref(rtdb, `${ayrYol}/${uid}`);
  remove(r).catch(() => {});
  onDisconnect(r).set(serverTimestamp()).catch(() => {});
}

async function tazele() {
  if (!oturmusam || !aktivOyuncu || window.__masaCixir || !girisVar()) return;
  presenceKur(aktivOyuncu.uid);
  const i = sonYerOxu(aktivOyuncu.uid);
  if (i === null) return;
  const cur = (await get(ref(rtdb, `${yol}/${i}`))).val();
  if (!cur || String(cur.uid) !== String(aktivOyuncu.uid)) berpa();
}
onValue(ref(rtdb, ".info/connected"), (s) => { if (s.val()) tazele().catch(() => {}); });

const temizlenir = new Set();
function temizle() {
  const indi = Date.now() + offset;
  for (const k in xamData) {
    const o = xamData[k];
    if (!o || !o.uid || String(o.uid) === String(menimUid())) continue;
    const t = ayrilma[o.uid];
    if (!t || indi - t < GRACE) continue;

    const kilid = k + "|" + o.uid;
    if (temizlenir.has(kilid)) continue;
    temizlenir.add(kilid);

    runTransaction(ref(rtdb, `${yol}/${k}`), (cur) => (cur && String(cur.uid) === String(o.uid) ? null : undefined), { applyLocally: false })
      .then((n) => {
        if (n.committed) {
          remove(ref(rtdb, `${ayrYol}/${o.uid}`)).catch(() => {});
          remove(ref(rtdb, `${opusYol}/${o.uid}`)).catch(() => {});
          hediyyeTemizle(o.uid);
        }
      })
      .catch(() => {})
      .finally(() => { setTimeout(() => temizlenir.delete(kilid), 5000); });
  }
}

setInterval(() => {
  if (!Object.keys(ayrilma).length) return;
  temizle();
  yeniden();
}, 2500);

function qarish(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const gorunenSekil = (o) => (o && window.blokluMu && window.blokluMu(o.uid) && window.IGNORE_IMG) ? window.IGNORE_IMG : (o && o.sekil) || "";

function cizdir(data) {
  sonData = data || {};
  const gorulen = new Set();
  yerler.forEach((d, i) => {
    let o = sonData[i];
    if (o && ayrilmisMi(o)) o = null;
    if (o && gorulen.has(o.uid)) o = null;
    if (o) gorulen.add(o.uid);

    d._oyuncu = o ? { ...o, yer: i } : null;

    const sekil = o ? gorunenSekil(o) : "";
    const sig = o ? o.uid + "|" + o.ad + "|" + sekil : "";
    if (d._sig === sig) return;
    d._sig = sig;
    d.classList.toggle("dolu", !!o);
    if (o) d.dataset.uid = o.uid; else delete d.dataset.uid;
    if (o) {
      d.querySelector(".ad").textContent = o.ad;
      const s = sekil ? String(sekil).replace(/"/g, "%22") : "";
      d.querySelector(".foto").style.backgroundImage = s ? `url("${s}")` : "";
    } else {
      d.querySelector(".ad").textContent = "";
      d.querySelector(".foto").style.backgroundImage = "";
    }
  });
}

document.addEventListener("blok-deyisdi", () => { cizdir(sonData); });

function yerliGoster(i, oyuncu) {
  const d = {};
  for (const k in sonData) if (sonData[k] && String(sonData[k].uid) !== String(oyuncu.uid)) d[k] = sonData[k];
  d[i] = oyuncu;
  cizdir(d);
}

// Oyunçunun yerini dəyişməməsi üçün bazadakı mövcud oturacağı əsas götürürük
function gosterData(data) {
  const uid = menimUid();
  if (oturmusam && aktivOyuncu && !window.__masaCixir && girisVar() && uid) {
    const movcudYerler = Object.keys(data).filter((k) => data[k] && String(data[k].uid) === String(uid));
    if (movcudYerler.length > 0) {
      const saxlanacaq = movcudYerler[0];
      sonYerYaz(saxlanacaq, uid);
      if (movcudYerler.length > 1) {
        const d = { ...data };
        movcudYerler.forEach((k) => { if (k !== saxlanacaq) delete d[k]; });
        return d;
      }
      return data;
    }
    const i = sonYerOxu(uid);
    if (i !== null && !data[i]) {
      return { ...data, [i]: aktivOyuncu };
    }
  }
  return data;
}

function yerItdiYoxla(data) {
  const uid = menimUid();
  if (!oturmusam || !aktivOyuncu || window.__masaCixir || !girisVar() || !uid) return;
  clearTimeout(berpaTimer);
  const var_ = Object.values(data).some((o) => o && String(o.uid) === String(uid));
  if (var_) return;
  berpaTimer = setTimeout(() => {
    if (document.visibilityState === "visible" && oturmusam && !window.__masaCixir) {
      const hələYoxdur = !Object.values(xamData).some((o) => o && String(o.uid) === String(uid));
      if (hələYoxdur) berpa();
    }
  }, 1200);
}

async function dublikatlariSil(uid, saxlaIndeks = null) {
  const snap = await get(ref(rtdb, yol));
  const hamisi = snap.val() || {};
  const silinecekler = [];
  for (const k in hamisi) {
    if (hamisi[k] && String(hamisi[k].uid) === String(uid) && String(k) !== String(saxlaIndeks)) {
      silinecekler.push(remove(ref(rtdb, `${yol}/${k}`)));
    }
  }
  if (silinecekler.length) {
    await Promise.all(silinecekler);
  }
}

async function saxla(oyuncu, k, movcud) {
  const r = ref(rtdb, `${yol}/${k}`);
  oturmusam = true;
  sonYerYaz(k, oyuncu.uid);
  yerliGoster(k, oyuncu);
  const eyni = movcud && ["uid", "ad", "sekil", "vip", "cins"].every((f) => (movcud[f] || "") === (oyuncu[f] || ""));
  if (!eyni) await set(r, oyuncu);
  presenceKur(oyuncu.uid);
  window.dispatchEvent(new CustomEvent("oyuncuYerDeyisdi", { detail: { uid: oyuncu.uid, yeni: Number(k), qorundu: true } }));
}

async function yerTutIc(oyuncu, istisna) {
  const hamisi = (await get(ref(rtdb, yol))).val() || {};

  // Əgər istisna yoxdursa (yeni oturma/bərpa), oyunçu artıq oturubsa yerini dəyişmirik
  if (istisna === null) {
    for (const k in hamisi) {
      if (hamisi[k] && String(hamisi[k].uid) === String(oyuncu.uid)) {
        await saxla(oyuncu, k, hamisi[k]);
        return true;
      }
    }
  }

  const bos = [];
  for (let i = 0; i < OTURACAQ_SAYI; i++) {
    const dolu = hamisi[i] && !ayrilmisMi(hamisi[i]);
    if (!dolu && String(i) !== String(istisna)) bos.push(i);
  }

  if (istisna === null) {
    const ev = sonYerOxu(oyuncu.uid);
    if (ev !== null && bos.includes(ev)) {
      bos.splice(bos.indexOf(ev), 1);
      bos.unshift(ev);
    } else {
      qarish(bos);
    }
  } else {
    qarish(bos);
  }

  for (const i of bos) {
    const r = ref(rtdb, `${yol}/${i}`);
    const netice = await runTransaction(r, (cur) => {
      if (!cur) return oyuncu;
      if (String(cur.uid) === String(oyuncu.uid)) return oyuncu;
      const t = ayrilma[cur.uid];
      if (t && (Date.now() + offset - t) >= GRACE) return oyuncu;
      return undefined;
    }, { applyLocally: false });
    if (netice.committed) {
      oturmusam = true;
      sonYerYaz(i, oyuncu.uid);
      yerliGoster(i, oyuncu);
      presenceKur(oyuncu.uid);
      if (istisna !== null) {
        const eski = ref(rtdb, `${yol}/${istisna}`);
        runTransaction(eski, (cur) => (cur && String(cur.uid) === String(oyuncu.uid) ? null : undefined)).catch(() => {});
        remove(ref(rtdb, `${opusYol}/${oyuncu.uid}`)).catch(() => {});
        hediyyeTemizle(oyuncu.uid);
        window.dispatchEvent(new CustomEvent("oyuncuYerDeyisdi", { detail: { uid: oyuncu.uid, kohne: Number(istisna), yeni: i } }));
      } else {
        window.dispatchEvent(new CustomEvent("oyuncuYerDeyisdi", { detail: { uid: oyuncu.uid, yeni: i } }));
      }
      await dublikatlariSil(oyuncu.uid, i);
      return true;
    }
  }
  return false;
}
const yerTut = (oyuncu) => yerTutIc(oyuncu, null);

async function oturacaqTap(oyuncu) {
  if (window.TepikVur && window.TepikVur.qadagaVarmi(MASA_NOMRESI)) return;

  const hamisi = (await get(ref(rtdb, yol))).val() || {};
  const oz = Object.keys(hamisi).filter((k) => hamisi[k] && String(hamisi[k].uid) === String(oyuncu.uid));

  if (oz.length > 0) {
    await saxla(oyuncu, oz[0], hamisi[oz[0]]);
    if (oz.length > 1) await dublikatlariSil(oyuncu.uid, oz[0]);
    return;
  }

  if (!(await novbeBaxis(oyuncu.uid)) && (await yerTut(oyuncu))) return;
  novbeBaslat(oyuncu, yerTut);
}

function cariProfilObyekti(cari, p = {}) {
  return {
    uid: cari.docId,
    ad: p.username || cari.username || "Oyunçu",
    sekil: p.avatar || cari.avatar || "",
    vip: vipMi(p),
    cins: cinsTap(p.gender || cari.gender)
  };
}

async function aktivOyuncuHazirla() {
  const cari = cariIstifadeciOxu();
  if (!cari || !cari.docId) return;
  if (!aktivOyuncu) {
    aktivOyuncu = cariProfilObyekti(cari);
  }
  try {
    const snap = await senediOxuGuvenli(doc(fsdb, "users", cari.docId), 1);
    if (snap.exists() && !snap.data().banned && !snap.data().gizli) {
      aktivOyuncu = cariProfilObyekti(cari, snap.data());
    }
  } catch (e) {}
}

function berpa() {
  return ardicil(async () => {
    if (window.__masaCixir || !girisVar()) return;
    try {
      await aktivOyuncuHazirla();
      if (!aktivOyuncu) return;
      await oturacaqTap(aktivOyuncu);
    } catch (e) {}
  });
}

export function yerDeyis() {
  return ardicil(async () => {
    try {
      await aktivOyuncuHazirla();
      if (!aktivOyuncu) return false;
      if (window.TepikVur && window.TepikVur.qadagaVarmi(MASA_NOMRESI)) return false;
      window.__masaCixir = false;
      const hamisi = (await get(ref(rtdb, yol))).val() || {};
      const oz = Object.keys(hamisi).filter((k) => hamisi[k] && String(hamisi[k].uid) === String(aktivOyuncu.uid));
      if (!oz.length) return await yerTutIc(aktivOyuncu, null);
      return await yerTutIc(aktivOyuncu, oz[0]);
    } catch (e) {
      return false;
    }
  });
}
window.yerDeyis = yerDeyis;

export async function masadanCix() {
  window.__masaCixir = true;
  oturmusam = false;
  clearTimeout(berpaTimer);
  try {
    let uid = aktivOyuncu && aktivOyuncu.uid;
    if (!uid) { const c = cariIstifadeciOxu(); uid = c && c.docId; }
    if (!uid) return;
    onDisconnect(ref(rtdb, `${ayrYol}/${uid}`)).cancel().catch(() => {});
    await oyuncunuTamSil(uid);
  } catch (e) {}
}
window.masadanCix = masadanCix;

document.addEventListener("click", (e) => {
  if (!(e.target.closest && e.target.closest("#cixisBtn"))) return;
  window.__masaCixir = true;
  masadanCix();
}, true);

window.addEventListener("pagehide", () => {
  if (window.__masaCixir) return;
  const uid = menimUid();
  if (uid) {
    set(ref(rtdb, `${ayrYol}/${uid}`), serverTimestamp()).catch(() => {});
  }
});

let yoxlaTimer = null;
async function geriQayidandaYoxla() {
  if (document.visibilityState !== "visible") return;
  clearTimeout(yoxlaTimer);
  yoxlaTimer = setTimeout(async () => {
    if (window.__masaCixir || !girisVar()) return;
    await tazele().catch(() => {});
    if (oturmusam) berpa();
  }, 200);
}

document.addEventListener("visibilitychange", geriQayidandaYoxla);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) window.__masaCixir = false;
  geriQayidandaYoxla();
});
window.addEventListener("focus", geriQayidandaYoxla);

async function kohneHediyyeleriTemizle(uid) {
  try {
    const [hamisiSnap, ayrSnap] = await Promise.all([
      get(ref(rtdb, yol)),
      get(ref(rtdb, `${ayrYol}/${uid}`))
    ]);
    const hamisi = hamisiSnap.val() || {};
    const varYer = Object.values(hamisi).some((o) => o && String(o.uid) === String(uid));
    const ayr = ayrSnap.val();
    const uzaqdaIdim = !varYer || (ayr && Date.now() + offset - ayr >= GRACE);
    if (uzaqdaIdim) {
      hediyyeTemizle(uid);
      remove(ref(rtdb, `${opusYol}/${uid}`)).catch(() => {});
    }
  } catch (e) {}
}

async function katil(cari, profilP) {
  try {
    // Əvvəl localStorage profili ilə dərhal masaya otururuq ki, profil gecikməsin
    aktivOyuncu = cariProfilObyekti(cari);
    await ardicil(() => oturacaqTap(aktivOyuncu));

    const snap = await (profilP || senediOxuGuvenli(doc(fsdb, "users", cari.docId), 1));
    if (snap && snap.exists()) {
      const p = snap.data();
      if (p.banned) {
        alert("Hesabınız bloklanıb");
        localStorage.removeItem("currentUser");
        location.href = "index.html";
        return;
      }
      if (!p.gizli) {
        const yenilenmis = cariProfilObyekti(cari, p);
        aktivOyuncu = yenilenmis;
        const ozYer = sonYerOxu(cari.docId);
        if (ozYer !== null) {
          await saxla(yenilenmis, ozYer, xamData[ozYer]);
        }
      }
    }
    kohneHediyyeleriTemizle(cari.docId).catch(() => {});
  } catch (e) {
    if (!offlineXetasiMi(e)) {
      console.warn("Masa giriş xətası:", e);
    }
  }
}

async function tesadufiMasaSec() {
  const namizedler = [];
  const istifadeOlunan = new Set([MASA_NOMRESI]);
  for (let k = 0; k < 24 && namizedler.length < 8; k++) {
    const n = String(1 + Math.floor(Math.random() * 40));
    if (istifadeOlunan.has(n)) continue;
    istifadeOlunan.add(n);
    if (window.TepikVur && window.TepikVur.qadagaVarmi(n, true)) continue;
    namizedler.push(n);
  }

  const yoxlamalar = await Promise.all(
    namizedler.map(async (n) => {
      try {
        const [m, oSnap] = await Promise.all([
          senediOxuGuvenli(doc(fsdb, "masalar", n), 1),
          get(ref(rtdb, `masalar/${n}/oturacaqlar`))
        ]);
        const md = m && m.exists() ? m.data() : null;
        if (md && md.bitis > Date.now() && md.parolHash) return null;
        const dolu = Object.values((oSnap && oSnap.val()) || {}).filter(Boolean).length;
        if (dolu >= OTURACAQ_SAYI) return null;
        return n;
      } catch (e) {
        return null;
      }
    })
  );

  return yoxlamalar.find(Boolean) || null;
}

function oturacaqlariDinleBaslat() {
  if (oturacaqlarDinlenir) return Promise.resolve();
  oturacaqlarDinlenir = true;

  return new Promise((res) => {
    let ilkResolved = false;
    onValue(ref(rtdb, yol), (s) => {
      const data = s.val() || {};
      xamData = data;
      cizdir(gosterData(data));
      yerItdiYoxla(data);
      temizle();
      if (!ilkResolved) {
        ilkResolved = true;
        res();
      }
    });
  });
}

export async function masaniBasla() {
  const cari = cariIstifadeciOxu();
  if (!cari || !cari.docId) { location.href = "index.html"; return; }

  if (!new URLSearchParams(location.search).has("masa")) {
    const n = await tesadufiMasaSec();
    if (n) { location.replace("oyun.html?masa=" + n); return; }
  }

  try {
    const profilP = senediOxuGuvenli(doc(fsdb, "users", cari.docId), 1);
    profilP.catch(() => {});

    const icazeP = girisIcazesi(MASA_NOMRESI).catch((e) => (offlineXetasiMi(e) ? true : Promise.reject(e)));

    const icaze = await icazeP;
    if (!icaze) {
      alert("Bu masa parolludur");
      const g = sessionStorage.getItem("sonMasa") || "511";
      location.replace("oyun.html?masa=" + (g === MASA_NOMRESI ? "511" : g));
      return;
    }

    await oturacaqlariDinleBaslat();
    await katil(cari, profilP);
  } catch (e) {
    if (!offlineXetasiMi(e)) {
      console.warn("Masa başlatma xətası:", e);
    }
  }
}
