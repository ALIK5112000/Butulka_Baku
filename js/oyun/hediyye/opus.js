/* =====================================================================
   opus.js — "Öpüş" hədiyyəsi (sıfırdan, tam versiya)

   Nə edir:
   1. pencere.js siyahısında "Öpüş" kartı (1 ürək)
   2. Kliklənəndə göndərəndən 1 ürək çıxır (Firestore users/{docId}.hearts)
   3. Öpüş masadakı BÜTÜN oyunçularda uçub alanın şəklinə düşür (Firebase)
   4. Uçuş/düşmə səsi, ölçü, sürət, fırlanma, solma — videodan
   5. Şəklin küncündə qırmızı sayğac (neçə öpüş alıb)
   6. Oyunçu yerini dəyişəndə / çıxanda masa.js `yigim/{uid}`-i silir → öpüş də silinir

   Firebase yolu:  masalar/{masa}/yigim/{alanUid} = {tip:'opus', id, from, x, y, t, say}
   ===================================================================== */
import { rtdb, fsdb } from "../../core/firebase.js";
import { MASA_NOMRESI } from "../../core/config.js";
import { cariOyuncu, toast } from "../yardimci.js";
import { ref, set, remove, onChildAdded, onChildChanged, onChildRemoved, onValue,
         runTransaction as rtTransaction, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { doc, runTransaction as fsTransaction, updateDoc, increment }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const CFG = {
  // fayl yolları (oyun.html-ə görə)
  img:      "images/hediyye/opus.png",
  sesUcus:  "sesler/opus_ucus.mp3",
  sesDusme: "sesler/opus_dusme.mp3",
  sesSeviyye: 1,

  ad: "Öpüş",
  qiymet: 1,                // ürək
  sira: 10,                 // siyahıdakı yeri

  // ---- videodan ----
  UCUS_MS: 4870,            // uçuş müddəti
  SES_UCUS_GECIKME: 480,
  SES_DUSME_GECIKME: 300,
  GIRIS_MS: 450,
  GIRIS_OPASITE: 0.4,
  GIRIS_OLCU: 0.85,
  OLCU_UCUS: 0.42,          // uçarkən ölçü (şəkil enliyinə görə)
  OLCU_QONMUS: 0.307,       // qonandan sonra
  OLCU_KICILME_BAS: 0.67,
  OLCU_KICILME_SON: 0.96,
  ROT_BAS: 7,
  ROT_SON: 89,
  SOLMA_GECIKME: 7900,      // yenisi qonandan sonra köhnələr bu qədər sonra solmağa başlayır
  SOLMA_MS: 2000,
  QONMA_KENAR: 0.15,
  Z: 99999
};

const EN_HUNDUR = 613 / 802;
const yigimYol = `masalar/${MASA_NOMRESI}/yigim`;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rastgele = () => {
  const k = CFG.QONMA_KENAR;
  return { x: k + Math.random() * (1 - 2 * k), y: k + Math.random() * (1 - 2 * k) };
};

// ---------- server vaxtı ----------
let offset = 0;
onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => { offset = Number(s.val()) || 0; });

// ---------- oyunçu şəkli (.yer > .foto) ----------
const yerTap = (uid) => (uid == null ? null : document.querySelector('.yer.dolu[data-uid="' + String(uid) + '"]'));
const sekilTap = (yer) => (yer ? yer.querySelector(".foto") || yer : null);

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

// ---------- şəkil üzərində qat (stikerlər + sayğac) ----------
function qat(to, uid) {
  const par = to.parentElement || document.body;
  if (getComputedStyle(par).position === "static") par.style.position = "relative";
  let L = null;
  for (const c of par.children) {
    if (c.classList && c.classList.contains("opus-qat-layer") && c.__to === to) { L = c; break; }
  }
  if (!L) {
    L = document.createElement("div");
    L.className = "opus-qat-layer";
    L.__to = to;
    L.style.cssText = "position:absolute;pointer-events:none;overflow:visible;z-index:50;";
    par.appendChild(L);
  }
  if (uid != null && L.dataset.uid !== String(uid)) {   // oturacaq başqa oyunçuya keçib: köhnəni təmizlə
    L.innerHTML = "";
    L.dataset.uid = String(uid);
  }
  L.style.left = to.offsetLeft + "px";
  L.style.top = to.offsetTop + "px";
  L.style.width = to.offsetWidth + "px";
  L.style.height = to.offsetHeight + "px";
  return L;
}

function solsun(s) {
  if (s.__solma) return;
  s.__solma = setTimeout(() => {
    s.style.opacity = "0";
    setTimeout(() => { if (s.parentNode) s.parentNode.removeChild(s); }, CFG.SOLMA_MS + 60);
  }, CFG.SOLMA_GECIKME);
}

function qon(to, uid, pos) {
  const L = qat(to, uid);
  L.querySelectorAll(".hed-stk").forEach(solsun);       // köhnələr solsun, sonuncu qalsın
  const s = document.createElement("img");
  s.src = CFG.img;
  s.draggable = false;
  s.className = "hed-stk opus-stk";
  s.style.cssText =
    "position:absolute;pointer-events:none;user-select:none;-webkit-user-drag:none;" +
    "left:" + pos.x * 100 + "%;top:" + pos.y * 100 + "%;" +
    "width:" + CFG.OLCU_QONMUS * 100 + "%;height:auto;opacity:1;" +
    "transform:translate(-50%,-50%) rotate(" + CFG.ROT_SON + "deg);" +
    "transition:opacity " + CFG.SOLMA_MS + "ms linear;";
  L.appendChild(s);
}

// ---------- sayğac (qırmızı dairə, şəklin yuxarı-sağ küncü) ----------
const data = {};      // uid -> yigim qeydi
const pending = {};   // uid -> uçmaqda olan öpüş sayı

function badgeYenile() {
  document.querySelectorAll(".yer").forEach((yer) => {
    const to = sekilTap(yer);
    if (!to || to === yer) return;
    const uid = yer.dataset.uid;
    const v = uid ? data[uid] : null;
    const say = v && v.tip === "opus" && !pending[uid] ? Number(v.say) || 0 : 0;
    let L = null;
    for (const c of yer.children) if (c.classList && c.classList.contains("opus-qat-layer") && c.__to === to) L = c;
    if (!say) { if (L) { const b = L.querySelector(".opus-badge"); if (b) b.remove(); } return; }
    L = qat(to, uid);
    let b = L.querySelector(".opus-badge");
    const W = to.offsetWidth;
    const bw = W * 0.26, bh = bw * EN_HUNDUR;
    if (!b) {
      b = document.createElement("div");
      b.className = "opus-badge";
      b.innerHTML = '<img draggable="false" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;user-select:none;"><span style="position:absolute;left:0;top:0;width:100%;text-align:center;"></span>';
      b.firstChild.src = CFG.img;
      L.appendChild(b);
    }
    b.style.cssText =
      "position:absolute;pointer-events:none;z-index:60;" +
      "left:" + W * 0.975 + "px;top:" + W * 0.147 + "px;" +
      "width:" + bw + "px;height:" + bh + "px;transform:translate(-50%,-50%);";
    const t = b.lastChild;
    const metn = say > 99 ? "99+" : String(say);
    t.textContent = metn;
    t.style.cssText =
      "position:absolute;left:0;top:0;width:100%;text-align:center;color:#fff;" +
      "font:800 " + (metn.length > 2 ? W * 0.085 : metn.length > 1 ? W * 0.105 : W * 0.125) + "px/" + bh + "px Roboto,Arial,sans-serif;" +
      "text-shadow:0 0 " + W * 0.012 + "px rgba(0,0,0,.7),0 " + W * 0.006 + "px " + W * 0.012 + "px rgba(0,0,0,.6);";
  });
}

// oturacaq başqa oyunçuya keçibsə / boşalıbsa qatı sil
function sapla() {
  document.querySelectorAll(".opus-qat-layer").forEach((L) => {
    const yer = L.parentElement;
    if (!yer || !yer.dataset.uid || yer.dataset.uid !== L.dataset.uid) L.remove();
  });
  badgeYenile();
}
setInterval(sapla, 500);

function temizleUid(uid) {
  document.querySelectorAll('.opus-qat-layer[data-uid="' + String(uid) + '"]').forEach((L) => {
    L.querySelectorAll(".hed-stk").forEach((s) => { if (s.__solma) clearTimeout(s.__solma); });
    L.remove();
  });
}

// ---------- uçuş ----------
function at(o) {
  o = o || {};
  const to = typeof o.to === "string" ? document.querySelector(o.to) : o.to;
  const from = typeof o.from === "string" ? document.querySelector(o.from) : o.from;
  if (!to) return null;
  const uid = o.uid != null ? o.uid : (to.parentElement && to.parentElement.dataset.uid);
  const pos = o.x != null && o.y != null ? { x: o.x, y: o.y } : rastgele();
  const gec = Math.max(0, o.gec || 0);

  const fr = (from || to).getBoundingClientRect();
  const sx = fr.left + fr.width / 2, sy = fr.top + fr.height / 2;

  const fly = document.createElement("img");
  fly.src = CFG.img;
  fly.draggable = false;
  fly.style.cssText =
    "position:fixed;left:0;top:0;pointer-events:none;user-select:none;will-change:transform,opacity;z-index:" + CFG.Z + ";";
  document.body.appendChild(fly);

  pending[uid] = (pending[uid] || 0) + 1;
  badgeYenile();

  const t1 = gec <= CFG.SES_UCUS_GECIKME + 300 ? sesCal(CFG.sesUcus, CFG.SES_UCUS_GECIKME - gec) : 0;
  const t2 = gec <= CFG.UCUS_MS + CFG.SES_DUSME_GECIKME + 300
    ? sesCal(CFG.sesDusme, CFG.UCUS_MS + CFG.SES_DUSME_GECIKME - gec) : 0;

  const t0 = performance.now() - gec;
  let dayandi = false, raf = 0;

  function bitir(qonsun) {
    if (dayandi) return;
    dayandi = true;
    cancelAnimationFrame(raf);
    if (fly.parentNode) fly.parentNode.removeChild(fly);
    pending[uid] = Math.max(0, (pending[uid] || 1) - 1);
    if (qonsun) qon(to, uid, pos);
    badgeYenile();
  }

  function kadr(now) {
    if (dayandi) return;
    if (!to.isConnected) { clearTimeout(t1); clearTimeout(t2); bitir(false); return; }
    const age = now - t0;
    const u = clamp(age / CFG.UCUS_MS, 0, 1);
    const tr = to.getBoundingClientRect();
    const ex = tr.left + pos.x * tr.width, ey = tr.top + pos.y * tr.height;

    const p = 1 - (1 - u) * (1 - u);                       // ease-out
    const x = lerp(sx, ex, p), y = lerp(sy, ey, p);

    const k = u <= CFG.OLCU_KICILME_BAS ? CFG.OLCU_UCUS
      : lerp(CFG.OLCU_UCUS, CFG.OLCU_QONMUS,
          clamp((u - CFG.OLCU_KICILME_BAS) / (CFG.OLCU_KICILME_SON - CFG.OLCU_KICILME_BAS), 0, 1));
    const w = tr.width * k, h = w * EN_HUNDUR;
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

  return { dayandir: () => { clearTimeout(t1); clearTimeout(t2); bitir(false); } };
}

// ---------- Firebase: hamıya göstər ----------
const seen = {};   // uid -> son gördüyümüz öpüşün id-si

function yerGozle(uid, cb, n) {
  const to = sekilTap(yerTap(uid));
  if (to) return cb(to);
  if ((n || 0) < 20) setTimeout(() => yerGozle(uid, cb, (n || 0) + 1), 300);   // masa hələ çəkilməyib
}

function yigimIsle(snap) {
  const uid = snap.key, v = snap.val();
  if (!v || v.tip !== "opus") { delete data[uid]; badgeYenile(); return; }
  data[uid] = v;
  badgeYenile();
  if (seen[uid] === v.id) return;                          // yalnız sayğac dəyişib
  seen[uid] = v.id;

  const age = Math.max(0, Date.now() + offset - (Number(v.t) || Date.now()));
  const pos = { x: Number(v.x), y: Number(v.y) };
  if (!isFinite(pos.x) || !isFinite(pos.y)) return;

  yerGozle(uid, (to) => {
    if (age < CFG.UCUS_MS + 1000) {
      const from = sekilTap(yerTap(v.from)) || to;
      at({ from, to, uid, x: pos.x, y: pos.y, gec: age });
    } else {
      qon(to, uid, pos);                                   // sonradan girən: artıq qonmuş öpüşü göstər
      badgeYenile();
    }
  });
}

const yigimRef = ref(rtdb, yigimYol);
onChildAdded(yigimRef, yigimIsle);
onChildChanged(yigimRef, yigimIsle);
onValue(yigimRef, (snap) => {                       // sayğac üçün tam siyahı (sığorta)
  const hamisi = snap.val() || {};
  Object.keys(data).forEach((k) => { if (!hamisi[k]) delete data[k]; });
  Object.keys(hamisi).forEach((k) => { if (hamisi[k] && hamisi[k].tip === "opus") data[k] = hamisi[k]; });
  badgeYenile();
});
onChildRemoved(yigimRef, (snap) => {
  const uid = snap.key;
  delete data[uid];
  delete seen[uid];
  temizleUid(uid);
  badgeYenile();
});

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

// ---------- göndər (pencere.js kartı bunu çağırır) ----------
let songonder = 0;
async function gonder(oyuncu) {
  const me = cariOyuncu();
  if (!me || !me.docId || !oyuncu || !oyuncu.uid) return;
  if (String(oyuncu.uid) === String(me.docId)) return;                // özünə yox
  if (!sekilTap(yerTap(oyuncu.uid))) return;                          // oyunçu masada deyil
  const indi = Date.now();
  if (indi - songonder < 500) return;                                 // iki dəfə toxunma
  songonder = indi;

  try {
    await urekCix(me.docId, CFG.qiymet);
  } catch (e) {
    toast(e && e.message === "YETERSIZ" ? "Kifayət qədər ürəyiniz yoxdur"
      : "Ürək çıxılmadı: " + ((e && (e.code || e.message)) || "xəta"));
    return;
  }

  const pos = rastgele();
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  try {
    await rtTransaction(ref(rtdb, yigimYol + "/" + oyuncu.uid), (cur) => ({
      tip: "opus", id, from: String(me.docId), x: pos.x, y: pos.y,
      t: serverTimestamp(),
      say: (cur && cur.tip === "opus" ? Number(cur.say) || 0 : 0) + 1
    }));
  } catch (e) {
    await urekQaytar(me.docId, CFG.qiymet);
    toast("Göndərilmədi: " + ((e && (e.code || e.message)) || "xəta"));
  }
}

// oyunçu yerini dəyişəndə / çıxanda (masa.js yigim-i silir, bu da əlavə sığorta)
window.addEventListener("oyuncuYerDeyisdi", (e) => { if (e.detail && e.detail.uid) temizleUid(e.detail.uid); });

function temizle(to) {
  to = typeof to === "string" ? document.querySelector(to) : to;
  const yer = to && to.closest ? to.closest(".yer") : null;
  if (yer && yer.dataset.uid) temizleUid(yer.dataset.uid);
}

window.HediyyeOpus = { at, gonder, temizle, rastgele, CFG };

// ---------- hədiyyə pəncərəsinə qeydiyyat ----------
const kart = { id: "opus", ad: CFG.ad, sekil: CFG.img, qiymet: CFG.qiymet, sira: CFG.sira, gonder };
if (typeof window.HediyyeElaveEt === "function") window.HediyyeElaveEt(kart);
