import { rtdb, fsdb } from "../core/firebase.js";
import { MASA_NOMRESI, OTURACAQ_SAYI } from "../core/config.js";
import { cinsTap, vipMi } from "./yardimci.js";
import { girisIcazesi } from "./masalar.js";
import { novbeBaxis, novbeBaslat } from "./novbe.js";
import { ref, get, set, remove, onValue, onDisconnect, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { doc, getDoc, getDocFromCache } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const yol = `masalar/${MASA_NOMRESI}/oturacaqlar`;
const ayrYol = `masalar/${MASA_NOMRESI}/ayrilma`;      // bağlantısı kəsilənlərin vaxtı
const opusYol = `masalar/${MASA_NOMRESI}/opus`;
const yigimYol = `masalar/${MASA_NOMRESI}/yigim`;                 // şəkil üstündəki öpüş/pomidor/tac/kokteyl
const yapisanYol = `masalar/${MASA_NOMRESI}/hediyyeYapisan`;      // şəklə yapışan hədiyyələr
const masa = document.getElementById("masa");
const yerler = [];

// 2 dəqiqə (120000 ms) qayitmasa masadan tam çıxarılır
const GRACE = 120000;

// Başqa oyunçu ayrılıbsa bu qədər ms sonra masada görünməz olur
const GORUNEN_GRACE = 5000;

const ALT_YERLER = [];
document.head.insertAdjacentHTML("beforeend", `
  <style>
    .yer.alt-yer .ad{display:none!important}
    #yenidenQosulOverlay{
      position:fixed;inset:0;background:rgba(0,0,0,.72);z-index:99999;
      display:none;align-items:center;justify-content:center;padding:16px;
    }
    #yenidenQosulOverlay.aciq{display:flex;}
    #yenidenQosulKutu{
      background:#1b1f2a;color:#fff;border:1px solid rgba(255,255,255,.15);
      border-radius:14px;padding:22px 20px;max-width:340px;width:100%;text-align:center;
      box-shadow:0 12px 32px rgba(0,0,0,.5);
    }
    #yenidenQosulKutu h3{margin:0 0 8px;font-size:18px;}
    #yenidenQosulKutu p{margin:0 0 18px;font-size:14px;color:#cfd6e4;line-height:1.4;}
    #yenidenQosulBtn{
      background:#22c55e;color:#0b1116;border:none;border-radius:10px;
      padding:11px 20px;font-size:15px;font-weight:700;cursor:pointer;width:100%;
    }
    #yenidenQosulBtn:disabled{opacity:.6;cursor:not-allowed;}
  </style>
`);

const gozle = (ms) => new Promise((r) => setTimeout(r, ms));

const offlineXetasiMi = (e) => {
  const msg = String((e && (e.code || e.message)) || "").toLowerCase();
  return msg.includes("offline") || msg.includes("unavailable") || msg.includes("network");
};

// Əvvəlcə normal getDoc, offline/zəif şəbəkədə cache-ə bax, yenə alınmasa bir neçə dəfə cəhd et
async function senediOxuGuvenli(docRef, cehdSayi = 3) {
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
      await gozle(1200 * (c + 1));
    }
  }
}

// "Yenidən qoşul" pəncərəsini yarat
function yenidenQosulPenceresiniGoster() {
  if (window.__masaCixir || !girisVar()) return;
  let ov = document.getElementById("yenidenQosulOverlay");
  if (!ov) {
    ov = document.createElement("div");
    ov.id = "yenidenQosulOverlay";
    ov.innerHTML = `
      <div id="yenidenQosulKutu">
        <h3>Masadan çıxarıldınız</h3>
        <p>2 dəqiqə ərzində oyun səhifəsinə qayıtmadığınız üçün masadan ayrıldınız.</p>
        <button id="yenidenQosulBtn" type="button">Yenidən qoşul</button>
      </div>
    `;
    document.body.appendChild(ov);

    ov.querySelector("#yenidenQosulBtn").addEventListener("click", async () => {
      const btn = ov.querySelector("#yenidenQosulBtn");
      btn.disabled = true;
      btn.textContent = "Masa seçilir...";
      window.__masaCixir = false;
      const yeniMasa = await tesadufiMasaSec();
      if (yeniMasa) {
        location.replace("oyun.html?masa=" + yeniMasa);
      } else {
        btn.disabled = false;
        btn.textContent = "Yenidən qoşul";
        ov.classList.remove("aciq");
        berpa();
      }
    });
  }
  ov.classList.add("aciq");
}

function yenidenQosulPenceresiniGizle() {
  const ov = document.getElementById("yenidenQosulOverlay");
  if (ov) ov.classList.remove("aciq");
}

for (let i = 0; i < OTURACAQ_SAYI; i++) {
  const d = document.createElement("div");
  d.className = "yer yer-" + i + (ALT_YERLER.includes(i) ? " alt-yer" : "");
  d.innerHTML = '<div class="foto"></div><div class="ad"></div>';

  d.querySelector(".foto").addEventListener("click", () => {
    const o = d._oyuncu;
    if (!o || !o.uid) return;
    if (typeof window.HediyyePenceresiAc === "function") {
      window.HediyyePenceresiAc(o);
    }
  });

  masa.appendChild(d);
  yerler.push(d);
}

let aktivOyuncu = null;
let sonData = {};
let xamData = {};
let ayrilma = {};
let offset = 0;
let oturmusam = false;
let berpaTimer = null;

const cariIstifadeciOxu = () => {
  try { return JSON.parse(localStorage.getItem("currentUser")) || null; } catch (e) { return null; }
};

const girisVar = () => {
  const c = cariIstifadeciOxu();
  return !!(c && c.docId);
};

const menimUid = () => {
  if (aktivOyuncu && aktivOyuncu.uid) return aktivOyuncu.uid;
  const c = cariIstifadeciOxu();
  return (c && c.docId) || null;
};

const vaxtiKecmisKey = (uid) => `vaxtiKecib_${MASA_NOMRESI}_${uid}`;
const vaxtiKecmisYaz = (uid) => {
  try { if (uid) sessionStorage.setItem(vaxtiKecmisKey(uid), "1"); } catch (e) {}
};
const vaxtiKecmisOxu = (uid) => {
  try { return !!(uid && sessionStorage.getItem(vaxtiKecmisKey(uid)) === "1"); } catch (e) { return false; }
};
const vaxtiKecmisSil = (uid) => {
  try { if (uid) sessionStorage.removeItem(vaxtiKecmisKey(uid)); } catch (e) {}
};

onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => { offset = s.val() || 0; });
onValue(ref(rtdb, ayrYol), (s) => {
  ayrilma = s.val() || {};
  yeniden();
  temizle();
});

function ayrilmisMi(o) {
  if (!o || !o.uid || o.uid === menimUid()) return false;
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
      .filter((k) => hamisi[k] && hamisi[k].uid === uid)
      .map((k) => remove(ref(rtdb, `${yol}/${k}`)))
  );
  await remove(ref(rtdb, `${opusYol}/${uid}`)).catch(() => {});
  await remove(ref(rtdb, `${yigimYol}/${uid}`)).catch(() => {});
  await remove(ref(rtdb, `${yapisanYol}/${uid}`)).catch(() => {});
  await remove(ref(rtdb, `${ayrYol}/${uid}`)).catch(() => {});
  await remove(ref(rtdb, "prezans/" + uid)).catch(() => {});
}

let zencir = Promise.resolve();
function ardicil(fn) {
  const p = zencir.then(fn);
  zencir = p.catch(() => {});
  return p;
}

const sonYerOxu = () => {
  try {
    const v = sessionStorage.getItem(`sonYer_${MASA_NOMRESI}_${aktivOyuncu && aktivOyuncu.uid}`);
    return v === null ? null : Number(v);
  } catch (e) { return null; }
};
const sonYerYaz = (i) => {
  try { sessionStorage.setItem(`sonYer_${MASA_NOMRESI}_${aktivOyuncu && aktivOyuncu.uid}`, String(i)); } catch (e) {}
};

function presenceKur(uid) {
  const r = ref(rtdb, `${ayrYol}/${uid}`);
  remove(r).catch(() => {});
  onDisconnect(r).set(serverTimestamp()).catch(() => {});
}

// 2 dəqiqə keçibsə və özüm hələ masada/ayrılmada görünürəmsə, özümü sil və pəncərəni aç
async function ozVaxtimKecibmiYoxla() {
  const uid = menimUid();
  if (!uid || window.__masaCixir || !girisVar()) return false;

  if (vaxtiKecmisOxu(uid)) {
    oturmusam = false;
    yenidenQosulPenceresiniGoster();
    return true;
  }

  const ayrVaxti = ayrilma[uid];
  if (ayrVaxti && (Date.now() + offset - ayrVaxti) >= GRACE) {
    oturmusam = false;
    vaxtiKecmisYaz(uid);
    await oyuncunuTamSil(uid);
    yenidenQosulPenceresiniGoster();
    return true;
  }
  return false;
}

async function tazele() {
  if (!oturmusam || !aktivOyuncu || window.__masaCixir || !girisVar()) return;
  if (await ozVaxtimKecibmiYoxla()) return;
  presenceKur(aktivOyuncu.uid);
  const i = sonYerOxu();
  if (i === null) return;
  const cur = (await get(ref(rtdb, `${yol}/${i}`))).val();
  if (!cur || cur.uid !== aktivOyuncu.uid) berpa();
}
onValue(ref(rtdb, ".info/connected"), (s) => { if (s.val()) tazele().catch(() => {}); });

// Başqa oyunçuların 2 dəqiqəlik vaxtı keçibsə bazadan təmizlə
function temizle() {
  const indi = Date.now() + offset;
  for (const k in xamData) {
    const o = xamData[k];
    if (!o || !o.uid) continue;
    const t = ayrilma[o.uid];
    if (!t || indi - t < GRACE) continue;

    if (o.uid === menimUid()) {
      vaxtiKecmisYaz(o.uid);
      oturmusam = false;
    }

    runTransaction(ref(rtdb, `${yol}/${k}`), (cur) => (cur && cur.uid === o.uid ? null : undefined), { applyLocally: false })
      .then((n) => {
        if (n.committed) {
          remove(ref(rtdb, `${ayrYol}/${o.uid}`)).catch(() => {});
          remove(ref(rtdb, `${opusYol}/${o.uid}`)).catch(() => {});
          hediyyeTemizle(o.uid);
        }
      }).catch(() => {});
  }
}

// Bazada ayrılma vaxtı keçmiş ("ilişmiş") oyunçuları masadan təmizlə
async function ilisikOyunculariTemizle() {
  try {
    const [oturSnap, ayrSnap] = await Promise.all([
      get(ref(rtdb, yol)),
      get(ref(rtdb, ayrYol))
    ]);
    const oturacaqlar = oturSnap.val() || {};
    const ayrVaxtlari = ayrSnap.val() || {};
    const indi = Date.now() + offset;

    for (const k in oturacaqlar) {
      const o = oturacaqlar[k];
      if (!o || !o.uid) continue;

      const t = ayrVaxtlari[o.uid];
      if (t && indi - t >= GRACE) {
        await runTransaction(
          ref(rtdb, `${yol}/${k}`),
          (cur) => (cur && cur.uid === o.uid ? null : undefined),
          { applyLocally: false }
        );
        remove(ref(rtdb, `${ayrYol}/${o.uid}`)).catch(() => {});
        remove(ref(rtdb, `${opusYol}/${o.uid}`)).catch(() => {});
        hediyyeTemizle(o.uid);
      }
    }
  } catch (e) {}
}

setInterval(() => {
  temizle();
  yeniden();
  if (document.visibilityState === "visible") {
    ozVaxtimKecibmiYoxla().catch(() => {});
  }
}, 1000);

setInterval(() => {
  ilisikOyunculariTemizle().catch(() => {});
}, 30000);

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
  for (const k in sonData) if (sonData[k] && sonData[k].uid !== oyuncu.uid) d[k] = sonData[k];
  d[i] = oyuncu;
  cizdir(d);
}

function gosterData(data) {
  const uid = menimUid();
  if (oturmusam && aktivOyuncu && !window.__masaCixir && girisVar() && !vaxtiKecmisOxu(uid)) {
    const var_ = Object.values(data).some((o) => o && o.uid === aktivOyuncu.uid);
    if (!var_) {
      const i = sonYerOxu();
      if (i !== null && !data[i]) return { ...data, [i]: aktivOyuncu };
    } else {
      const oz = Object.keys(data).filter((k) => data[k] && data[k].uid === aktivOyuncu.uid);
      const ev = String(sonYerOxu());
      if (oz.length > 1 && oz.includes(ev)) {
        const d = { ...data };
        oz.forEach((k) => { if (k !== ev) delete d[k]; });
        return d;
      }
    }
  }
  return data;
}

function yerItdiYoxla(data) {
  const uid = menimUid();
  if (!oturmusam || !aktivOyuncu || window.__masaCixir || !girisVar() || vaxtiKecmisOxu(uid)) return;
  clearTimeout(berpaTimer);
  const var_ = Object.values(data).some((o) => o && o.uid === aktivOyuncu.uid);
  if (var_) return;
  berpaTimer = setTimeout(() => {
    if (document.visibilityState === "visible") berpa();
  }, 250);
}

async function dublikatlariSil(uid, saxlaIndeks = null) {
  const snap = await get(ref(rtdb, yol));
  const hamisi = snap.val() || {};
  const silinecekler = [];
  for (const k in hamisi) {
    if (hamisi[k] && hamisi[k].uid === uid && String(k) !== String(saxlaIndeks)) {
      silinecekler.push(remove(ref(rtdb, `${yol}/${k}`)));
    }
  }
  if (silinecekler.length) {
    await Promise.all(silinecekler);
  }
}

async function saxla(oyuncu, k, movcud) {
  const r = ref(rtdb, `${yol}/${k}`);
  vaxtiKecmisSil(oyuncu.uid);
  yenidenQosulPenceresiniGizle();
  oturmusam = true;
  sonYerYaz(k);
  yerliGoster(k, oyuncu);
  const eyni = movcud && ["uid", "ad", "sekil", "vip", "cins"].every((f) => (movcud[f] || "") === (oyuncu[f] || ""));
  if (!eyni) await set(r, oyuncu);
  presenceKur(oyuncu.uid);
  window.dispatchEvent(new CustomEvent("oyuncuYerDeyisdi", { detail: { uid: oyuncu.uid, yeni: Number(k), qorundu: true } }));
}

async function yerTutIc(oyuncu, istisna) {
  const hamisi = (await get(ref(rtdb, yol))).val() || {};

  if (istisna === null) {
    for (const k in hamisi) {
      if (hamisi[k] && hamisi[k].uid === oyuncu.uid) {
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
  qarish(bos);
  if (istisna === null) {
    const ev = sonYerOxu();
    const p = bos.indexOf(ev);
    if (p > 0) { bos.splice(p, 1); bos.unshift(ev); }
  }

  for (const i of bos) {
    const r = ref(rtdb, `${yol}/${i}`);
    const netice = await runTransaction(r, (cur) => {
      if (!cur) return oyuncu;
      if (cur.uid === oyuncu.uid) return oyuncu;
      const t = ayrilma[cur.uid];
      if (t && (Date.now() + offset - t) >= GRACE) return oyuncu;
      return undefined;
    }, { applyLocally: false });
    if (netice.committed) {
      vaxtiKecmisSil(oyuncu.uid);
      yenidenQosulPenceresiniGizle();
      oturmusam = true;
      sonYerYaz(i);
      yerliGoster(i, oyuncu);
      presenceKur(oyuncu.uid);
      if (istisna !== null) {
        const eski = ref(rtdb, `${yol}/${istisna}`);
        runTransaction(eski, (cur) => (cur && cur.uid === oyuncu.uid ? null : undefined)).catch(() => {});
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
  const oz = Object.keys(hamisi).filter((k) => hamisi[k] && hamisi[k].uid === oyuncu.uid);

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
  if (aktivOyuncu) return;
  const cari = cariIstifadeciOxu();
  if (!cari || !cari.docId) return;
  try {
    const snap = await senediOxuGuvenli(doc(fsdb, "users", cari.docId), 2);
    if (snap.exists() && !snap.data().banned && !snap.data().gizli) {
      aktivOyuncu = cariProfilObyekti(cari, snap.data());
    }
  } catch (e) {
    if (offlineXetasiMi(e)) {
      aktivOyuncu = cariProfilObyekti(cari);
    }
  }
}

function berpa() {
  return ardicil(async () => {
    const uid = menimUid();
    if (window.__masaCixir || !girisVar() || vaxtiKecmisOxu(uid)) return;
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
      vaxtiKecmisSil(aktivOyuncu.uid);
      yenidenQosulPenceresiniGizle();
      const hamisi = (await get(ref(rtdb, yol))).val() || {};
      const oz = Object.keys(hamisi).filter((k) => hamisi[k] && hamisi[k].uid === aktivOyuncu.uid);
      if (!oz.length) return await yerTutIc(aktivOyuncu, null);
      return await yerTutIc(aktivOyuncu, oz[0]);
    } catch (e) {
      return false;
    }
  });
}
window.yerDeyis = yerDeyis;

// Çıxış düyməsi basılanda: dərhal (momentani) sil və "Yenidən qoşul" pəncərəsi çıxmasın
export async function masadanCix() {
  window.__masaCixir = true;
  oturmusam = false;
  clearTimeout(berpaTimer);
  yenidenQosulPenceresiniGizle();
  try {
    let uid = aktivOyuncu && aktivOyuncu.uid;
    if (!uid) { const c = cariIstifadeciOxu(); uid = c && c.docId; }
    vaxtiKecmisSil(uid);
    if (!uid) return;
    onDisconnect(ref(rtdb, `${ayrYol}/${uid}`)).cancel().catch(() => {});
    await oyuncunuTamSil(uid);
  } catch (e) {}
}
window.masadanCix = masadanCix;

document.addEventListener("click", (e) => {
  if (!(e.target.closest && e.target.closest("#cixisBtn"))) return;
  window.__masaCixir = true;
  yenidenQosulPenceresiniGizle();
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
    const vaxtiKecib = await ozVaxtimKecibmiYoxla();
    if (vaxtiKecib) return;

    await tazele().catch(() => {});
    if (oturmusam) berpa();
  }, 150);
}

document.addEventListener("visibilitychange", geriQayidandaYoxla);
window.addEventListener("pageshow", (e) => {
  if (e.persisted && !vaxtiKecmisOxu(menimUid())) window.__masaCixir = false;
  geriQayidandaYoxla();
});
window.addEventListener("focus", geriQayidandaYoxla);

async function kohneHediyyeleriTemizle(uid) {
  try {
    const hamisi = (await get(ref(rtdb, yol))).val() || {};
    const varYer = Object.values(hamisi).some((o) => o && o.uid === uid);
    const ayr = (await get(ref(rtdb, `${ayrYol}/${uid}`))).val();
    const uzaqdaIdim = !varYer || (ayr && Date.now() + offset - ayr >= GRACE);
    if (uzaqdaIdim) {
      hediyyeTemizle(uid);
      remove(ref(rtdb, `${opusYol}/${uid}`)).catch(() => {});
    }
  } catch (e) {}
}

async function katil(cari, profilP) {
  try {
    const snap = await (profilP || senediOxuGuvenli(doc(fsdb, "users", cari.docId), 3));
    if (!snap.exists()) { location.href = "index.html"; return; }
    const p = snap.data();

    if (p.banned) {
      alert("Hesabınız bloklanıb");
      localStorage.removeItem("currentUser");
      location.href = "index.html";
      return;
    }

    if (p.gizli) return;

    aktivOyuncu = cariProfilObyekti(cari, p);

    if (await ozVaxtimKecibmiYoxla()) return;

    await kohneHediyyeleriTemizle(cari.docId);
    await ardicil(() => oturacaqTap(aktivOyuncu));
  } catch (e) {
    if (offlineXetasiMi(e)) {
      aktivOyuncu = cariProfilObyekti(cari);
      if (await ozVaxtimKecibmiYoxla()) return;
      await ardicil(() => oturacaqTap(aktivOyuncu)).catch(() => {});
      setTimeout(() => { katil(cari, null).catch(() => {}); }, 3000);
      return;
    }
    console.warn("Masa giriş xətası:", e);
  }
}

async function tesadufiMasaSec() {
  for (let k = 0; k < 15; k++) {
    const n = String(1 + Math.floor(Math.random() * 40));
    if (n === MASA_NOMRESI) continue;
    if (window.TepikVur && window.TepikVur.qadagaVarmi(n, true)) continue;
    try {
      const m = await senediOxuGuvenli(doc(fsdb, "masalar", n), 1);
      const md = m.exists() ? m.data() : null;
      if (md && md.bitis > Date.now() && md.parolHash) continue;
      const dolu = Object.values((await get(ref(rtdb, `masalar/${n}/oturacaqlar`))).val() || {}).filter(Boolean).length;
      if (dolu >= OTURACAQ_SAYI) continue;
      return n;
    } catch (e) {}
  }
  return null;
}

export async function masaniBasla() {
  const cari = cariIstifadeciOxu();
  if (!cari || !cari.docId) { location.href = "index.html"; return; }

  if (!new URLSearchParams(location.search).has("masa")) {
    const n = await tesadufiMasaSec();
    if (n) { location.replace("oyun.html?masa=" + n); return; }
  }

  try {
    ilisikOyunculariTemizle().catch(() => {});

    const profilP = senediOxuGuvenli(doc(fsdb, "users", cari.docId), 3);
    profilP.catch(() => {});

    try {
      const icaze = await girisIcazesi(MASA_NOMRESI);
      if (!icaze) {
        alert("Bu masa parolludur");
        const g = sessionStorage.getItem("sonMasa") || "511";
        location.replace("oyun.html?masa=" + (g === MASA_NOMRESI ? "511" : g));
        return;
      }
    } catch (e) {
      if (!offlineXetasiMi(e)) throw e;
    }

    const ilk = new Promise((res) => onValue(ref(rtdb, yol), (s) => {
      const data = s.val() || {};
      xamData = data;
      cizdir(gosterData(data));
      yerItdiYoxla(data);
      temizle();
      res();
    }));
    katil(cari, profilP);
    await ilk;
  } catch (e) {
    if (!offlineXetasiMi(e)) {
      console.warn("Masa başlatma xətası:", e);
    }
  }
}
