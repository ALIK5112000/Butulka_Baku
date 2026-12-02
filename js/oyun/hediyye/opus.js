/* =====================================================================
   opus.js — "Öpüş" hədiyyəsi (DÜZƏLDİLMİŞ VERSİYA)
   Əvvəlki düzəlişlər saxlanılıb (paralel yayım, ürək geri qaytarma və s.).
   YENİ DÜZƏLİŞLƏR:
   1) Uçan öpüş artıq başqa hədiyyə atılanda havada solub silinmir:
      sona qədər uçur, qonandan SONRA solur.
   2) Bazadan silinmə (rollback) yalnız həmin öpüşü ləğv edir; başqa hədiyyənin
      silinməsi öpüşlərə toxunmur. Ləğv edilən uçuş qonmur (əvvəl yenə qonurdu).
   3) Köhnəlmiş (artıq solmağa məhkum) öpüş qonanda şəkildəki ən yeni başqa
      hədiyyəni solmur.
   4) "Ən əvvəl atılan birinci solur" atılma sırasına görə işləyir.
   ===================================================================== */
import { rtdb, fsdb } from "../../core/firebase.js";
import { MASA_NOMRESI } from "../../core/config.js";
import { cariOyuncu, toast } from "../yardimci.js";
import { ref, set, onChildAdded, onChildChanged, onChildRemoved, onValue,
         runTransaction as rtTransaction, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { doc, runTransaction as fsTransaction, updateDoc, increment }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const CFG = {
  img:      "images/hediyye/opus.png",
  sesUcus:  "sesler/opus_ucus.mp3",
  sesDusme: "sesler/opus_dusme.mp3",
  sesSeviyye: 1,

  ad: "Öpüş",
  qiymet: 1,
  sira: 10,

  UCUS_MS: 4870,
  SES_UCUS_GECIKME: 480,
  SES_DUSME_GECIKME: 300,
  GIRIS_MS: 450,
  GIRIS_OPASITE: 0.4,
  GIRIS_OLCU: 0.85,
  OLCU_UCUS: 0.42,
  OLCU_QONMUS: 0.307,
  OLCU_KICILME_BAS: 0.67,
  OLCU_KICILME_SON: 0.96,
  ROT_BAS: 7,
  ROT_SON: 89,
  MAKS_QALAN: 5,
  SOLMA_GECIKME: 14000,
  SOLMA_MS: 2500,
  DIGER_QONMA_MS: 4870,
  QONMA_KENAR: 0.16,
  Z: 99999,
  SOLDURMAYANLAR: ["klip", "mahni", "musiqi", "ses", "mesaj", "gizli"]
};

const EN_HUNDUR = 613 / 802;
const yigimYol = `masalar/${MASA_NOMRESI}/yigim`;
const yapisanYol = `masalar/${MASA_NOMRESI}/hediyyeYapisan`;
const opusYol = `masalar/${MASA_NOMRESI}/opus`;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rastgele = () => {
  const k = CFG.QONMA_KENAR;
  return { x: k + Math.random() * (1 - 2 * k), y: k + Math.random() * (1 - 2 * k) };
};

let atilmaSayi = 0; // atılma sırası

// ---------- server vaxtı ----------
let offset = 0;
onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => { offset = Number(s.val()) || 0; });

// ---------- oyunçu fotosunu tap (.orta və ya .yer > .foto) ----------
function fotoOf(el) {
  if (!el) return null;
  if (el.classList && el.classList.contains("foto")) return el;
  return el.querySelector(".foto") || el;
}

function gorunur(el) {
  if (!el || el.isConnected === false) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return false;
  let p = el, n = 0;
  while (p && n++ < 8) {
    const cs = getComputedStyle(p);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.05) return false;
    p = p.parentElement;
  }
  return true;
}

function sekilUrl(el) {
  if (!el) return "";
  if (el.tagName === "IMG") return el.currentSrc || el.src || "";
  const b = (el.style && el.style.backgroundImage) || getComputedStyle(el).backgroundImage || "";
  const m = /url\((['"]?)(.*?)\1\)/.exec(b);
  return m ? m[2] : "";
}

function eyniSekil(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length < 8 || b.length < 8) return false;
  return a.slice(-b.length) === b || b.slice(-a.length) === a;
}

const yerTap = (uid) => (uid == null ? null : document.querySelector('.yer.dolu[data-uid="' + String(uid).replace(/"/g, "") + '"]'));

function avatarTap(uid) {
  if (uid == null) return null;
  const s = String(uid).replace(/"/g, "");

  // 1) Ortada data-uid ilə olan oyunçu
  const ortaList = document.querySelectorAll('.orta[data-uid="' + s + '"]');
  for (let i = ortaList.length - 1; i >= 0; i--) {
    const ofoto = fotoOf(ortaList[i]);
    if (gorunur(ofoto)) return ofoto;
  }

  // 2) Ortada data-uid yoxdursa, şəklinə görə .orta içindən tap
  const yerEl = yerTap(s);
  if (yerEl) {
    const yerSekil = sekilUrl(fotoOf(yerEl));
    if (yerSekil) {
      const butunOrta = document.querySelectorAll("#masa .orta");
      for (let j = butunOrta.length - 1; j >= 0; j--) {
        const mf = fotoOf(butunOrta[j]);
        if (gorunur(mf) && eyniSekil(sekilUrl(mf), yerSekil)) return mf;
      }
    }
  }

  // 3) Öz oturduğu yerin .foto elementi
  const yerList = document.querySelectorAll('.yer[data-uid="' + s + '"]');
  for (let k = yerList.length - 1; k >= 0; k--) {
    const yf = fotoOf(yerList[k]);
    if (gorunur(yf)) return yf;
  }

  return yerEl ? fotoOf(yerEl) : null;
}

// ---------- səs ----------
const sesKes = {};
function sesCal(url, gecikme) {
  return setTimeout(() => {
    try {
      const a = sesKes[url] || (sesKes[url] = new Audio(url));
      const c = a.cloneNode();
      c.volume = CFG.sesSeviyye;
      const p = c.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }, Math.max(0, gecikme));
}
try {
  new Image().src = CFG.img;
  [CFG.sesUcus, CFG.sesDusme].forEach((u) => { const a = new Audio(u); a.preload = "auto"; sesKes[u] = a; });
} catch (e) {}

// ---------- qonmuş öpüşləri canlı izləmə (ortaya çıxanda / oturanda) ----------
const qonmuslar = [];
let izleRaf = 0;

function izleDongu() {
  for (let i = qonmuslar.length - 1; i >= 0; i--) {
    const item = qonmuslar[i];
    if (!item.el || !item.el.isConnected) {
      qonmuslar.splice(i, 1);
      continue;
    }
    const hedefEl = item.uid ? avatarTap(item.uid) : item.to;
    if (!hedefEl || !gorunur(hedefEl)) {
      item.el.style.visibility = "hidden";
      continue;
    }
    const r = hedefEl.getBoundingClientRect();
    const w = r.width * CFG.OLCU_QONMUS;
    item.el.style.visibility = "visible";
    item.el.style.width = w + "px";
    item.el.style.left = (r.left + r.width * item.pos.x) + "px";
    item.el.style.top = (r.top + r.height * item.pos.y) + "px";
  }
  if (qonmuslar.length > 0) {
    izleRaf = requestAnimationFrame(izleDongu);
  } else {
    izleRaf = 0;
  }
}

function izlemeyeElaveEt(el, uid, to, pos) {
  qonmuslar.push({ el, uid: uid ? String(uid) : null, to, pos });
  if (!izleRaf) izleRaf = requestAnimationFrame(izleDongu);
}

// tək bir öpüşü ömrü bitəndə tədricən soldur
function solsun(s) {
  if (s.__solma) return;
  s.__solma = setTimeout(() => {
    if (s.__solur) return;
    s.__solur = true;
    s.style.transition = "opacity " + CFG.SOLMA_MS + "ms linear";
    void s.offsetWidth;
    requestAnimationFrame(() => { s.style.opacity = "0"; });
    setTimeout(() => { if (s.parentNode) s.parentNode.removeChild(s); }, CFG.SOLMA_MS + 80);
  }, CFG.SOLMA_GECIKME);
}

// gözləmədən, tədricən solsun (YALNIZ qonmuş öpüşlər üçün)
function solsunDerhal(s, ms) {
  if (!s || s.__solur) return;
  s.__solur = true;
  if (s.__solma) clearTimeout(s.__solma);
  s.__solma = 1;
  const sure = ms || CFG.SOLMA_MS;
  s.style.transition = "opacity " + sure + "ms linear";
  void s.offsetWidth;
  requestAnimationFrame(() => { s.style.opacity = "0"; });
  setTimeout(() => { if (s.parentNode) s.parentNode.removeChild(s); }, sure + 80);
}

// limit (MAKS_QALAN) aşanda ən əvvəl atılan 1-ci öpüşdən başlayaraq tədricən soldur
function enKohneOpusuSoldur(sUid) {
  if (!sUid) return;
  const list = document.querySelectorAll('.opus-stk[data-opus-uid="' + sUid + '"]');
  const aktivler = [];
  for (let i = 0; i < list.length; i++) {
    if (!list[i].__solur) aktivler.push(list[i]);
  }
  aktivler.sort((a, b) => (a.__no || 0) - (b.__no || 0));
  while (aktivler.length > CFG.MAKS_QALAN) {
    const enKohne = aktivler.shift();
    solsunDerhal(enKohne);
  }
}

// başqa hədiyyə düşəndə öpüşləri ən əvvəl atılandan başlayaraq pilləli soldur.
// Uçan öpüşə toxunmur: onu işarələyir, qonandan sonra solacaq.
function solsunUid(uid) {
  if (uid == null) return;
  const sUid = String(uid).replace(/"/g, "");
  const list = document.querySelectorAll('.opus-stk[data-opus-uid="' + sUid + '"], .opus-ucan[data-opus-uid="' + sUid + '"]');
  const aktiv = [];
  list.forEach((s) => { if (!s.__solur && !s.__solacaq) aktiv.push(s); });
  aktiv.sort((a, b) => (a.__no || 0) - (b.__no || 0));
  let novbe = 0;
  aktiv.forEach((s) => {
    if (s.classList.contains("opus-ucan")) { s.__solacaq = true; return; }
    setTimeout(() => solsunDerhal(s, 3000), novbe * 350);
    novbe++;
  });
}

function qon(to, uid, pos, evvelkiSolur, no, id) {
  const sUid = uid != null ? String(uid) : "";
  const hedefEl = sUid ? (avatarTap(sUid) || fotoOf(to)) : fotoOf(to);
  if (!hedefEl) return;

  const r = hedefEl.getBoundingClientRect();
  const w = (r.width || 80) * CFG.OLCU_QONMUS;

  const s = document.createElement("img");
  s.src = CFG.img;
  s.draggable = false;
  s.className = "hed-stk opus-stk";
  s.__no = no || ++atilmaSayi;
  s.__id = id || null;
  if (sUid) {
    s.dataset.opusUid = sUid;
    s.setAttribute("data-yapisan-uid", sUid);
  }
  s.style.cssText =
    "position:fixed;pointer-events:none;user-select:none;-webkit-user-drag:none;z-index:55;" +
    "left:" + (r.left + r.width * pos.x) + "px;top:" + (r.top + r.height * pos.y) + "px;" +
    "width:" + w + "px;height:auto;opacity:1;" +
    "transform:translate(-50%,-50%) rotate(" + CFG.ROT_SON + "deg);" +
    "transition:opacity " + CFG.SOLMA_MS + "ms linear;";
  document.body.appendChild(s);

  izlemeyeElaveEt(s, sUid || null, hedefEl, pos);

  if (evvelkiSolur) {
    solsunDerhal(s, 3000);
  } else {
    // Hər öpüş öz ömrü bitəndə tədricən solsun, çoxlu atılanda ən əvvəlki 1-ci solsun
    solsun(s);
    if (sUid) enKohneOpusuSoldur(sUid);
  }

  // Şəkildəki başqa növ hədiyyələri tədricən soldur — YALNIZ bu öpüş hələ ən yenisidirsə.
  // Artıq başqa hədiyyə tərəfindən əvəzlənmiş (solmağa məhkum) öpüş yeni hədiyyəni solmur.
  if (sUid && !evvelkiSolur) {
    document.querySelectorAll('[data-yapisan-uid="' + sUid + '"]:not(.opus-stk)').forEach((el, idx) => {
      if (el.__solur) return;
      el.__solur = true;
      setTimeout(() => {
        el.style.transition = "opacity 3.5s linear";
        requestAnimationFrame(() => { el.style.opacity = "0"; });
        setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 3580);
      }, idx * 350);
    });
  }
}

// id verilsə: yalnız həmin öpüş ləğv edilir. id yoxdursa: həmin oyunçunun bütün öpüşləri.
// Qonmuşlar silinir; uçanlar ləğv işarəsi alır və uçuş dövrəsi özü təmiz dayanır (qonmur).
function temizleUid(uid, id) {
  if (uid == null) return;
  const sUid = String(uid);
  document.querySelectorAll('.opus-stk[data-opus-uid="' + sUid + '"], .opus-ucan[data-opus-uid="' + sUid + '"]').forEach((s) => {
    if (id && s.__id !== id) return;
    if (s.classList.contains("opus-ucan")) { s.__iptal = true; return; }
    if (s.__solma) clearTimeout(s.__solma);
    if (s.parentNode) s.parentNode.removeChild(s);
  });
}

// ---------- uçuş ----------
function at(o) {
  o = o || {};
  const uid = o.uid != null ? String(o.uid) : null;
  const toEl = typeof o.to === "string" ? document.querySelector(o.to) : o.to;
  const fromEl = typeof o.from === "string" ? document.querySelector(o.from) : o.from;

  const getHedefEl = () => (uid ? (avatarTap(uid) || fotoOf(toEl)) : fotoOf(toEl));
  const ilkHedef = getHedefEl();
  if (!ilkHedef) return null;

  const pos = o.x != null && o.y != null ? { x: o.x, y: o.y } : rastgele();
  const gec = Math.max(0, o.gec || 0);
  const no = ++atilmaSayi;

  const fr = (fromEl || ilkHedef).getBoundingClientRect();
  const sx = fr.left + fr.width / 2, sy = fr.top + fr.height / 2;

  const fly = document.createElement("img");
  fly.src = CFG.img;
  fly.draggable = false;
  fly.className = "opus-ucan";
  fly.__no = no;
  fly.__id = o.id || null;
  if (uid) fly.dataset.opusUid = uid;
  fly.style.cssText =
    "position:fixed;left:0;top:0;pointer-events:none;user-select:none;will-change:transform,opacity;z-index:" + CFG.Z + ";";
  document.body.appendChild(fly);

  const t1 = gec <= CFG.SES_UCUS_GECIKME + 300 ? sesCal(CFG.sesUcus, CFG.SES_UCUS_GECIKME - gec) : 0;
  const t2 = gec <= CFG.UCUS_MS + CFG.SES_DUSME_GECIKME + 300
    ? sesCal(CFG.sesDusme, CFG.UCUS_MS + CFG.SES_DUSME_GECIKME - gec) : 0;

  const t0 = performance.now() - gec;
  let dayandi = false, raf = 0;

  function bitir(qonsun) {
    if (dayandi) return;
    dayandi = true;
    cancelAnimationFrame(raf);
    const solurmu = !!fly.__solacaq;     // havada solma əmri gəlibsə, qonandan sonra solsun
    const iptal = !!fly.__iptal;
    if (fly.parentNode) fly.parentNode.removeChild(fly);
    const sonEl = getHedefEl();
    if (qonsun && !iptal && sonEl) qon(sonEl, uid, pos, solurmu, no, o.id);
  }

  function kadr(now) {
    if (dayandi) return;
    if (fly.__iptal) { clearTimeout(t1); clearTimeout(t2); bitir(false); return; }
    const curTo = getHedefEl();
    if (!curTo || !curTo.isConnected) { clearTimeout(t1); clearTimeout(t2); bitir(false); return; }

    const age = now - t0;
    const u = clamp(age / CFG.UCUS_MS, 0, 1);
    const tr = curTo.getBoundingClientRect();
    const ex = tr.left + pos.x * tr.width, ey = tr.top + pos.y * tr.height;

    const p = 1 - (1 - u) * (1 - u);
    const x = lerp(sx, ex, p), y = lerp(sy, ey, p);

    const k = u <= CFG.OLCU_KICILME_BAS ? CFG.OLCU_UCUS
      : lerp(CFG.OLCU_UCUS, CFG.OLCU_QONMUS,
          clamp((u - CFG.OLCU_KICILME_BAS) / (CFG.OLCU_KICILME_SON - CFG.OLCU_KICILME_BAS), 0, 1));
    const w = (tr.width || 80) * k, h = w * EN_HUNDUR;
    const g = clamp(age / CFG.GIRIS_MS, 0, 1);

    fly.style.width = w + "px";
    fly.style.height = h + "px";
    fly.style.opacity = lerp(CFG.GIRIS_OPASITE, 1, g);
    fly.style.transform =
      "translate3d(" + (x - w / 2) + "px," + (y - h / 2) + "px,0) rotate(" + lerp(CFG.ROT_BAS, CFG.ROT_SON, u) +
      "deg) scale(" + lerp(CFG.GIRIS_OLCU, 1, g) + ")";

    if (u >= 1) { bitir(true); return; }
    raf = requestAnimationFrame(kadr);
  }
  raf = requestAnimationFrame(kadr);

  return { dayandir: () => { clearTimeout(t1); clearTimeout(t2); fly.__iptal = true; bitir(false); } };
}

// ---------- Firebase: hamıya göstər ----------
const seenIds = new Set();
const seenDiger = new Set();
let ilkYapisanOxundu = false;

function yerGozle(uid, cb, n) {
  const to = avatarTap(uid);
  if (to) return cb(to);
  if ((n || 0) < 25) setTimeout(() => yerGozle(uid, cb, (n || 0) + 1), 250);
}

function yigimIsle(snap) {
  const uid = snap.key, v = snap.val();
  if (!v || !v.tip) return;

  // Başqa hədiyyə (pomidor, tac və s.) atılıb → öpüşlər düşəndən sonra tədricən solsun
  if (v.tip !== "opus" && CFG.SOLDURMAYANLAR.indexOf(v.tip) < 0) {
    const key = "yigim:" + uid + ":" + v.tip + ":" + (v.id || v.t || "");
    if (seenDiger.has(key)) return;
    seenDiger.add(key);
    const dAge = Math.max(0, Date.now() + offset - (Number(v.t) || Date.now()));
    setTimeout(() => solsunUid(uid), Math.max(0, CFG.DIGER_QONMA_MS - dAge));
    return;
  }

  if (v.tip !== "opus") return;
  if (!v.id) return;
  if (seenIds.has(v.id)) return;
  seenIds.add(v.id);

  const age = Math.max(0, Date.now() + offset - (Number(v.t) || Date.now()));
  const pos = { x: Number(v.x), y: Number(v.y) };
  if (!isFinite(pos.x) || !isFinite(pos.y)) return;

  yerGozle(uid, (to) => {
    if (age < CFG.UCUS_MS + 1000) {
      const from = avatarTap(v.from) || to;
      at({ from, to, uid, x: pos.x, y: pos.y, gec: age, id: v.id });
    } else {
      qon(to, uid, pos, false, null, v.id);
    }
  });
}

if (!window.__opusYigimDinleyici) {
  window.__opusYigimDinleyici = true;
  const yigimRef = ref(rtdb, yigimYol);
  onChildAdded(yigimRef, yigimIsle);
  onChildChanged(yigimRef, yigimIsle);
  onChildRemoved(yigimRef, (snap) => {
    const v = snap.val();
    // Silinən qeyd başqa hədiyyəyə aiddirsə, öpüşlərə toxunma
    if (v && v.tip && v.tip !== "opus") return;
    temizleUid(snap.key, v && v.id ? v.id : null);
  });

  // gül, çiyələk, meymun, qurbağa, begamot kimi hediyyeYapisan yoluna yazan hədiyyələri də dinlə
  onValue(ref(rtdb, yapisanYol), (snap) => {
    const data = snap.val() || {};
    Object.keys(data).forEach((uid) => {
      const uNode = data[uid] || {};
      Object.keys(uNode).forEach((tip) => {
        if (tip === "opus" || CFG.SOLDURMAYANLAR.indexOf(tip) >= 0) return;
        const tNode = uNode[tip];
        if (!tNode || typeof tNode !== "object") return;
        const acarlar = tNode.vaxt ? ["tek_" + tNode.vaxt] : Object.keys(tNode);
        acarlar.forEach((k) => {
          const ac = "yap:" + uid + ":" + tip + ":" + k;
          if (seenDiger.has(ac)) return;
          seenDiger.add(ac);
          if (!ilkYapisanOxundu) return;
          const obj = tNode.vaxt ? tNode : tNode[k];
          const yasMs = (obj && typeof obj.vaxt === "number") ? Math.max(0, Date.now() + offset - obj.vaxt) : 0;
          if (yasMs < 6000) {
            setTimeout(() => solsunUid(uid), Math.max(0, CFG.DIGER_QONMA_MS - yasMs));
          }
        });
      });
    });
    ilkYapisanOxundu = true;
  });
}

// Başqa hədiyyə faylları düşəndə bu event-i və ya SekilHediyyeQondu-nu çağıra bilər
window.addEventListener("hediyyeQondu", (e) => {
  if (e.detail && e.detail.uid != null) solsunUid(e.detail.uid);
});

// Katalogdakı digər şəkil-üstü hədiyyələr göndəriləndə də öpüşlər tədricən solsun
function solduranHediyyedir(h) {
  if (!h || h.id === "opus") return false;
  if (CFG.SOLDURMAYANLAR.indexOf(h.id) >= 0) return false;
  return h.sekilUstu !== false;
}

function digeriniSar(h) {
  if (!h || h.__opusSarilmis || typeof h.gonder !== "function") return h;
  if (!solduranHediyyedir(h)) return h;
  const orig = h.gonder;
  h.gonder = function (hedefOyuncu) {
    if (hedefOyuncu && hedefOyuncu.uid != null) {
      const u = String(hedefOyuncu.uid);
      setTimeout(() => solsunUid(u), 800);
    }
    return orig.apply(this, arguments);
  };
  h.__opusSarilmis = true;
  return h;
}

function hamisiniSar() {
  (window.HediyyelerBaza || []).forEach(digeriniSar);
  if (window.Hediyyeler && typeof window.Hediyyeler === "object") {
    Object.keys(window.Hediyyeler).forEach((k) => digeriniSar(window.Hediyyeler[k]));
  }
}

// ---------- ürək çıxma ----------
async function urekCix(docId, miqdar) {
  const r = doc(fsdb, "users", String(docId));
  await fsTransaction(fsdb, async (tx) => {
    const s = await tx.get(r);
    const h = Number((s.data() || {}).hearts) || 0;
    if (h < miqdar) throw new Error("YETERSIZ");
    tx.update(r, { hearts: h - miqdar });
  });
}
async function urekQaytar(docId, miqdar) {
  try { await updateDoc(doc(fsdb, "users", String(docId)), { hearts: increment(miqdar) }); } catch (e) {}
}

// ---------- göndər (gül kimi dərhal uçur, gözləmə yoxdur) ----------
function gonder(oyuncu, opts) {
  const me = cariOyuncu();
  if (!me || !me.docId || !oyuncu || !oyuncu.uid) return Promise.resolve();
  const alanUid = String(oyuncu.uid);
  const gonderenUid = String(me.docId);
  if (alanUid === gonderenUid) return Promise.resolve();

  const say = (opts && opts.say) || 1;

  for (let i = 0; i < say; i++) {
    setTimeout(() => {
      const to = avatarTap(alanUid);
      if (!to) return;
      const from = avatarTap(gonderenUid) || to;
      const pos = rastgele();
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const yigimRef = ref(rtdb, yigimYol + "/" + alanUid);

      // Öz ekranımızda dərhal uçuşu başlat (gül kimi gecikməsiz)
      seenIds.add(id);
      const ucus = at({ from, to, uid: alanUid, x: pos.x, y: pos.y, gec: 0, id });

      // Hamıya yayım dərhal (ürək çıxılmasını GÖZLƏMDƏN) — paralel
      const yayin = set(yigimRef, {
        tip: "opus",
        id,
        from: gonderenUid,
        x: pos.x,
        y: pos.y,
        t: serverTimestamp(),
        say: 1
      });
      const urek = urekCix(gonderenUid, CFG.qiymet);

      // Ürək çıxılmadısa: uçuşu dayandır, yayımı geri al (ürək çıxılmayıb, qaytarmağa ehtiyac yoxdur)
      urek.catch((e) => {
        if (ucus) ucus.dayandir();
        rtTransaction(yigimRef, (cur) => (cur && cur.id === id ? null : undefined), { applyLocally: false }).catch(() => {});
        if (e && e.message === "YETERSIZ") {
          toast("Kifayət qədər ürəyiniz yoxdur");
        } else {
          toast("Göndərilmədi: " + ((e && (e.code || e.message)) || "xəta"));
        }
      });

      Promise.allSettled([urek, yayin]).then(([u, y]) => {
        if (u.status !== "fulfilled") return;

        if (y.status === "rejected") {
          urekQaytar(gonderenUid, CFG.qiymet);
          if (ucus) ucus.dayandir();
          const e = y.reason;
          toast("Göndərilmədi: " + ((e && (e.code || e.message)) || "xəta"));
          return;
        }

        setTimeout(() => {
          if (!yerTap(alanUid)) return;
          rtTransaction(ref(rtdb, opusYol + "/" + alanUid), (v) => (Number(v) || 0) + 1, { applyLocally: false }).catch(() => {});
        }, CFG.UCUS_MS);
      });
    }, i * 350);
  }

  return Promise.resolve();
}

// Yalnız həqiqətən yer dəyişəndə sil (ortaya çıxıb yerinə qayıdanda qorundu: true gəlir, silinmir)
window.addEventListener("oyuncuYerDeyisdi", (e) => {
  if (e.detail && e.detail.uid && !e.detail.qorundu) {
    temizleUid(e.detail.uid);
  }
});

function temizle(to) {
  to = typeof to === "string" ? document.querySelector(to) : to;
  const yer = to && to.closest ? to.closest(".yer") : null;
  if (yer && yer.dataset.uid) temizleUid(yer.dataset.uid);
}

window.HediyyeOpus = { at, gonder, temizle, rastgele, solsun: solsunUid, CFG };

const kart = { id: "opus", ad: CFG.ad, sekil: CFG.img, qiymet: CFG.qiymet, sira: CFG.sira, gonder };

function qeydiyyat() {
  hamisiniSar();
  if (typeof window.HediyyeElaveEt !== "function") return false;
  const origElave = window.HediyyeElaveEt;
  if (!origElave.__opusSarilmis) {
    const yeni = function (h) {
      digeriniSar(h);
      return origElave.apply(this, arguments);
    };
    yeni.__opusSarilmis = true;
    window.HediyyeElaveEt = yeni;
  }
  window.HediyyeElaveEt(kart);
  return true;
}

if (!qeydiyyat()) {
  (window.HediyyelerBaza = window.HediyyelerBaza || []).push(kart);
  let cehd = 0;
  const iv = setInterval(() => {
    hamisiniSar();
    if (typeof window.HediyyeElaveEt === "function" || ++cehd > 50) clearInterval(iv);
  }, 200);
}
setTimeout(hamisiniSar, 800);
setTimeout(hamisiniSar, 2500);
