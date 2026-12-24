/* js/oyun/hediyye/muherrik.js — Vahid Hədiyyə Mühərriki
 *
 * Üç müstəqil zona:
 *   1. BasUstu   — baş üstü (tac, papaq, bantik və s.)       → canvas
 *   2. SekilUstu — şəkil üstü (uçan / düz / opus / iyne / alov) → DOM + canvas
 *   3. KenarAlt  — kənar alt (içkilər, dolma/azalma/tüstü effekti) → DOM + canvas
 */
import { rtdb, fsdb } from '../../core/firebase.js';
import { MASA_NOMRESI } from '../../core/config.js';
import { cariOyuncu, toast } from '../yardimci.js';
import { HEDIYYE_KATALOQ } from './kataloq.js';
import { chatHediyyeYaz } from './chat-bildiris.js';
import {
  ref, set, remove, onValue, onDisconnect, runTransaction as rtTransaction, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';
import {
  doc, getDoc, runTransaction as fsTransaction, increment, collection, query, where, getDocs
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

/* ==================== SABİTLƏR ==================== */
const MASA_KODU   = String(MASA_NOMRESI);
const YAPISAN_YOL = `masalar/${MASA_KODU}/hediyyeYapisan`;
const OPUS_YOL    = `masalar/${MASA_KODU}/opus`;
const OTUR_YOL    = `masalar/${MASA_KODU}/oturacaqlar`;

const SOLDURMAYANLAR = new Set(['klip', 'mahni', 'musiqi', 'ses', 'mesaj', 'gizli']);

const TAZE_MS = 8000;
const BAS_KENAR_OTURMUS_SN = 5.2;
const SEKIL_OTURMUS_SN = 5.5;
const OPUS_SAYGAC_MS = 4870;

/* ==================== KÖMƏKÇİLƏR ==================== */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp  = (a, b, t) => a + (b - a) * t;
const rnd   = (a, b) => a + Math.random() * (b - a);

const sil = (el) => { if (el && el.parentNode) el.parentNode.removeChild(el); };
const uidSec = (uid) => String(uid).replace(/"/g, '');

let serverOfset = 0;
let atilmaSayi = 0;
let paketSaygaci = 0;
const serverVaxt = () => Date.now() + serverOfset;
onValue(ref(rtdb, '.info/serverTimeOffset'), (s) => { serverOfset = Number(s.val()) || 0; });

function yeniPaketId(onEk = '') {
  paketSaygaci = (paketSaygaci + 1) % 1000000;
  const vaxt = Date.now().toString(36);
  const say = paketSaygaci.toString(36).padStart(4, '0');
  const tesadufi = Math.random().toString(36).slice(2, 7);
  return `${onEk}${vaxt}_${say}_${tesadufi}`;
}

/* -------------------- Çoxrəngli şəkil seçimi -------------------- */
const sonSekilIdx = {};
function sekilSec(cfg, idx) {
  const list = cfg.sekiller && cfg.sekiller.length ? cfg.sekiller : [cfg.ucanSekil || cfg.sekil];
  if (idx != null && list[idx]) return { src: list[idx], idx };
  if (list.length === 1) return { src: list[0], idx: 0 };
  let i;
  do { i = Math.floor(Math.random() * list.length); } while (i === sonSekilIdx[cfg.id]);
  sonSekilIdx[cfg.id] = i;
  return { src: list[i], idx: i };
}

/* -------------------- Açıq pəncərə yoxlaması -------------------- */
let _pcSon = 0;
let _pcNetice = false;

function herHansiPencereAciqdirmi() {
  const n = performance.now();
  if (n - _pcSon < 250) return _pcNetice;
  _pcSon = n;
  _pcNetice = _pencereHesabla();
  return _pcNetice;
}

function _pencereHesabla() {
  if (window.__pencereAciqdir || window.__modalAciqdir) return true;

  const namizedler = document.querySelectorAll(
    '[class*="modal"], [class*="pencere"], [class*="dialog"], [class*="popup"], [class*="drawer"], [class*="sheet"], [class*="overlay"]'
  );

  for (let i = 0; i < namizedler.length; i++) {
    const el = namizedler[i];
    if (!el || !el.isConnected) continue;
    if (el.dataset && (el.dataset.yapisanUid || el.dataset.hediyyeId)) continue;
    if (el.id === 'masa' || el.id === 'taxta') continue;
    if (el.classList.contains('yer') || el.classList.contains('orta') || el.classList.contains('foto')) continue;

    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) <= 0.15) continue;
    if (cs.pointerEvents === 'none') continue;

    const pos = cs.position;
    if (pos !== 'fixed' && pos !== 'absolute' && pos !== 'sticky') continue;

    const r = el.getBoundingClientRect();
    const z = parseInt(cs.zIndex, 10) || 0;
    const ekranOrtusu = r.width >= innerWidth * 0.65 && r.height >= innerHeight * 0.50;
    if (z >= 100 && ekranOrtusu) return true;
  }
  return false;
}

/* -------------------- Səs -------------------- */
// WebAudio: hər səs faylı bir dəfə yüklənib yaddaşda saxlanılır. Ard-arda atanda
// səslər bir-birini dayandırmır və üst-üstə rahat çalınır.
const AudioSinif = window.AudioContext || window.webkitAudioContext;
const SES_ARALIQ_SN = 0.06;   // eyni səs eyni anda düşərsə, atılmır, bir az sonra çalınır
const sesBuferleri = {};
const novbetiSesVaxti = {};
let sesKontekst = null, sesCixisi = null;

function sesQur() {
  if (!AudioSinif) return null;
  if (!sesKontekst) {
    sesKontekst = new AudioSinif();
    sesCixisi = sesKontekst.createDynamicsCompressor(); // çox səs yığılanda xırıltı olmasın
    sesCixisi.connect(sesKontekst.destination);
  }
  if (sesKontekst.state !== 'running') sesKontekst.resume().catch(() => {});
  return sesKontekst;
}
// Brauzer səsi yalnız istifadəçi ekrana toxunandan sonra açır
['pointerdown', 'touchend', 'keydown'].forEach((h) => addEventListener(h, sesQur, { capture: true, passive: true }));

function sesBuferi(ctx, src) {
  if (!sesBuferleri[src]) {
    sesBuferleri[src] = fetch(src)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((d) => new Promise((ok, xeta) => ctx.decodeAudioData(d, ok, xeta)))
      .catch(() => { delete sesBuferleri[src]; return null; });
  }
  return sesBuferleri[src];
}

function sesCal(src, gecikmeMs = 0) {
  if (!src) return;
  const ctx0 = sesQur();
  if (ctx0) sesBuferi(ctx0, src); // uçuş zamanı əvvəlcədən yüklənsin
  setTimeout(async () => {
    try {
      const ctx = sesQur();
      if (!ctx) { const p = new Audio(src).play(); if (p) p.catch(() => {}); return; }
      const istenen = performance.now();
      const bufer = await sesBuferi(ctx, src);
      // Səs bağlıdırsa və ya fayl çox gec yükləndisə, sonradan yığılıb partlamasın
      if (!bufer || ctx.state !== 'running' || performance.now() - istenen > 1500) return;
      const basla = Math.max(ctx.currentTime, novbetiSesVaxti[src] || 0);
      if (basla - ctx.currentTime > 1) return;
      novbetiSesVaxti[src] = basla + SES_ARALIQ_SN;
      const menbe = ctx.createBufferSource();
      menbe.buffer = bufer;
      menbe.connect(sesCixisi);
      menbe.start(basla);
    } catch (e) { /* səs oynanmadısa animasiya davam edir */ }
  }, Math.max(0, gecikmeMs));
}

/* -------------------- Şəkil ölçüsü -------------------- */
const olcuKesh = {};
const ILKIN_OLCU = { nw: 100, nh: 100, gx: 0.5, gy: 0.5, dolu: 0.62, bw: 1, bh: 1, minY: 0, maxY: 1 };

function sekilOlcu(src, cb) {
  if (!src) return cb({ ...ILKIN_OLCU });
  let m = olcuKesh[src];
  if (m && m.hazir) return cb(m);
  if (m) { m.gozle.push(cb); return; }
  m = olcuKesh[src] = { hazir: false, gozle: [cb] };

  const bitir = (netice) => {
    Object.assign(m, netice, { hazir: true });
    const q = m.gozle;
    m.gozle = [];
    q.forEach((fn) => { try { fn(m); } catch (e) {} });
  };

  const im = new Image();
  im.onload = () => {
    const netice = { ...ILKIN_OLCU, nw: im.naturalWidth || 100, nh: im.naturalHeight || 100 };
    try {
      const sc = Math.min(1, 140 / Math.max(netice.nw, netice.nh));
      const cw = Math.max(1, Math.round(netice.nw * sc));
      const ch = Math.max(1, Math.round(netice.nh * sc));
      const cv = document.createElement('canvas');
      cv.width = cw;
      cv.height = ch;
      const cx = cv.getContext('2d');
      cx.drawImage(im, 0, 0, cw, ch);
      const px = cx.getImageData(0, 0, cw, ch).data;

      let n = 0, sx = 0, sy = 0;
      let x0 = cw, x1 = 0, y0 = ch, y1 = 0;
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          if (px[(y * cw + x) * 4 + 3] < 90) continue;
          n++; sx += x + 0.5; sy += y + 0.5;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
      if (n > 20) {
        netice.gx = sx / n / cw;
        netice.gy = sy / n / ch;
        netice.dolu = n / (cw * ch);
        netice.bw = Math.max(0.20, (x1 - x0 + 1) / cw);
        netice.bh = Math.max(0.20, (y1 - y0 + 1) / ch);
        netice.minY = y0 / ch;
        netice.maxY = (y1 + 1) / ch;
      }
    } catch (e) {}
    bitir(netice);
  };
  im.onerror = () => bitir({ ...ILKIN_OLCU });
  im.src = src;
}

/* -------------------- Avatar tapma -------------------- */
const fotoOf = (el) => {
  if (!el) return null;
  if (el.classList && el.classList.contains('foto')) return el;
  return el.querySelector('.foto') || el;
};

// Əsl hesablama. Nəticə aşağıdakı gorunur() funksiyasında qısa müddətə keşlənir,
// çünki çoxlu hədiyyə eyni anda uçanda hər kadrda getComputedStyle çağırmaq brauzeri yorur.
function _gorunurHesabla(el) {
  if (!el || el.isConnected === false) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return false;
  let p = el, n = 0;
  while (p && n++ < 8) {
    const cs = getComputedStyle(p);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
    p = p.parentElement;
  }
  return true;
}

const _gorKesh = new WeakMap();
function gorunur(el) {
  if (!el) return false;
  const n = performance.now();
  const c = _gorKesh.get(el);
  if (c && n - c.t < 100) return c.v;
  const v = _gorunurHesabla(el);
  _gorKesh.set(el, { t: n, v });
  return v;
}

function sekilUrl(el) {
  if (!el) return '';
  if (el.tagName === 'IMG') return el.currentSrc || el.src || '';
  const b = (el.style && el.style.backgroundImage) || getComputedStyle(el).backgroundImage || '';
  const m = /url\((['"]?)(.*?)\1\)/.exec(b);
  return m ? m[2] : '';
}

function eyniSekil(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length < 8 || b.length < 8) return false;
  return a.slice(-b.length) === b || b.slice(-a.length) === a;
}

function avatarVarmi(uid) {
  const s = uidSec(uid);
  return !!(document.querySelector(`.yer.dolu[data-uid="${s}"]`) || document.querySelector(`.orta[data-uid="${s}"]`));
}

const _atKesh = new Map();
let _atVaxt = 0;

function avatarTap(uid) {
  if (uid == null) return null;
  const n = performance.now();
  if (n - _atVaxt > 50) { _atKesh.clear(); _atVaxt = n; }
  const key = String(uid);
  if (_atKesh.has(key)) {
    const c = _atKesh.get(key);
    if (!c || c.isConnected) return c;
  }
  const r = _avatarTapHesabla(uid);
  _atKesh.set(key, r);
  return r;
}

function _avatarTapHesabla(uid) {
  const s = uidSec(uid);

  const ortaList = document.querySelectorAll(`.orta[data-uid="${s}"]`);
  for (let i = ortaList.length - 1; i >= 0; i--) {
    const f = fotoOf(ortaList[i]);
    if (gorunur(f)) return f;
  }

  const yerEl = document.querySelector(`.yer.dolu[data-uid="${s}"]`);
  if (yerEl) {
    const yerSekil = sekilUrl(fotoOf(yerEl));
    if (yerSekil) {
      const butunOrta = document.querySelectorAll('#masa .orta');
      for (let j = butunOrta.length - 1; j >= 0; j--) {
        const mf = fotoOf(butunOrta[j]);
        if (gorunur(mf) && eyniSekil(sekilUrl(mf), yerSekil)) return mf;
      }
    }
  }

  const yerList = document.querySelectorAll(`.yer[data-uid="${s}"]`);
  for (let k = yerList.length - 1; k >= 0; k--) {
    const yf = fotoOf(yerList[k]);
    if (gorunur(yf)) return yf;
  }

  return yerEl ? fotoOf(yerEl) : null;
}

const merkez = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
};

/* ==================== ÜRƏK (FIRESTORE) ƏMƏLİYYATLARI ==================== */
function menimUid() {
  try {
    const me = typeof cariOyuncu === 'function' ? cariOyuncu() : null;
    if (me && me.docId) return String(me.docId);
    const c = JSON.parse(localStorage.getItem('currentUser'));
    return c && c.docId ? String(c.docId) : null;
  } catch (e) { return null; }
}

/* ---- Musiqi xalı: klipi qoşan oyunçuya atılan hər hədiyyə üçün 1 xal ----
 * Yalnız alan oyunçunun klipi masada göründüyü müddətdə verilir və özünə atılana verilmir.
 */
function musiqiHediyyeXali(alanUid, gonderenUid) {
  try {
    if (!alanUid || String(alanUid) === String(gonderenUid)) return;
    const qosan = window.ButulkaKlip && typeof window.ButulkaKlip.qosanUid === 'function'
      ? window.ButulkaKlip.qosanUid()
      : '';
    if (qosan && String(qosan) === String(alanUid)) {
      window.Xallar && window.Xallar.musiqiHediyye && window.Xallar.musiqiHediyye(String(alanUid), 1);
    }
  } catch (e) {}
}

const userDocKesh = new Map();

async function userDocTap(uid) {
  const s = String(uid);
  if (userDocKesh.has(s)) return userDocKesh.get(s);

  const birbasa = doc(fsdb, 'users', s);
  const snap = await getDoc(birbasa);
  if (snap.exists()) {
    userDocKesh.set(s, birbasa);
    return birbasa;
  }

  const axtar = async (deyer) => {
    const q = await getDocs(query(collection(fsdb, 'users'), where('uid', '==', deyer)));
    return q.empty ? null : q.docs[0].ref;
  };
  const tapilan = (await axtar(s)) || (!isNaN(Number(s)) ? await axtar(Number(s)) : null);

  const netice = tapilan || birbasa;
  userDocKesh.set(s, netice);
  return netice;
}

/* ---- Toplu ürək əməliyyatı ----
 * Hər hədiyyə üçün ayrıca Firestore transaction açmaq əvəzinə, qısa müddətdə (UREK_TOPLU_MS)
 * gələn bütün atışlar bir transaction-da birləşdirilir. Beləcə ard-arda atanda balans
 * gecikmədən azalır, Firestore-a da çox az sorğu gedir.
 */
let urekBekleyen = [];
let urekTimer = 0;
let urekIsleyir = false;
const UREK_TOPLU_MS = 250;
const ZEIF_CIHAZ = (navigator.deviceMemory || 8) <= 3;

function urekEmeliyyat(gonderenUid, alanUid, cixan, gelen) {
  if (!cixan && !gelen) return Promise.resolve(true);
  if (!gonderenUid) { toast('İstifadəçi tapılmadı'); return Promise.resolve(false); }
  return new Promise((resolve) => {
    urekBekleyen.push({
      gonderenUid: String(gonderenUid),
      alanUid: String(alanUid),
      cixan: cixan || 0,
      gelen: gelen || 0,
      resolve,
      ok: false
    });
    if (!urekTimer && !urekIsleyir) urekTimer = setTimeout(urekBosalt, UREK_TOPLU_MS);
  });
}

async function urekBosalt() {
  urekTimer = 0;
  if (urekIsleyir) return;
  urekIsleyir = true;
  try {
    while (urekBekleyen.length) {
      const paket = urekBekleyen;
      urekBekleyen = [];
      const gruplar = new Map();
      paket.forEach((e) => {
        if (!gruplar.has(e.gonderenUid)) gruplar.set(e.gonderenUid, []);
        gruplar.get(e.gonderenUid).push(e);
      });
      for (const [gUid, list] of gruplar) {
        await urekQrupGonder(gUid, list);
      }
    }
  } finally {
    urekIsleyir = false;
  }
}

async function urekQrupGonder(gUid, list) {
  try {
    const sRef = await userDocTap(gUid);
    const aRefler = new Map();
    for (const e of list) {
      if (e.gelen > 0 && !aRefler.has(e.alanUid)) {
        aRefler.set(e.alanUid, await userDocTap(e.alanUid));
      }
    }

    await fsTransaction(fsdb, async (tx) => {
      const sSnap = await tx.get(sRef);
      if (!sSnap.exists()) throw new Error('GONDEREN_YOX');
      let qalanUrek = Number((sSnap.data() || {}).hearts) || 0;
      let sCixan = 0;
      const alinan = new Map();

      list.forEach((e) => {
        e.ok = false;
        if (qalanUrek < e.cixan) return;
        qalanUrek -= e.cixan;
        sCixan += e.cixan;
        e.ok = true;
        if (e.gelen > 0) {
          const aRef = aRefler.get(e.alanUid);
          const c = alinan.get(aRef.path) || { ref: aRef, say: 0 };
          c.say += e.gelen;
          alinan.set(aRef.path, c);
        }
      });

      let sFerq = -sCixan;
      alinan.forEach((c) => {
        if (c.ref.path === sRef.path) sFerq += c.say;
        else tx.update(c.ref, { hearts: increment(c.say) });
      });
      if (sFerq !== 0) tx.update(sRef, { hearts: increment(sFerq) });
    });

    if (list.some((e) => !e.ok)) toast('Kifayət qədər ürəyiniz yoxdur');
    list.forEach((e) => e.resolve(!!e.ok));
  } catch (err) {
    toast('Göndərilmədi: ' + ((err && (err.code || err.message)) || 'xəta'));
    list.forEach((e) => e.resolve(false));
  }
}

/* ==================== ZONA 1: BAŞ ÜSTÜ (Tac, Papaq, Bantik və s.) ==================== */
const BasUstu = (() => {
  const REF_W = 1080;
  const AV_REF = 180;
  const UCUS_SN = 4.95;
  const MIN_AV = 16;
  const YOX_MUHLET_SN = 2.5;

  const KF = [
    [0.00, 0.0000, 104, -1.8], [0.25, 0.0921, 128, -5.8], [0.50, 0.1922, 129, -10.0],
    [0.75, 0.2795, 129, -13.8], [1.00, 0.3684, 129, -18.1], [1.25, 0.4460, 129, -21.3],
    [1.50, 0.5137, 130, -23.6], [1.75, 0.5817, 129, -26.7], [2.00, 0.6447, 130, -28.7],
    [2.25, 0.7054, 129, -31.8], [2.50, 0.7569, 129, -35.4], [2.75, 0.8037, 129, -38.2],
    [3.00, 0.8376, 129, -39.5], [3.25, 0.8758, 128, -40.8], [3.50, 0.9085, 126, -41.5],
    [3.75, 0.9366, 117, -42.1], [4.00, 0.9582, 111, -44.0], [4.25, 0.9757, 105, -45.0],
    [4.50, 0.9876, 102, -47.2], [4.75, 0.9952, 99, -45.6], [4.95, 1.0000, 98, -45]
  ];
  const RENGLER = ['#ffff4d', '#a8ffd0', '#ffc2d9', '#d6ff4d', '#7dffe0'];

  const imgKesh = {};
  const aktiv = [];
  let canvas = null, ctx = null, dpr = 1, raf = 0, son = 0;

  function qurCanvas() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:78';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    const olcu = () => {
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, innerWidth * dpr);
      canvas.height = Math.max(1, innerHeight * dpr);
    };
    olcu();
    addEventListener('resize', olcu);
  }

  function sekilAl(src) {
    if (!src) return null;
    let im = imgKesh[src];
    if (!im) {
      im = new Image();
      im.onload = () => { im._ok = true; };
      im.onerror = () => { im._ok = false; };
      im.src = src;
      imgKesh[src] = im;
    }
    if (im.complete && im.naturalWidth > 0) im._ok = true;
    return im;
  }

  function numune(t) {
    if (t <= KF[0][0]) return KF[0];
    for (let i = 1; i < KF.length; i++) {
      if (t <= KF[i][0]) {
        const a = KF[i - 1], b = KF[i], u = (t - a[0]) / (b[0] - a[0]);
        return [t, lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)];
      }
    }
    return KF[KF.length - 1];
  }

  function ulduzCiz(x, y, r, rot, reng, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = reng;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const rr = i % 2 === 0 ? r : r * 0.38;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function ulduzDogur(h, x, y, k, min, max, omur, yay) {
    h.ulduzlar.push({
      x: x + rnd(-yay, yay), y: y + rnd(-yay, yay), t: 0, omur: omur * rnd(0.8, 1.15),
      r: rnd(min, max) * k * 0.5, rot: rnd(0, 6.28), sp: rnd(-2, 2),
      c: RENGLER[(Math.random() * RENGLER.length) | 0]
    });
  }

  function hedefiYenile(h, dt) {
    const kimeEl = avatarTap(h.uid);

    if (kimeEl && gorunur(kimeEl)) {
      if (h.kimeEl !== kimeEl) { h.kimeEl = kimeEl; h.snap = true; }
      const br = kimeEl.getBoundingClientRect();
      if (br.width >= MIN_AV && br.height >= MIN_AV) {
        h.av = br.width;
        h.ex = br.left + (h.cfg.ofsetX ?? -0.021) * h.av;
        h.ey = br.top  + (h.cfg.ofsetY ?? -0.018) * h.av;
      }
      h.yok = 0;
    } else if (avatarVarmi(h.uid)) {
      h.yok = 0;
    } else {
      h.yok += dt;
      if (h.yok > YOX_MUHLET_SN) { h.olu = true; return false; }
    }
    return true;
  }

  function ciz(h, dt) {
    const k = Math.max(0.35, innerWidth / REF_W);
    const t = h.t;

    if (!hedefiYenile(h, dt)) return;

    if (!h.s1 && t >= 0.20) { h.s1 = true; sesCal(h.cfg.sesAt); }
    if (!h.s2 && t >= 5.10) { h.s2 = true; sesCal(h.cfg.sesDus); }

    if (herHansiPencereAciqdirmi()) return;

    const bitisOlcu = h.cfg.bitisOlcu ?? 0.469;
    const bitisBucaq = h.cfg.bitisBucaq ?? -45;
    let x, y, w, rot, alpha = 1;

    if (t < UCUS_SN) {
      const q = numune(t);
      x = lerp(h.sx, h.ex, q[1]);
      y = lerp(h.sy, h.ey, q[1]);
      w = q[2] * k * lerp(1, (bitisOlcu * h.av) / Math.max(1, KF[KF.length - 1][2] * k), q[1]);
      rot = lerp(q[3], bitisBucaq, q[1] * q[1]);
      h.emitAcc += dt * 30;
      while (h.emitAcc >= 1) { h.emitAcc--; if (!h.seriya) ulduzDogur(h, x, y, k, 14, 34, 1.2, 2 * k); }
    } else {
      if (h.px == null || h.snap) {
        h.px = h.ex; h.py = h.ey; h.tx = h.ex; h.ty = h.ey; h.gl = 0; h.snap = false;
      }
      if (Math.hypot(h.ex - h.tx, h.ey - h.ty) > h.av) h.gl = 0.3;
      h.tx = h.ex; h.ty = h.ey;
      if (h.gl > 0) {
        h.gl -= dt;
        const f = 1 - Math.exp(-dt * 16);
        h.px += (h.ex - h.px) * f;
        h.py += (h.ey - h.py) * f;
      } else {
        h.px = h.ex; h.py = h.ey;
      }
      x = h.px; y = h.py;
      w = bitisOlcu * h.av;
      rot = bitisBucaq;

      if (!h.seriya && t - UCUS_SN < 0.75) {
        h.burstAcc += dt * 70;
        while (h.burstAcc >= 1) { h.burstAcc--; ulduzDogur(h, x, y, k, 30, 60, 0.55, 40 * k); }
      }
      if (h.fadeBaslat != null && t > h.fadeBaslat) {
        alpha = Math.max(0, 1 - (t - h.fadeBaslat) / (h.seriya ? 0.12 : 0.4));
      }
      if (alpha <= 0 && !h.ulduzlar.length) { h.olu = true; return; }
    }

    for (let i = h.ulduzlar.length - 1; i >= 0; i--) {
      const s = h.ulduzlar[i];
      s.t += dt;
      if (s.t >= s.omur) { h.ulduzlar.splice(i, 1); continue; }
      const fs = 1 - s.t / s.omur;
      ulduzCiz(s.x, s.y, s.r * Math.pow(fs, 0.8), s.rot + s.t * s.sp, s.c, Math.min(1, fs * 1.6));
    }

    const im = sekilAl(h.src);
    if (im && im._ok && im.naturalWidth > 0 && alpha > 0) {
      const hh = w * im.naturalHeight / im.naturalWidth;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(rot * Math.PI / 180);
      ctx.drawImage(im, -w / 2, -hh / 2, w, hh);
      ctx.restore();
    }
  }

  function dongu(now) {
    if (!canvas || !ctx) { raf = 0; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - son) / 1000));
    son = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    aktiv.forEach((o) => { o.t += dt; });

    // Köhnə tac yalnız yenisi onun üstünə qonanda solmağa başlayır
    const ustdeki = new Set(); // başında artıq daha yeni tac olan oyunçular
    for (let i = aktiv.length - 1; i >= 0; i--) {
      const o = aktiv[i];
      if (o.t < UCUS_SN || o.olu) continue;
      if (!ustdeki.has(o.uid)) ustdeki.add(o.uid);
      else if (o.fadeBaslat == null) o.fadeBaslat = o.t;
    }

    // Köhnədən yeniyə çəkilir: yeni atılan həmişə üstdə qalır
    for (let i = 0; i < aktiv.length; i++) ciz(aktiv[i], dt);
    for (let i = aktiv.length - 1; i >= 0; i--) {
      if (aktiv[i].olu) aktiv.splice(i, 1);
    }
    raf = aktiv.length ? requestAnimationFrame(dongu) : 0;
    if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  }

  function oynat(cfg, kimdenUid, kimeUid, opts = {}) {
    qurCanvas();
    const sec = sekilSec(cfg, opts.sekil);
    sekilAl(sec.src);
    const k = Math.max(0.35, innerWidth / REF_W);
    const aEl = avatarTap(kimdenUid);
    const bEl = avatarTap(kimeUid);
    const a = (aEl && gorunur(aEl))
      ? aEl.getBoundingClientRect()
      : { left: innerWidth / 2, top: innerHeight * 0.6, width: 0, height: 0 };
    const b = (bEl && gorunur(bEl))
      ? bEl.getBoundingClientRect()
      : { left: innerWidth / 2, top: innerHeight * 0.4, width: AV_REF * k, height: AV_REF * k };
    const av = b.width >= MIN_AV ? b.width : AV_REF * k;
    const t0 = opts.oturmus ? 5.8 : (opts.baslangic || 0);

    // Ard-arda atılırsa (seriya): ulduz effekti olmur, hədiyyələr videodakı kimi təmiz düzülür
    let seriya = false;
    if (!opts.oturmus) {
      aktiv.forEach((o) => {
        if (o.uid === String(kimeUid) && !o.olu && Math.abs(o.t - t0) < 0.6) {
          o.seriya = true;
          o.ulduzlar.length = 0;
          seriya = true;
        }
      });
    }

    aktiv.push({
      seriya, cfg, src: sec.src, uid: String(kimeUid), av,
      sx: a.left + a.width / 2 - 15 * k,
      sy: a.top + a.height / 2 - 14 * k,
      ex: b.left + (cfg.ofsetX ?? -0.021) * av,
      ey: b.top  + (cfg.ofsetY ?? -0.018) * av,
      t: t0, ulduzlar: [], emitAcc: 0, burstAcc: 0,
      s1: t0 > 0.20, s2: t0 > 5.10,
      fadeBaslat: null, olu: false, yok: 0, px: null, py: null, kimeEl: null, snap: true
    });
    if (!raf) { son = performance.now(); raf = requestAnimationFrame(dongu); }
    return { sekil: sec.idx };
  }

  function temizleUid(uid) {
    aktiv.forEach((o) => { if (o.uid === String(uid)) o.olu = true; });
  }

  function temizleHamisi() {
    aktiv.length = 0;
    if (ctx && canvas) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
    }
  }

  return { oynat, temizleUid, temizleHamisi };
})();

/* ==================== ZONA 2: ŞƏKİL ÜSTÜ ==================== */
const SekilUstu = (() => {
  const SOLMA_GECIKME_MS = 12000;
  const QONMA_CEHD = 20;
  const QONMA_ARALIQ_MS = 250;


  /* ---- Bibər alov zərrəcikləri (canvas qatı) ---- */
  let alovCanvas = null, alovCtx = null, alovDpr = 1, alovRaf = 0, alovSon = 0;
  const alovZerreler = [];

  function qurAlovCanvas() {
    if (alovCanvas) return;
    alovCanvas = document.createElement('canvas');
    alovCanvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:76';
    document.body.appendChild(alovCanvas);
    alovCtx = alovCanvas.getContext('2d');
    const olcu = () => {
      alovDpr = Math.min(devicePixelRatio || 1, 1.5);
      alovCanvas.width = Math.max(1, innerWidth * alovDpr);
      alovCanvas.height = Math.max(1, innerHeight * alovDpr);
    };
    olcu();
    addEventListener('resize', olcu);
  }

  function alovDongu(now) {
    if (!alovCanvas || !alovCtx) { alovRaf = 0; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - alovSon) / 1000));
    alovSon = now;
    alovCtx.setTransform(alovDpr, 0, 0, alovDpr, 0, 0);
    alovCtx.clearRect(0, 0, innerWidth, innerHeight);

    const gizle = herHansiPencereAciqdirmi();
    for (let i = alovZerreler.length - 1; i >= 0; i--) {
      const p = alovZerreler[i];
      p.t += dt;
      if (p.t >= p.omur) { alovZerreler.splice(i, 1); continue; }
      const u = p.t / p.omur;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= 42 * dt;

      if (gizle) continue;
      const r = Math.max(1, p.r * (1 - u * 0.72));
      const a = Math.pow(1 - u, 1.35) * 0.95;

      alovCtx.save();
      alovCtx.globalCompositeOperation = 'lighter';
      const g = alovCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, `rgba(255, 250, 195, ${a})`);
      g.addColorStop(0.38, `rgba(255, 165, 30, ${a * 0.92})`);
      g.addColorStop(0.78, `rgba(255, 65, 10, ${a * 0.65})`);
      g.addColorStop(1, 'rgba(190, 20, 0, 0)');
      alovCtx.fillStyle = g;
      alovCtx.beginPath();
      alovCtx.arc(p.x, p.y, r, 0, Math.PI * 2);
      alovCtx.fill();
      alovCtx.restore();
    }

    alovRaf = alovZerreler.length ? requestAnimationFrame(alovDongu) : 0;
    if (!alovRaf) alovCtx.clearRect(0, 0, innerWidth, innerHeight);
  }

  function alovAt(x, y, vx, vy, r, omur) {
    qurAlovCanvas();
    alovZerreler.push({ x, y, vx, vy, r, omur, t: 0 });
    if (!alovRaf) { alovSon = performance.now(); alovRaf = requestAnimationFrame(alovDongu); }
  }

  function alovPartlayis(x, y, olcu) {
    const say = 28;
    for (let i = 0; i < say; i++) {
      const a = (Math.PI * 2 * i) / say + rnd(-0.22, 0.22);
      const sp = rnd(25, 115) * (olcu / 36);
      alovAt(
        x + rnd(-6, 6),
        y + rnd(-6, 6),
        Math.cos(a) * sp,
        Math.sin(a) * sp - 24,
        rnd(10, 24) * (olcu / 36),
        rnd(0.35, 0.72)
      );
    }
  }

  const IYNELER = [
    { tx: 0.36, ty: 0.44, ox: -0.62, oy: -0.26, aci: 26,  reng1: '#78d8ff', reng2: '#1565c0', gecikme: 60  },
    { tx: 0.62, ty: 0.24, ox:  0.58, oy: -0.58, aci: 136, reng1: '#fff176', reng2: '#f57f17', gecikme: 220 },
    { tx: 0.66, ty: 0.46, ox:  0.66, oy: -0.18, aci: 162, reng1: '#ff8a80', reng2: '#c62828', gecikme: 380 }
  ];

  const qonmuslar = [];
  const solmaPlanlari = {};
  let izleRaf = 0;

  function iyneSvg(reng1, reng2) {
    const id = 'ig_' + Math.random().toString(36).slice(2, 7);
    return (
      '<svg viewBox="0 0 120 32" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="overflow:visible;display:block;">' +
      `<defs><radialGradient id="${id}" cx="35%" cy="30%" r="70%">` +
      `<stop offset="0%" stop-color="${reng1}"/><stop offset="100%" stop-color="${reng2}"/></radialGradient></defs>` +
      '<polygon points="28,14.3 118,16 28,17.7" fill="#e5ecf2" stroke="#6c7a89" stroke-width="0.7"/>' +
      '<line x1="30" y1="15.3" x2="112" y2="16" stroke="#ffffff" stroke-width="0.9" opacity="0.85"/>' +
      `<circle cx="17" cy="16" r="13.5" fill="url(#${id})" stroke="rgba(0,0,0,0.32)" stroke-width="1"/>` +
      '<ellipse cx="12.5" cy="11.5" rx="4.5" ry="3" transform="rotate(-25 12.5 11.5)" fill="#ffffff" opacity="0.65"/>' +
      '</svg>'
    );
  }

  function iyneleriSanc(konteyner, w, h, oturmus) {
    const iyneEn = Math.max(16, w * 0.56);
    const iyneBoy = iyneEn * (32 / 120);

    IYNELER.forEach((cfg) => {
      const el = document.createElement('div');
      el.innerHTML = iyneSvg(cfg.reng1, cfg.reng2);
      el.style.cssText =
        `position:absolute;width:${iyneEn}px;height:${iyneBoy}px;pointer-events:none;` +
        'transform-origin:96% 50%;will-change:transform,opacity;';

      const sonX = w * cfg.tx - iyneEn * 0.96;
      const sonY = h * cfg.ty - iyneBoy * 0.50;

      if (oturmus) {
        el.style.opacity = '1';
        el.style.transform = `translate(${sonX}px,${sonY}px) rotate(${cfg.aci}deg)`;
        konteyner.appendChild(el);
        return;
      }

      const basX = sonX + w * cfg.ox;
      const basY = sonY + h * cfg.oy;
      el.style.opacity = '0';
      el.style.transform = `translate(${basX}px,${basY}px) rotate(${cfg.aci}deg)`;
      konteyner.appendChild(el);

      setTimeout(() => {
        if (!el.isConnected) return;
        const sure = 170;
        let t0 = null;
        const step = (ts) => {
          if (!el.isConnected) return;
          if (t0 === null) t0 = ts;
          const u = clamp((ts - t0) / sure, 0, 1);
          const e = 1 - Math.pow(1 - u, 3);
          const cx = lerp(basX, sonX, e);
          const cy = lerp(basY, sonY, e);
          el.style.opacity = String(clamp(u * 3, 0, 1));
          el.style.transform = `translate(${cx}px,${cy}px) rotate(${cfg.aci}deg)`;
          if (u < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }, cfg.gecikme);
    });
  }

  function sekilYerlestir(el, tip, m, fotoEn, X, Y, aci, olcek, sahe) {
    if (tip === 'duz' || tip === 'opus') {
      el.style.width = `${fotoEn * olcek}px`;
      el.style.height = 'auto';
      el.style.left = `${X}px`;
      el.style.top = `${Y}px`;
      el.style.transform = `translate(-50%,-50%) rotate(${aci}deg)`;
      return { w: fotoEn * olcek, h: fotoEn * olcek };
    }
    const k = Math.sqrt(sahe * fotoEn * fotoEn / Math.max(0.01, m.dolu * m.nw * m.nh));
    const w = m.nw * k, h = m.nh * k;
    const gx = m.gx * w, gy = m.gy * h;
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.transformOrigin = `${gx}px ${gy}px`;
    el.style.transform = `translate(${X - gx}px,${Y - gy}px) rotate(${aci}deg) scale(${olcek})`;
    return { w, h };
  }

  function izleDongu() {
    const pencereAciq = herHansiPencereAciqdirmi();
    const yaz = [];
    for (let i = qonmuslar.length - 1; i >= 0; i--) {
      const it = qonmuslar[i];
      if (!it.el || !it.el.isConnected) { qonmuslar.splice(i, 1); continue; }
      const hedefEl = pencereAciq ? null : avatarTap(it.uid);
      yaz.push([it, hedefEl && gorunur(hedefEl) ? hedefEl.getBoundingClientRect() : null]);
    }
    for (let j = 0; j < yaz.length; j++) {
      const it = yaz[j][0], r = yaz[j][1];
      if (!r) { it.el.style.visibility = 'hidden'; continue; }
      it.el.style.visibility = 'visible';
      it.yerlestir(r, r.left + r.width * it.rx, r.top + r.height * it.ry);
    }
    izleRaf = qonmuslar.length ? requestAnimationFrame(izleDongu) : 0;
  }

  function izleElaveEt(el, uid, rx, ry, yerlestir) {
    qonmuslar.push({ el, uid: String(uid), rx, ry, yerlestir });
    if (!izleRaf) izleRaf = requestAnimationFrame(izleDongu);
  }

  function tekSoldur(el, saniye = 1.8) {
    if (!el || el.__solur) return;
    el.__solur = true;
    el.style.opacity = '1';
    el.style.transition = `opacity ${saniye}s linear`;
    void el.offsetWidth;
    requestAnimationFrame(() => { el.style.opacity = '0'; });
    setTimeout(() => sil(el), saniye * 1000 + 80);
  }

  function solsun(uid, opts = {}) {
    const s = String(uid);
    const { istisnaTip = null, yalnizTip = null, saniye = 1.8, sonuSaxla = false, istisnaEl = null } = opts;

    const hedefler = [];
    document.querySelectorAll(`[data-yapisan-uid="${s}"]`).forEach((el) => {
      if (el === istisnaEl || el.__solur || el.__solacaq) return;
      const tip = el.dataset.hediyyeId;
      if (istisnaTip && tip === istisnaTip) return;
      if (yalnizTip && tip !== yalnizTip) return;
      hedefler.push(el);
    });

    hedefler.sort((a, b) => (a.__no || 0) - (b.__no || 0));
    if (sonuSaxla && hedefler.length) hedefler.pop();

    const qonan = [];
    hedefler.forEach((el) => {
      if (el.__ucur) el.__solacaq = true;
      else qonan.push(el);
    });
    if (!qonan.length) return;

    const addim = clamp(4000 / qonan.length, 90, 350);
    qonan.forEach((el, idx) => setTimeout(() => tekSoldur(el, saniye), idx * addim));
  }

  // Yeni növ hədiyyə qonanda yalnız vaxtı bitib tək qalmış köhnələr solur.
  // Hələ təzə olan yığınlar videodakı kimi birlikdə qalır.
  function kohneQaliqlariSoldur(uid, yeniTip) {
    document.querySelectorAll(`[data-yapisan-uid="${uid}"]`).forEach((el) => {
      const tip = el.dataset.hediyyeId;
      if (tip === yeniTip || el.__ucur || solmaPlanlari[`${uid}_${tip}`]) return;
      tekSoldur(el, 3.0);
    });
  }

  function solmaPlanla(uid, tip) {
    const s = String(uid);
    const key = `${s}_${tip}`;
    clearTimeout(solmaPlanlari[key]);
    solmaPlanlari[key] = setTimeout(() => {
      delete solmaPlanlari[key];
      solsun(s, { yalnizTip: tip, saniye: 1.8, sonuSaxla: true });
    }, SOLMA_GECIKME_MS);
  }

  function elementleriSil(selektor) {
    document.querySelectorAll(selektor).forEach((el) => {
      el.__ucur = false;
      el.__solacaq = false;
      sil(el);
    });
  }

  function temizleUid(uid) {
    const s = String(uid);
    Object.keys(solmaPlanlari).forEach((k) => {
      if (k.startsWith(`${s}_`)) {
        clearTimeout(solmaPlanlari[k]);
        delete solmaPlanlari[k];
      }
    });
    for (let i = qonmuslar.length - 1; i >= 0; i--) {
      if (qonmuslar[i].uid === s) qonmuslar.splice(i, 1);
    }
    elementleriSil(`[data-yapisan-uid="${s}"]`);
  }

  function temizleHamisi() {
    Object.keys(solmaPlanlari).forEach((k) => {
      clearTimeout(solmaPlanlari[k]);
      delete solmaPlanlari[k];
    });
    qonmuslar.length = 0;
    alovZerreler.length = 0;
    if (alovCtx && alovCanvas) {
      alovCtx.setTransform(alovDpr, 0, 0, alovDpr, 0, 0);
      alovCtx.clearRect(0, 0, innerWidth, innerHeight);
    }
    elementleriSil('[data-yapisan-uid]');
  }

  function oynat(cfg, kimdenUid, kimeUid, opts = {}) {
    const alanUid = String(kimeUid);
    const ilkHedef = avatarTap(alanUid);

    const no = ++atilmaSayi;
    const tip = cfg.tip || 'firlanan';
    const iyneEffekti = cfg.effekt === 'iyne';
    const alovEffekti = cfg.effekt === 'alov';
    const sec = sekilSec(cfg, opts.sekil);
    const ucanSrc = sec.src;
    const qonmusSrc = cfg.ezikSekil || ucanSrc;

    const kenar = tip === 'opus' ? 0.16 : (tip === 'duz' ? 0.18 : 0.04);
    const rx = opts.rx != null ? opts.rx : (cfg.rx != null ? cfg.rx : rnd(kenar, 1 - kenar));
    const ry = opts.ry != null
      ? opts.ry
      : (cfg.ry != null ? cfg.ry : rnd(tip === 'firlanan' ? 0.08 : kenar, tip === 'firlanan' ? 0.94 : 1 - kenar));
    const sonAci = opts.aci != null
      ? opts.aci
      : (cfg.aci != null ? cfg.aci : (tip === 'opus' ? 89 : (tip === 'duz' ? 0 : rnd(0, 360))));
    const basAci = tip === 'opus' ? 7 : 0;

    const ucusMs = (cfg.ucusSaniye || (tip === 'opus' ? 4.87 : tip === 'duz' ? 4.9 : 5.1)) * 1000;
    const ucusUstu = cfg.ucusUstu || 2;
    const baslangicMs = (opts.baslangic || 0) * 1000;

    const gElAnlik = avatarTap(kimdenUid);
    const sabitBaslangic = (gElAnlik && gorunur(gElAnlik))
      ? merkez(gElAnlik)
      : { x: innerWidth * 0.85, y: innerHeight * 0.4, w: 60, h: 60 };

    sekilOlcu(ucanSrc, (mUcan) => {
      sekilOlcu(qonmusSrc, (mQon) => {

        const qon = (solurmu, ehtiyatRect, cehd = 0) => {
          const hEl = avatarTap(alanUid);
          const r = (hEl && gorunur(hEl)) ? hEl.getBoundingClientRect() : ehtiyatRect;
          if (!r) {
            if (cehd < QONMA_CEHD) setTimeout(() => qon(solurmu, ehtiyatRect, cehd + 1), QONMA_ARALIQ_MS);
            return;
          }

          let yer;
          if (iyneEffekti) {
            yer = document.createElement('div');
            const kuklaImg = document.createElement('img');
            kuklaImg.src = qonmusSrc;
            kuklaImg.alt = '';
            kuklaImg.draggable = false;
            kuklaImg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;';
            yer.appendChild(kuklaImg);
          } else {
            yer = document.createElement('img');
            yer.src = qonmusSrc;
            yer.alt = '';
            yer.draggable = false;
          }

          yer.__no = no;
          yer.dataset.hediyyeId = cfg.id;
          yer.setAttribute('data-yapisan-uid', alanUid);
          yer.style.cssText =
            `position:fixed;left:0;top:0;pointer-events:none;z-index:${tip === 'opus' ? 65 : 55};` +
            'max-width:none;max-height:none;margin:0;opacity:1;';
          if (alovEffekti) {
            if (!ZEIF_CIHAZ) yer.style.filter = 'drop-shadow(0 0 7px rgba(255,110,15,0.85))';
          }

          const ezikCarp = cfg.ezikOlcek || 1;
          const qonSahe = 0.122 * ezikCarp * ezikCarp;
          const qonOlcek = tip === 'opus'
            ? 0.307
            : (tip === 'duz' ? (cfg.olcu || 0.33) * 0.90 : (cfg.ezikSekil ? 1 : (cfg.sonOlcek || 0.70)));

          const qonX = r.left + r.width * rx;
          const qonY = r.top + r.height * ry;
          const pozisyon = (rect, X, Y) => sekilYerlestir(yer, tip, mQon, rect.width, X, Y, sonAci, qonOlcek, qonSahe);
          const olcu = pozisyon(r, qonX, qonY);
          if (herHansiPencereAciqdirmi()) yer.style.visibility = 'hidden';
          document.body.appendChild(yer);

          if (iyneEffekti) {
            iyneleriSanc(yer, olcu.w, olcu.h, !!opts.oturmus);
          }
          if (alovEffekti && !opts.oturmus && !herHansiPencereAciqdirmi()) {
            alovPartlayis(qonX, qonY, Math.max(olcu.w, olcu.h));
          }

          izleElaveEt(yer, alanUid, rx, ry, pozisyon);

          if (solurmu) { tekSoldur(yer, 3.0); return; }

          kohneQaliqlariSoldur(alanUid, cfg.id);
          if (tip === 'opus') {
            solmaPlanla(alanUid, 'opus');
            const hamisi = [...document.querySelectorAll(`[data-yapisan-uid="${alanUid}"][data-hediyye-id="opus"]`)]
              .filter((e) => !e.__solur)
              .sort((a, b) => (a.__no || 0) - (b.__no || 0));
            while (hamisi.length > 5) tekSoldur(hamisi.shift(), 2.5);
          } else {
            solmaPlanla(alanUid, cfg.id);
          }
        };

        if (opts.oturmus) { qon(false); return; }

        /* Uçuş */
        const ucan = document.createElement('img');
        ucan.src = ucanSrc;
        ucan.alt = '';
        ucan.draggable = false;
        ucan.__no = no;
        ucan.__ucur = true;
        ucan.dataset.hediyyeId = cfg.id;
        ucan.setAttribute('data-yapisan-uid', alanUid);
        ucan.style.cssText =
          'position:fixed;left:0;top:0;z-index:75;pointer-events:none;will-change:transform,opacity;' +
          'max-width:none;max-height:none;margin:0;opacity:1;';
        if (alovEffekti) {
          if (!ZEIF_CIHAZ) ucan.style.filter = 'drop-shadow(0 0 8px rgba(255,120,20,0.9))';
        }
        if (herHansiPencereAciqdirmi()) ucan.style.visibility = 'hidden';
        document.body.appendChild(ucan);

        if (!opts.sessiz) {
          const sesAt  = tip === 'opus' ? 480 : (tip === 'firlanan' ? 280 : 0);
          const sesDus = tip === 'opus' ? ucusMs + 300 : ucusMs + 130;
          if (baslangicMs <= sesAt + 300)  sesCal(cfg.sesAt,  sesAt  - baslangicMs);
          if (baslangicMs <= sesDus + 300) sesCal(cfg.sesDus, sesDus - baslangicMs);
        }

        let sonHr = (ilkHedef && gorunur(ilkHedef))
          ? ilkHedef.getBoundingClientRect()
          : { left: innerWidth * 0.5 - 45, top: innerHeight * 0.4 - 45, width: 90, height: 90 };
        let t0 = null;
        let sonAlovMs = 0;

        const kadr = (ts) => {
          if (!ucan.isConnected) return;
          if (t0 === null) t0 = ts - baslangicMs;
          const ms = ts - t0;
          const tau = clamp(ms / ucusMs, 0, 1);
          const p = 1 - Math.pow(1 - tau, ucusUstu);

          const hEl = avatarTap(alanUid);
          if (hEl && gorunur(hEl)) sonHr = hEl.getBoundingClientRect();

          const hedefX = sonHr.left + sonHr.width * rx;
          const hedefY = sonHr.top + sonHr.height * ry;
          const x = lerp(sabitBaslangic.x, hedefX, p);
          const y = lerp(sabitBaslangic.y, hedefY, p);

          let sc;
          if (tip === 'opus') {
            sc = lerp(0.42, 0.307, clamp((tau - 0.67) / 0.29, 0, 1));
          } else if (tip === 'duz') {
            sc = (cfg.olcu || 0.33) * (1 - 0.10 * clamp((tau - 0.65) / 0.27, 0, 1));
          } else {
            const pop = 0.62 + 0.38 * (1 - Math.pow(1 - clamp(ms / 850, 0, 1), 2));
            const k = clamp((p - 0.88) / 0.12, 0, 1);
            sc = pop * (1 - (1 - (cfg.sonOlcek || 0.70)) * k);
          }

          const ucanAci = alovEffekti ? lerp(0, 720 + sonAci, p) : lerp(basAci, sonAci, tip === 'opus' ? tau : p);
          const ucanOlcu = sekilYerlestir(ucan, tip, mUcan, sonHr.width, x, y, ucanAci, sc, 0.122);

          const gizli = herHansiPencereAciqdirmi();
          ucan.style.visibility = gizli ? 'hidden' : 'visible';

          // Bibər uçuşu zamanı arxasınca alov quyruğu buraxır
          if (alovEffekti && !gizli && ts - sonAlovMs >= 16) {
            sonAlovMs = ts;
            const dx = sabitBaslangic.x - hedefX;
            const dy = sabitBaslangic.y - hedefY;
            const d = Math.max(1, Math.hypot(dx, dy));
            const nx = dx / d, ny = dy / d;
            const rBase = Math.max(8, Math.min(ucanOlcu.w, ucanOlcu.h) * 0.42);
            for (let j = 0; j < 2; j++) {
              alovAt(
                x + nx * rBase * 0.45 + rnd(-4, 4),
                y + ny * rBase * 0.45 + rnd(-4, 4),
                nx * rnd(15, 55) + rnd(-16, 16),
                ny * rnd(15, 55) + rnd(-16, 16),
                rBase * rnd(0.65, 1.15),
                rnd(0.28, 0.50)
              );
            }
          }

          if (tau < 1) { requestAnimationFrame(kadr); return; }

          const solurmu = !!ucan.__solacaq;
          sil(ucan);
          qon(solurmu, sonHr);
        };
        requestAnimationFrame(kadr);
      });
    });

    return { rx, ry, aci: sonAci, sekil: sec.idx };
  }

  return { oynat, solsun, temizleUid, temizleHamisi };
})();

/* ==================== ZONA 3: KƏNAR ALT / İÇKİLƏR ==================== */
const KenarAlt = (() => {
  const UCUS_MS = 4600;
  const ENME_MS = 4900;

  const UREK_SVG =
    '<svg viewBox="0 0 32 29" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><linearGradient id="kuG" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#ffa95a"/><stop offset="1" stop-color="#f1650c"/></linearGradient></defs>' +
    '<path d="M16 28C16 28 2 18.5 2 9.5C2 5 5.4 2 9.2 2C12 2 14.6 3.6 16 6C17.4 3.6 20 2 22.8 2C26.6 2 30 5 30 9.5C30 18.5 16 28 16 28Z" fill="url(#kuG)"/>' +
    '<ellipse cx="9.5" cy="8" rx="3" ry="2" fill="#fff" opacity=".35"/></svg>';

  /* ---- Qəlyan tüstü buludları (canvas qatı) ---- */
  let tustuCanvas = null, tustuCtx = null, tustuDpr = 1, tustuRaf = 0, tustuSon = 0;
  const tustuZerreler = [];

  function qurTustuCanvas() {
    if (tustuCanvas) return;
    tustuCanvas = document.createElement('canvas');
    tustuCanvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:77';
    document.body.appendChild(tustuCanvas);
    tustuCtx = tustuCanvas.getContext('2d');
    const olcu = () => {
      tustuDpr = Math.min(devicePixelRatio || 1, 1.5);
      tustuCanvas.width = Math.max(1, innerWidth * tustuDpr);
      tustuCanvas.height = Math.max(1, innerHeight * tustuDpr);
    };
    olcu();
    addEventListener('resize', olcu);
  }

  function tustuDongu(now) {
    if (!tustuCanvas || !tustuCtx) { tustuRaf = 0; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - tustuSon) / 1000));
    tustuSon = now;
    tustuCtx.setTransform(tustuDpr, 0, 0, tustuDpr, 0, 0);
    tustuCtx.clearRect(0, 0, innerWidth, innerHeight);

    const gizle = herHansiPencereAciqdirmi();
    for (let i = tustuZerreler.length - 1; i >= 0; i--) {
      const p = tustuZerreler[i];
      p.t += dt;
      if (p.t >= p.omur) { tustuZerreler.splice(i, 1); continue; }
      const u = p.t / p.omur;

      p.x += p.vx * dt + Math.sin(p.t * 3.1 + p.faz) * 9 * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.55, dt);
      p.vy -= 10 * dt;

      if (gizle) continue;
      const r = lerp(p.r0, p.r1, Math.pow(u, 0.72));
      const giris = clamp(u / 0.14, 0, 1);
      const cixis = Math.pow(1 - u, 1.45);
      const a = giris * cixis * p.alfa;

      tustuCtx.save();
      const g = tustuCtx.createRadialGradient(p.x, p.y, r * 0.08, p.x, p.y, r);
      g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
      g.addColorStop(0.45, `rgba(244, 248, 255, ${a * 0.72})`);
      g.addColorStop(0.80, `rgba(232, 238, 248, ${a * 0.30})`);
      g.addColorStop(1, 'rgba(225, 232, 244, 0)');
      tustuCtx.fillStyle = g;
      tustuCtx.beginPath();
      tustuCtx.arc(p.x, p.y, r, 0, Math.PI * 2);
      tustuCtx.fill();
      tustuCtx.restore();
    }

    tustuRaf = tustuZerreler.length ? requestAnimationFrame(tustuDongu) : 0;
    if (!tustuRaf) tustuCtx.clearRect(0, 0, innerWidth, innerHeight);
  }

  function tustuAt(x, y, olcu) {
    qurTustuCanvas();
    const s = Math.max(24, olcu);
    tustuZerreler.push({
      x: x + rnd(-s * 0.04, s * 0.04),
      y: y + rnd(-s * 0.04, s * 0.04),
      vx: -rnd(14, 34) * (s / 54),
      vy: -rnd(22, 46) * (s / 54),
      r0: rnd(0.08, 0.14) * s,
      r1: rnd(0.36, 0.62) * s,
      alfa: rnd(0.42, 0.65),
      faz: rnd(0, Math.PI * 2),
      omur: rnd(1.5, 2.3),
      t: 0
    });
    if (!tustuRaf) { tustuSon = performance.now(); tustuRaf = requestAnimationFrame(tustuDongu); }
  }

  const qalan = {};

  const tamSekilImg = (src) => {
    const im = document.createElement('img');
    im.src = src;
    im.alt = '';
    im.draggable = false;
    im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;';
    return im;
  };

  function oynat(cfg, kimdenUid, kimeUid, opts = {}) {
    const alanUid = String(kimeUid);
    const ilkHedef = avatarTap(alanUid);
    const simdi = performance.now();
    const sec = sekilSec(cfg, opts.sekil);
    const ucanSrc = sec.src;
    const dolmaVar = cfg.effekt === 'dolma' && !!cfg.bosSekil;
    const azalmaVar = cfg.effekt === 'azalma';
    const tustuVar = cfg.effekt === 'tustu';

    sekilOlcu(ucanSrc, () => {});

    const wrap = document.createElement('div');
    wrap.dataset.hediyyeId = cfg.id;
    wrap.style.cssText = 'position:fixed;left:0;top:0;z-index:75;pointer-events:none;visibility:hidden;';

    const bosImg = dolmaVar
      ? tamSekilImg(cfg.bosSekil)
      : (azalmaVar ? tamSekilImg(ucanSrc) : null);
    if (bosImg && azalmaVar) {
      bosImg.style.opacity = '0.92';
      bosImg.style.filter = 'saturate(0.45) brightness(1.08)';
    }
    const img = tamSekilImg(ucanSrc);
    if (bosImg) wrap.appendChild(bosImg);
    wrap.appendChild(img);
    document.body.appendChild(wrap);

    const sp = {
      el: wrap, sol0: null, urek: null, olu: false, endi: !!opts.oturmus,
      tustuBas: null, sonTustuMs: 0
    };

    (qalan[alanUid] || []).forEach((kohne) => {
      if (kohne.sol0 === null && kohne.endi) kohne.sol0 = simdi;
    });
    (qalan[alanUid] = qalan[alanUid] || []).push(sp);

    const g = avatarTap(kimdenUid);
    let sabitBas = { x: innerWidth / 2, y: innerHeight * 0.65 };
    if (g && gorunur(g)) {
      const r = g.getBoundingClientRect();
      sabitBas = { x: r.left + r.width * 0.66, y: r.top + r.height * 0.20 };
    }

    const baslangicMs = opts.oturmus ? 6000 : (opts.baslangic || 0) * 1000;
    if (baslangicMs < 500 && !opts.oturmus) sesCal(cfg.sesAt);

    let sonAr = (ilkHedef && gorunur(ilkHedef))
      ? ilkHedef.getBoundingClientRect()
      : { left: innerWidth * 0.5 - 45, top: innerHeight * 0.4 - 45, width: 90, height: 90 };
    let enmeOldu = !!opts.oturmus;
    let t0 = null;

    const bitir = () => {
      sp.olu = true;
      sil(wrap);
      if (sp.urek) sil(sp.urek.el);
      const l = qalan[alanUid];
      if (l) { const ix = l.indexOf(sp); if (ix >= 0) l.splice(ix, 1); }
    };

    const urekYarat = (ts) => {
      const he = document.createElement('div');
      he.dataset.hediyyeId = cfg.id;
      he.innerHTML = UREK_SVG;
      he.style.cssText = 'position:fixed;left:0;top:0;z-index:80;pointer-events:none;';
      document.body.appendChild(he);
      sp.urek = { el: he, t0: ts };
    };

    const kadr = (ts) => {
      if (sp.olu || !wrap.isConnected) return bitir();
      if (t0 === null) t0 = ts - baslangicMs;
      const ms = ts - t0;

      if (herHansiPencereAciqdirmi()) {
        wrap.style.visibility = 'hidden';
        if (sp.urek) sp.urek.el.style.visibility = 'hidden';
        return requestAnimationFrame(kadr);
      }

      let alpha = 1;
      if (sp.sol0 !== null) {
        alpha = clamp(1 - (ts - sp.sol0) / 1000, 0, 1);
        if (alpha <= 0) return bitir();
      }

      const a = avatarTap(alanUid);
      if (a && gorunur(a)) sonAr = a.getBoundingClientRect();
      const avW = sonAr.width, avH = sonAr.height;

      const m = olcuKesh[ucanSrc];
      const hazir = !!(m && m.hazir);
      const nisbet = (hazir && m.nw && m.nh)
        ? m.nw / m.nh
        : ((img.naturalWidth && img.naturalHeight) ? img.naturalWidth / img.naturalHeight : 519 / 730);
      const gorunenH = (hazir && m.bh) ? m.bh : 0.88;
      const gorunenW = (hazir && m.bw) ? m.bw : 0.72;
      const altBosluq = hazir ? 1 - m.maxY : 0.05;

      let h = (avH * (cfg.boy || 0.62)) / gorunenH;
      let w = h * nisbet;
      const maksEn = cfg.maksEn || 0.56;
      if (w * gorunenW > avW * maksEn) {
        w = (avW * maksEn) / gorunenW;
        h = w / nisbet;
      }

      const s = clamp(ms / UCUS_MS, 0, 1);
      const p = Math.sin(s * Math.PI / 2);
      const miqyas = lerp(1.16, 1.0, clamp((s - 0.6) / 0.4, 0, 1));
      w *= miqyas;
      h *= miqyas;

      const sonX = sonAr.left + avW * (cfg.ofsetX ?? 1.07);
      const sonAltY = sonAr.bottom + avH * (cfg.ofsetY ?? 0.015);
      const sonY = sonAltY - h * (1 - altBosluq) + h / 2;
      const cx = lerp(sabitBas.x, sonX, p);
      const cy = lerp(sabitBas.y, sonY, p);

      /* Dolma / Azalma effekti */
      if (dolmaVar) {
        const dolma = clamp((s - 0.30) / 0.70, 0, 1);
        const y0 = hazir ? m.minY : 0.06;
        const y1 = hazir ? m.maxY : 0.94;
        const ustKesik = clamp(Math.round((y0 + (1 - dolma) * (y1 - y0)) * 100), 0, 100);
        img.style.clipPath = ustKesik > 0 ? `inset(${ustKesik}% 0 0 0)` : 'none';
        bosImg.style.opacity = ustKesik > 0 ? '1' : '0';
      } else if (azalmaVar) {
        const azalma = clamp((s - 0.30) / 0.70, 0, 1);
        const y0 = hazir ? m.minY : 0.06;
        const y1 = hazir ? m.maxY : 0.94;
        const suBaslangic = y0 + (cfg.mayeYuxari ?? 0.24) * (y1 - y0);
        const suBitis = y1 - 0.14 * (y1 - y0);
        const suSeviyyesi = lerp(suBaslangic, suBitis, azalma);
        const ustKesik = clamp(Math.round(suSeviyyesi * 100), 0, 100);
        img.style.clipPath = ustKesik > 0 ? `inset(${ustKesik}% 0 0 0)` : 'none';
      }

      wrap.style.width = `${w}px`;
      wrap.style.height = `${h}px`;
      wrap.style.opacity = alpha;
      wrap.style.visibility = 'visible';
      wrap.style.transform = `translate(${cx - w / 2}px,${cy - h / 2}px)`;

      if (!enmeOldu && ms >= ENME_MS) {
        enmeOldu = true;
        sp.endi = true;
        if (tustuVar) sp.tustuBas = ts;
        const lst = qalan[alanUid] || [];
        if (sp.sol0 === null && lst.indexOf(sp) < lst.length - 1) sp.sol0 = ts;
        sesCal(cfg.sesDus);
        if ((cfg.urekBonus || 0) > 0) urekYarat(ts);
      }

      /* Qəlyan endikdən sonra tüstü buludları çıxıb yuxarı-sola yayılır və yoxa çıxır */
      if (tustuVar && sp.tustuBas !== null && sp.sol0 === null) {
        const kecenSn = (ts - sp.tustuBas) / 1000;
        if (kecenSn <= 3.6 && ts - sp.sonTustuMs >= 85) {
          sp.sonTustuMs = ts;
          const tustuX = cx - w * (cfg.tustuX ?? 0.02);
          const tustuY = cy + h * (cfg.tustuY ?? 0.40);
          tustuAt(tustuX, tustuY, Math.max(w, h));
        }
      }

      if (sp.urek) {
        const q = clamp((ts - sp.urek.t0) / 900, 0, 1);
        if (q >= 1) {
          sil(sp.urek.el);
          sp.urek = null;
        } else {
          const uw = avW * 0.18;
          const uy = (sonY - h * 0.35) - 0.30 * avW * Math.sin(q * Math.PI / 2);
          const ue = sp.urek.el;
          ue.style.width = `${uw}px`;
          ue.style.height = `${uw * 29 / 32}px`;
          ue.style.opacity = (q < 0.4 ? 1 : 1 - (q - 0.4) / 0.6) * alpha;
          ue.style.visibility = 'visible';
          ue.style.transform = `translate(${sonX - uw / 2}px,${uy - uw * 29 / 64}px)`;
        }
      }
      requestAnimationFrame(kadr);
    };
    requestAnimationFrame(kadr);
    return { sekil: sec.idx };
  }

  function temizleUid(uid) {
    const l = qalan[String(uid)];
    if (!l) return;
    l.forEach((sp) => {
      sp.olu = true;
      sil(sp.el);
      if (sp.urek) sil(sp.urek.el);
    });
    delete qalan[String(uid)];
  }

  function temizleHamisi() {
    Object.keys(qalan).forEach(temizleUid);
    tustuZerreler.length = 0;
    if (tustuCtx && tustuCanvas) {
      tustuCtx.setTransform(tustuDpr, 0, 0, tustuDpr, 0, 0);
      tustuCtx.clearRect(0, 0, innerWidth, innerHeight);
    }
  }

  return { oynat, temizleUid, temizleHamisi };
})();

/* ==================== FIREBASE SİNXRONU VƏ GÖNDƏRMƏ ==================== */
const TEK_ZONALAR = {
  bas_ustu:  { dugum: 'basUstu',  acar: 'bas',   onEk: 'b_', modul: BasUstu },
  kenar_alt: { dugum: 'kenarAlt', acar: 'kenar', onEk: 'k_', modul: KenarAlt }
};

const KATALOG_MAP = Object.fromEntries(HEDIYYE_KATALOQ.map((h) => [h.id, h]));

const goruldu = new Map();
function gorulduYaz(ac, dugum, uid) {
  const qeyd = { dugum, uid: String(uid), vaxt: Date.now(), tesdiq: false };
  goruldu.set(ac, qeyd);
  return qeyd;
}

let aktivOturmusUidler = new Set();
let oturacaqlarYuklendi = false;
let onDisconnectQurulub = false;
let sonYapisan = {};
let ilkOxuma = false;

function uidTemizle(uid, bazadanSil = false) {
  const s = String(uid);
  SekilUstu.temizleUid(s);
  BasUstu.temizleUid(s);
  KenarAlt.temizleUid(s);
  goruldu.forEach((e, ac) => { if (e.uid === s) goruldu.delete(ac); });
  if (bazadanSil) remove(ref(rtdb, `${YAPISAN_YOL}/${s}`)).catch(() => {});
}

function butunHediyyeleriTemizle() {
  SekilUstu.temizleHamisi();
  BasUstu.temizleHamisi();
  KenarAlt.temizleHamisi();
  goruldu.clear();
}

function uidSonVaxt(uNode) {
  let en = 0;
  Object.values(uNode || {}).forEach((d) => {
    if (!d || typeof d !== 'object') return;
    if (d.vaxt) { en = Math.max(en, Number(d.vaxt) || 0); return; }
    Object.values(d).forEach((p) => { if (p && p.vaxt) en = Math.max(en, Number(p.vaxt) || 0); });
  });
  return en;
}

const kohneDuyun = (uid, uNode) =>
  oturacaqlarYuklendi &&
  !aktivOturmusUidler.has(uid) &&
  serverVaxt() - uidSonVaxt(uNode) > TAZE_MS;

function kohnelenleriTemizle() {
  Object.keys(sonYapisan).forEach((uid) => {
    if (kohneDuyun(uid, sonYapisan[uid])) uidTemizle(uid, true);
  });
}

function tekZonaGonder(zona, cfg, gonderenUid, alanUid, lokal, dayandir) {
  const paketId = yeniPaketId(zona.onEk);
  gorulduYaz(`${zona.acar}_${alanUid}_${paketId}`, zona.dugum, alanUid);
  const p = zona.modul.oynat(cfg, gonderenUid, alanUid) || {};
  if (lokal) return;

  const dugumRef = ref(rtdb, `${YAPISAN_YOL}/${alanUid}/${zona.dugum}`);
  set(dugumRef, {
    id: cfg.id,
    paketId,
    sekil: p.sekil || 0,
    kimden: gonderenUid || '',
    vaxt: serverTimestamp()
  }).catch(() => {});

  urekEmeliyyat(gonderenUid, alanUid, cfg.qiymet || 0, cfg.urekBonus || 0).then((ok) => {
    if (ok) {
      // Ürək uğurla tutuldu: klipi qoşan oyunçuya 1 musiqi xalı
      musiqiHediyyeXali(alanUid, gonderenUid);
      // Çatda görünsün (yalnız ödəniş alınandan sonra)
      chatHediyyeYaz(cfg, gonderenUid, alanUid, p.sekil || 0);
      return;
    }
    dayandir();
    zona.modul.temizleUid(alanUid);
    remove(dugumRef).catch(() => {});
  });
}

// Ürək ödənişi toplu təsdiqlənir: hədiyyələr eyni anda yox, bir-birinin ardınca atılır
const ATIS_ARALIQ_MS = 175;
const novbetiAtis = new Map();
function ardicilAt(acar, fn) {
  const indi = performance.now();
  const vaxt = Math.max(indi, novbetiAtis.get(acar) || 0);
  novbetiAtis.set(acar, vaxt + ATIS_ARALIQ_MS);
  setTimeout(fn, vaxt - indi);
}

function sekilUstuGonder(cfg, gonderenUid, alanUid, lokal) {
  const at = () => {
    const paketId = yeniPaketId('s_');
    gorulduYaz(`${alanUid}_${cfg.id}_${paketId}`, cfg.id, alanUid);
    const p = SekilUstu.oynat(cfg, gonderenUid, alanUid) || {};
    return { paketId, p };
  };

  // Yalnız lokal göstərmə: ödəniş yoxdur
  if (lokal) { at(); return; }

  // Əvvəlcə ürək çıxılır, yalnız uğurlu olsa hədiyyə atılır
  urekEmeliyyat(gonderenUid, alanUid, cfg.qiymet || 0, cfg.urekBonus || 0).then((ok) => {
    if (!ok) return;
    ardicilAt(`${gonderenUid}_${alanUid}_${cfg.id}`, () => {
    const { paketId, p } = at();

    set(ref(rtdb, `${YAPISAN_YOL}/${alanUid}/${cfg.id}/${paketId}`), {
      id: paketId, kimden: gonderenUid || '',
      sekil: p.sekil || 0, rx: p.rx, ry: p.ry, aci: p.aci,
      vaxt: serverTimestamp()
    }).catch(() => {});

    // Klipi qoşan oyunçuya 1 musiqi xalı
    musiqiHediyyeXali(alanUid, gonderenUid);
    chatHediyyeYaz(cfg, gonderenUid, alanUid, p.sekil || 0);

    if (cfg.tip === 'opus') {
      setTimeout(() => {
        if (!document.querySelector(`.yer.dolu[data-uid="${uidSec(alanUid)}"]`)) return;
        rtTransaction(ref(rtdb, `${OPUS_YOL}/${alanUid}`), (v) => (Number(v) || 0) + 1, { applyLocally: false }).catch(() => {});
      }, OPUS_SAYGAC_MS);
    }
    });
  });
}

function gonder(cfg, hedefOyuncu, opts = {}) {
  const alanUid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
  if (!alanUid) return Promise.resolve();
  const gonderenUid = opts.kimdenUid != null ? String(opts.kimdenUid) : menimUid();
  if (cfg.tip === 'opus' && alanUid === gonderenUid) return Promise.resolve();

  const say = opts.say || 1;
  const lokal = !!opts.yalnizLokal;
  const zona = TEK_ZONALAR[cfg.zona];
  let dayandi = false;

  const isheSal = () => {
    if (dayandi) return;
    if (zona) tekZonaGonder(zona, cfg, gonderenUid, alanUid, lokal, () => { dayandi = true; });
    else sekilUstuGonder(cfg, gonderenUid, alanUid, lokal);
  };

  for (let i = 0; i < say; i++) {
    if (i === 0) isheSal();
    else setTimeout(isheSal, i * 240);
  }
  return Promise.resolve();
}

onValue(ref(rtdb, OTUR_YOL), (snap) => {
  const yeni = new Set();
  Object.values(snap.val() || {}).forEach((o) => { if (o && o.uid) yeni.add(String(o.uid)); });

  aktivOturmusUidler.forEach((uid) => {
    if (!yeni.has(uid)) uidTemizle(uid, true);
  });

  aktivOturmusUidler = yeni;
  oturacaqlarYuklendi = true;
  kohnelenleriTemizle();

  const me = menimUid();
  if (me && !onDisconnectQurulub) {
    onDisconnectQurulub = true;
    onDisconnect(ref(rtdb, `${YAPISAN_YOL}/${me}`)).remove().catch(() => {});
  }
});

function tekZonaDugumuIsle(zona, sUid, node, aktivSet) {
  if (!node || !node.vaxt) return;
  aktivSet.add(sUid);

  const ac = `${zona.acar}_${sUid}_${node.paketId || node.vaxt}`;
  const qeyd = goruldu.get(ac);
  if (qeyd) { qeyd.tesdiq = true; return; }

  const cfg = KATALOG_MAP[node.id];
  if (!cfg) return;
  gorulduYaz(ac, zona.dugum, sUid).tesdiq = true;

  const yas = Math.max(0, (serverVaxt() - Number(node.vaxt)) / 1000);
  const opts = yas >= BAS_KENAR_OTURMUS_SN ? { oturmus: true } : { baslangic: yas };
  if (node.sekil != null) opts.sekil = node.sekil;
  zona.modul.oynat(cfg, node.kimden, sUid, opts);
}

function sekilUstuDuyunleriIsle(sUid, uNode) {
  Object.keys(uNode).forEach((tip) => {
    if (tip === 'basUstu' || tip === 'kenarAlt' || SOLDURMAYANLAR.has(tip)) return;
    const cfg = KATALOG_MAP[tip];
    const tNode = uNode[tip];
    if (!cfg || !tNode || typeof tNode !== 'object') return;

    const paketIdler = Object.keys(tNode).sort();
    const sonId = paketIdler[paketIdler.length - 1];

    paketIdler.forEach((paketId) => {
      const g = tNode[paketId];
      if (!g || !g.vaxt) return;
      const ac = `${sUid}_${tip}_${paketId}`;
      const yas = Math.max(0, (serverVaxt() - Number(g.vaxt)) / 1000);

      if (paketId !== sonId && yas > 30) {
        remove(ref(rtdb, `${YAPISAN_YOL}/${sUid}/${tip}/${paketId}`)).catch(() => {});
        return;
      }
      if (goruldu.has(ac)) return;
      gorulduYaz(ac, tip, sUid);

      SekilUstu.oynat(cfg, g.kimden, sUid, {
        sekil: g.sekil, rx: g.rx, ry: g.ry, aci: g.aci,
        oturmus: yas >= SEKIL_OTURMUS_SN, baslangic: yas
      });
    });
  });
}

onValue(ref(rtdb, YAPISAN_YOL), (snap) => {
  const data = snap.val() || {};
  sonYapisan = data;

  const aktivler = { basUstu: new Set(), kenarAlt: new Set() };

  Object.keys(data).forEach((uid) => {
    const sUid = String(uid);
    const uNode = data[uid] || {};

    if (kohneDuyun(sUid, uNode)) { uidTemizle(sUid, true); return; }

    Object.values(TEK_ZONALAR).forEach((zona) => {
      tekZonaDugumuIsle(zona, sUid, uNode[zona.dugum], aktivler[zona.dugum]);
    });
    sekilUstuDuyunleriIsle(sUid, uNode);
  });

  const indi = Date.now();
  goruldu.forEach((e, ac) => {
    const zona = Object.values(TEK_ZONALAR).find((z) => z.dugum === e.dugum);
    if (!zona) return;
    if (aktivler[e.dugum].has(e.uid)) return;
    if (!e.tesdiq && indi - e.vaxt < TAZE_MS) return;
    goruldu.delete(ac);
    zona.modul.temizleUid(e.uid);
  });

  ilkOxuma = true;
});

window.addEventListener('oyuncuYerDeyisdi', (e) => {
  if (e.detail && e.detail.uid && !e.detail.qorundu) uidTemizle(e.detail.uid, true);
});

window.addEventListener('beforeunload', () => {
  const me = menimUid();
  if (me) remove(ref(rtdb, `${YAPISAN_YOL}/${me}`)).catch(() => {});
  butunHediyyeleriTemizle();
});

window.HediyyeMuherrikTemizle = butunHediyyeleriTemizle;

function hediyyeleriQeydiyyatEt() {
  window.HEDIYYELER = window.HEDIYYELER || {};
  const gozleyenler = [];

  HEDIYYE_KATALOQ.forEach((cfg) => {
    const hamisi = [cfg.sekil, cfg.ucanSekil, cfg.bosSekil, ...(cfg.sekiller || [])];
    hamisi.forEach((src) => { if (src) sekilOlcu(src, () => {}); });

    const obyekt = {
      id: cfg.id,
      ad: cfg.ad,
      qiymet: cfg.qiymet,
      sira: cfg.sira,
      sekil: cfg.sekil,
      sekiller: cfg.sekiller || null,
      sekilUstu: cfg.zona === 'sekil_ustu',
      gonder: (oyuncu, opts) => gonder(cfg, oyuncu, opts)
    };
    window.HEDIYYELER[cfg.id] = obyekt;

    if (typeof window.HediyyeElaveEt === 'function') {
      window.HediyyeElaveEt(obyekt);
    } else {
      (window.HediyyelerBaza = window.HediyyelerBaza || []).push(obyekt);
      gozleyenler.push(obyekt);
    }
  });

  if (!gozleyenler.length) return;

  let cehd = 0;
  const iv = setInterval(() => {
    if (typeof window.HediyyeElaveEt === 'function') {
      gozleyenler.forEach((o) => window.HediyyeElaveEt(o));
      clearInterval(iv);
    } else if (++cehd > 50) {
      clearInterval(iv);
    }
  }, 200);
}

hediyyeleriQeydiyyatEt();
