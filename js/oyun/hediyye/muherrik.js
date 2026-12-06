/* js/oyun/hediyye/muherrik.js — Vahid Hədiyyə Mühərriki (3 Müstəqil Zona + Dolma Effekti) */
import { rtdb, fsdb } from '../../core/firebase.js';
import { MASA_NOMRESI } from '../../core/config.js';
import { cariOyuncu, toast } from '../yardimci.js';
import { HEDIYYE_KATALOQ } from './kataloq.js';
import {
  ref, set, remove, onValue, onDisconnect, runTransaction as rtTransaction, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';
import {
  doc, getDoc, runTransaction as fsTransaction, increment, collection, query, where, getDocs
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const MASA_KODU   = String(MASA_NOMRESI);
const YAPISAN_YOL = `masalar/${MASA_KODU}/hediyyeYapisan`;
const OPUS_YOL    = `masalar/${MASA_KODU}/opus`;
const OTUR_YOL    = `masalar/${MASA_KODU}/oturacaqlar`;

const SOLDURMAYANLAR = new Set(['klip', 'mahni', 'musiqi', 'ses', 'mesaj', 'gizli']);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp  = (a, b, t) => a + (b - a) * t;
const rnd   = (a, b) => a + Math.random() * (b - a);

let serverOfset = 0;
let atilmaSayi = 0;
let paketSaygaci = 0;
const serverVaxt = () => Date.now() + serverOfset;
onValue(ref(rtdb, '.info/serverTimeOffset'), (s) => { serverOfset = Number(s.val()) || 0; });

/* ==================== AÇIQ PƏNCƏRƏ YOXLAMASI (BÜTÜN PƏNCƏRƏLƏR) ==================== */
let _pcSon = 0, _pcNetice = false;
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
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) <= 0.05) continue;

    const pos = cs.position;
    if (pos !== 'fixed' && pos !== 'absolute' && pos !== 'sticky') continue;

    const r = el.getBoundingClientRect();
    const z = parseInt(cs.zIndex, 10) || 0;
    const ekranOrtusu = (r.width >= innerWidth * 0.45 && r.height >= innerHeight * 0.35);

    if (z >= 50 && ekranOrtusu) {
      return true;
    }
  }
  return false;
}

function yeniPaketId(onEk = '') {
  paketSaygaci = (paketSaygaci + 1) % 1000000;
  const vaxt = Date.now().toString(36);
  const say = paketSaygaci.toString(36).padStart(4, '0');
  const rndStr = Math.random().toString(36).slice(2, 7);
  return `${onEk}${vaxt}_${say}_${rndStr}`;
}

/* ==================== SƏS VƏ ŞƏKİL KEŞİ ==================== */
const sesKes = {};
function sesCal(src, gecikmeMs = 0) {
  if (!src) return 0;
  return setTimeout(() => {
    try {
      const a = sesKes[src] || (sesKes[src] = new Audio(src));
      const c = a.cloneNode();
      c.volume = 1;
      const p = c.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }, Math.max(0, gecikmeMs));
}

const olcuKesh = {};
function sekilOlcu(src, cb) {
  if (!src) return cb({ nw: 100, nh: 100, gx: 0.5, gy: 0.5, dolu: 0.62, bw: 1, bh: 1, minY: 0, maxY: 1 });
  let m = olcuKesh[src];
  if (m && m.hazir) return cb(m);
  if (m) { m.gozle.push(cb); return; }
  m = olcuKesh[src] = { hazir: false, gozle: [cb] };

  const bitir = (nw, nh, gx, gy, dolu, bw, bh, minY, maxY) => {
    Object.assign(m, { nw, nh, gx, gy, dolu, bw, bh, minY, maxY, hazir: true });
    const q = m.gozle; m.gozle = [];
    q.forEach((fn) => { try { fn(m); } catch (e) {} });
  };

  const im = new Image();
  im.onload = () => {
    const nw = im.naturalWidth || 100, nh = im.naturalHeight || 100;
    let gx = 0.5, gy = 0.5, dolu = 0.62, bw = 1, bh = 1, minY = 0, maxY = 1;
    try {
      const sc = Math.min(1, 140 / Math.max(nw, nh));
      const cw = Math.max(1, Math.round(nw * sc)), ch = Math.max(1, Math.round(nh * sc));
      const cv = document.createElement('canvas');
      cv.width = cw; cv.height = ch;
      const cx = cv.getContext('2d');
      cx.drawImage(im, 0, 0, cw, ch);
      const px = cx.getImageData(0, 0, cw, ch).data;
      let n = 0, sx = 0, sy = 0;
      let x0 = cw, x1 = 0, y0 = ch, y1 = 0;
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          if (px[(y * cw + x) * 4 + 3] >= 90) {
            n++; sx += x + 0.5; sy += y + 0.5;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
      }
      if (n > 20) {
        gx = sx / n / cw;
        gy = sy / n / ch;
        dolu = n / (cw * ch);
        bw = Math.max(0.20, (x1 - x0 + 1) / cw);
        bh = Math.max(0.20, (y1 - y0 + 1) / ch);
        minY = y0 / ch;
        maxY = (y1 + 1) / ch;
      }
    } catch (e) {}
    bitir(nw, nh, gx, gy, dolu, bw, bh, minY, maxY);
  };
  im.onerror = () => bitir(100, 100, 0.5, 0.5, 0.62, 1, 1, 0, 1);
  im.src = src;
}

/* ==================== AVATAR TAPMA ==================== */
function fotoOf(el) {
  if (!el) return null;
  if (el.classList && el.classList.contains('foto')) return el;
  return el.querySelector('.foto') || el;
}

function gorunur(el) {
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
  if (uid == null) return null;
  const s = String(uid).replace(/"/g, '');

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
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, r };
};

/* ==================== ÜRƏK (FIRESTORE) ƏMƏLİYYATLARI (NÖVBƏLİ) ==================== */
function menimUid() {
  try {
    const me = typeof cariOyuncu === 'function' ? cariOyuncu() : null;
    if (me && me.docId) return String(me.docId);
    const c = JSON.parse(localStorage.getItem('currentUser'));
    return c && c.docId ? String(c.docId) : null;
  } catch (e) { return null; }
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
  const q1 = await getDocs(query(collection(fsdb, 'users'), where('uid', '==', s)));
  if (!q1.empty) {
    userDocKesh.set(s, q1.docs[0].ref);
    return q1.docs[0].ref;
  }
  if (!isNaN(Number(s))) {
    const q2 = await getDocs(query(collection(fsdb, 'users'), where('uid', '==', Number(s))));
    if (!q2.empty) {
      userDocKesh.set(s, q2.docs[0].ref);
      return q2.docs[0].ref;
    }
  }
  userDocKesh.set(s, birbasa);
  return birbasa;
}

let urekNovbe = Promise.resolve();
function urekEmeliyyat(gonderenUid, alanUid, cixan, gelen) {
  if (!cixan && !gelen) return Promise.resolve(true);
  if (!gonderenUid) { toast('İstifadəçi tapılmadı'); return Promise.resolve(false); }

  const is = async () => {
    const sRef = await userDocTap(gonderenUid);
    const aRef = gelen > 0 ? await userDocTap(alanUid) : null;
    const ozune = sRef.id === (aRef && aRef.id);

    try {
      await fsTransaction(fsdb, async (tx) => {
        const sSnap = await tx.get(sRef);
        if (!sSnap.exists()) throw new Error('GONDEREN_YOX');
        const balans = Number((sSnap.data() || {}).hearts) || 0;
        if (balans < cixan) throw new Error('YETERSIZ');

        if (ozune) {
          tx.update(sRef, { hearts: increment((gelen || 0) - cixan) });
          return;
        }
        tx.update(sRef, { hearts: increment(-cixan) });
        if (aRef && gelen > 0) {
          tx.update(aRef, { hearts: increment(gelen) });
        }
      });
      return true;
    } catch (e) {
      if (e && e.message === 'YETERSIZ') toast('Kifayət qədər ürəyiniz yoxdur');
      else toast('Göndərilmədi: ' + ((e && (e.code || e.message)) || 'xəta'));
      return false;
    }
  };

  const netice = urekNovbe.then(is, is);
  urekNovbe = netice.catch(() => false);
  return netice;
}

/* ==================== ZONA 1: BAŞ ÜSTÜ (Tac, Papaq və s.) ==================== */
const BasUstu = (() => {
  const REF_W = 1080, AV_REF = 180;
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
  let canvas = null, ctx = null, dpr = 1, raf = 0, last = 0;
  const aktiv = [];

  function qurCanvas() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:55';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    const olcu = () => { dpr = devicePixelRatio || 1; canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; };
    olcu();
    addEventListener('resize', olcu);
  }

  function sekilAl(src) {
    if (!imgKesh[src]) {
      const im = new Image();
      im.onload = () => { im._ok = true; };
      im.src = src;
      imgKesh[src] = im;
    }
    return imgKesh[src];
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
    ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
    ctx.fillStyle = reng;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, rr = i % 2 === 0 ? r : r * 0.38;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function dogur(h, x, y, k, min, max, omur, yay) {
    h.ulduzlar.push({
      x: x + rnd(-yay, yay), y: y + rnd(-yay, yay), t: 0, omur: omur * rnd(0.8, 1.15),
      r: rnd(min, max) * k * 0.5, rot: rnd(0, 6.28), sp: rnd(-2, 2),
      c: RENGLER[(Math.random() * RENGLER.length) | 0]
    });
  }

  function ciz(h, dt) {
    if (herHansiPencereAciqdirmi()) return;

    const k = h.k, t = h.t, T = 4.95;
    const minAv = AV_REF * k * 0.65;
    const kimeEl = avatarTap(h.uid);

    if (kimeEl && gorunur(kimeEl)) {
      if (h.kimeEl !== kimeEl) { h.kimeEl = kimeEl; h.snap = true; }
      const br = kimeEl.getBoundingClientRect();
      if (br.width >= minAv) {
        h.av = br.width;
        h.ex = br.left + (h.cfg.ofsetX ?? -0.021) * h.av;
        h.ey = br.top  + (h.cfg.ofsetY ?? -0.018) * h.av;
        h.yok = 0;
      }
    } else if (!document.querySelector(`.yer.dolu[data-uid="${h.uid}"]`)) {
      h.yok += dt;
      if (h.yok > 0.4) { h.olu = true; return; }
    }

    if (!h.s1 && t >= 0.20) { h.s1 = true; sesCal(h.cfg.sesAt); }
    if (!h.s2 && t >= 5.10) { h.s2 = true; sesCal(h.cfg.sesDus); }

    let x, y, w, rot, alpha = 1;
    const qeyd = t < T ? numune(t) : null;
    const bitisOlcu = h.cfg.bitisOlcu ?? 0.469;
    const bitisBucaq = h.cfg.bitisBucaq ?? -45;

    if (qeyd) {
      x = lerp(h.sx, h.ex, qeyd[1]);
      y = lerp(h.sy, h.ey, qeyd[1]);
      w = qeyd[2] * k * lerp(1, (bitisOlcu * h.av) / (KF[KF.length - 1][2] * k), qeyd[1]);
      rot = lerp(qeyd[3], bitisBucaq, qeyd[1] * qeyd[1]);
      h.emitAcc += dt * 30;
      while (h.emitAcc >= 1) { h.emitAcc--; dogur(h, x, y, k, 14, 34, 1.2, 2 * k); }
    } else {
      const q = t - T;
      if (h.px == null || h.snap) { h.px = h.ex; h.py = h.ey; h.tx = h.ex; h.ty = h.ey; h.gl = 0; h.snap = false; }
      if (Math.hypot(h.ex - h.tx, h.ey - h.ty) > h.av) h.gl = 0.3;
      h.tx = h.ex; h.ty = h.ey;
      if (h.gl > 0) {
        h.gl -= dt;
        const f = 1 - Math.exp(-dt * 16);
        h.px += (h.ex - h.px) * f; h.py += (h.ey - h.py) * f;
      } else { h.px = h.ex; h.py = h.ey; }
      x = h.px; y = h.py;
      w = bitisOlcu * h.av; rot = bitisBucaq;

      if (q < 0.75) {
        h.burstAcc += dt * 70;
        while (h.burstAcc >= 1) { h.burstAcc--; dogur(h, x, y, k, 30, 60, 0.55, 40 * k); }
      }
      if (h.fadeBaslat != null && t > h.fadeBaslat) {
        alpha = Math.max(0, 1 - (t - h.fadeBaslat) / 0.9);
      }
      if (alpha <= 0 && !h.ulduzlar.length) { h.olu = true; return; }
    }

    for (let i = h.ulduzlar.length - 1; i >= 0; i--) {
      const s = h.ulduzlar[i]; s.t += dt;
      if (s.t >= s.omur) { h.ulduzlar.splice(i, 1); continue; }
      const fs = 1 - s.t / s.omur;
      ulduzCiz(s.x, s.y, s.r * Math.pow(fs, 0.8), s.rot + s.t * s.sp, s.c, Math.min(1, fs * 1.6));
    }

    const im = sekilAl(h.cfg.ucanSekil || h.cfg.sekil);
    if (im._ok && alpha > 0) {
      const hh = w * im.height / im.width;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y); ctx.rotate(rot * Math.PI / 180);
      ctx.drawImage(im, -w / 2, -hh / 2, w, hh);
      ctx.restore();
    }
  }

  function dongu(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (!herHansiPencereAciqdirmi()) {
      for (let i = aktiv.length - 1; i >= 0; i--) {
        aktiv[i].t += dt;
        ciz(aktiv[i], dt);
        if (aktiv[i].olu) aktiv.splice(i, 1);
      }
    }
    raf = aktiv.length ? requestAnimationFrame(dongu) : 0;
    if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  }

  function oynat(cfg, kimdenUid, kimeUid, opts = {}) {
    qurCanvas();
    sekilAl(cfg.ucanSekil || cfg.sekil);
    const k = innerWidth / REF_W;
    const aEl = avatarTap(kimdenUid);
    const bEl = avatarTap(kimeUid);
    const a = aEl ? aEl.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight * 0.6, width: 0, height: 0 };
    const b = bEl ? bEl.getBoundingClientRect() : { left: 0, top: 0, width: AV_REF * k, height: AV_REF * k };
    const aw = b.width >= AV_REF * k * 0.65 ? b.width : AV_REF * k;
    const t0 = opts.oturmus ? 5.8 : (opts.baslangic || 0);

    aktiv.forEach((o) => {
      if (o.uid === String(kimeUid) && o.fadeBaslat == null) {
        o.fadeBaslat = Math.max(o.t, 4.95) + 0.35;
      }
    });

    aktiv.push({
      cfg, uid: String(kimeUid), k, av: aw,
      sx: a.left + a.width / 2 - 15 * k,
      sy: a.top + a.height / 2 - 14 * k,
      ex: b.left + (cfg.ofsetX ?? -0.021) * aw,
      ey: b.top  + (cfg.ofsetY ?? -0.018) * aw,
      t: t0, ulduzlar: [], emitAcc: 0, burstAcc: 0,
      s1: t0 > 0.20, s2: t0 > 5.10,
      fadeBaslat: null, olu: false, yok: 0, px: null, py: null, kimeEl: null, snap: true
    });
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(dongu); }
  }

  function temizleUid(uid) {
    aktiv.forEach((o) => { if (o.uid === String(uid)) o.olu = true; });
  }

  function temizleHamisi() {
    aktiv.forEach((o) => { o.olu = true; });
    aktiv.length = 0;
    if (ctx && canvas) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
    }
  }

  return { oynat, temizleUid, temizleHamisi };
})();

/* ==================== ZONA 2: ŞƏKİL ÜSTÜ (Öpüş, Gül, Pomidor, Çiyələk və s.) ==================== */
const SekilUstu = (() => {
  const qonmuslar = [];
  let izleRaf = 0;
  const solmaPlanlari = {};
  const sonSekilIdx = {};

  function izleDongu() {
    const pencereAciq = herHansiPencereAciqdirmi();
    const yaz = [];
    // 1-ci mərhələ: yalnız oxu
    for (let i = qonmuslar.length - 1; i >= 0; i--) {
      const it = qonmuslar[i];
      if (!it.el || !it.el.isConnected) { qonmuslar.splice(i, 1); continue; }
      if (pencereAciq) { yaz.push([it, null]); continue; }
      const hedefEl = avatarTap(it.uid);
      if (!hedefEl || !gorunur(hedefEl)) { yaz.push([it, null]); continue; }
      yaz.push([it, hedefEl.getBoundingClientRect()]);
    }
    // 2-ci mərhələ: yalnız yaz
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
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, saniye * 1000 + 80);
  }

  function solsun(uid, opts = {}) {
    const s = String(uid);
    const { istisnaTip = null, yalnizTip = null, saniye = 1.8, sonuSaxla = false, istisnaEl = null } = opts;

    const list = document.querySelectorAll(`[data-yapisan-uid="${s}"]`);
    const aktiv = [];
    list.forEach((el) => {
      if (el === istisnaEl || el.__solur || el.__solacaq) return;
      const tip = el.dataset.hediyyeId;
      if (istisnaTip && tip === istisnaTip) return;
      if (yalnizTip && tip !== yalnizTip) return;
      aktiv.push(el);
    });

    aktiv.sort((a, b) => (a.__no || 0) - (b.__no || 0));
    if (sonuSaxla && aktiv.length) aktiv.pop();
    if (!aktiv.length) return;

    const qonan = [];
    aktiv.forEach((el) => {
      if (el.__ucur) el.__solacaq = true;
      else qonan.push(el);
    });
    if (!qonan.length) return;

    const addim = clamp(4000 / Math.max(1, qonan.length), 90, 350);
    qonan.forEach((el, idx) => setTimeout(() => tekSoldur(el, saniye), idx * addim));
  }

  function solmaPlanla(uid, tip) {
    const s = String(uid);
    const key = `${s}_${tip}`;
    if (solmaPlanlari[key]) clearTimeout(solmaPlanlari[key]);
    solmaPlanlari[key] = setTimeout(() => {
      delete solmaPlanlari[key];
      solsun(s, { yalnizTip: tip, saniye: 1.8, sonuSaxla: true });
    }, 12000);
  }

  function temizleUid(uid) {
    const s = String(uid);
    Object.keys(solmaPlanlari).forEach((k) => {
      if (k.startsWith(s + '_')) {
        clearTimeout(solmaPlanlari[k]);
        delete solmaPlanlari[k];
      }
    });
    for (let i = qonmuslar.length - 1; i >= 0; i--) {
      if (qonmuslar[i].uid === s) qonmuslar.splice(i, 1);
    }
    document.querySelectorAll(`[data-yapisan-uid="${s}"]`).forEach((el) => {
      el.__ucur = false;
      el.__solacaq = false;
      if (el.parentNode) el.parentNode.removeChild(el);
    });
  }

  function temizleHamisi() {
    Object.keys(solmaPlanlari).forEach((k) => {
      clearTimeout(solmaPlanlari[k]);
      delete solmaPlanlari[k];
    });
    qonmuslar.length = 0;
    document.querySelectorAll('[data-yapisan-uid]').forEach((el) => {
      el.__ucur = false;
      el.__solacaq = false;
      if (el.parentNode) el.parentNode.removeChild(el);
    });
  }

  function sekilSec(cfg, idx) {
    const list = cfg.sekiller && cfg.sekiller.length ? cfg.sekiller : [cfg.ucanSekil || cfg.sekil];
    if (idx != null && list[idx]) return { src: list[idx], idx };
    if (list.length === 1) return { src: list[0], idx: 0 };
    let i;
    do { i = Math.floor(Math.random() * list.length); } while (i === sonSekilIdx[cfg.id]);
    sonSekilIdx[cfg.id] = i;
    return { src: list[i], idx: i };
  }

  function oynat(cfg, kimdenUid, kimeUid, opts = {}) {
    const alanUid = String(kimeUid);
    const ilkHedef = avatarTap(alanUid) || document.body;

    const no = ++atilmaSayi;
    const tip = cfg.tip || 'firlanan';
    const sec = sekilSec(cfg, opts.sekil);
    const ucanSrc = sec.src;
    const qonmusSrc = cfg.ezikSekil || ucanSrc;

    const kenar = tip === 'opus' ? 0.16 : (tip === 'duz' ? 0.18 : 0.04);
    const rx = opts.rx != null ? opts.rx : rnd(kenar, 1 - kenar);
    const ry = opts.ry != null ? opts.ry : rnd(tip === 'firlanan' ? 0.08 : kenar, tip === 'firlanan' ? 0.94 : 1 - kenar);
    const sonAci = opts.aci != null ? opts.aci : (tip === 'opus' ? 89 : (tip === 'duz' ? 0 : rnd(0, 360)));
    const basAci = tip === 'opus' ? 7 : 0;

    const ucusMs = ((cfg.ucusSaniye || (tip === 'opus' ? 4.87 : tip === 'duz' ? 4.9 : 5.1)) * 1000);
    const ucusUstu = cfg.ucusUstu || 2;
    const baslangicMs = (opts.baslangic || 0) * 1000;

    const gElAnlik = avatarTap(kimdenUid);
    const sabitBaslangic = gElAnlik ? merkez(gElAnlik) : { x: innerWidth * 0.85, y: innerHeight * 0.4, w: 60, h: 60 };

    sekilOlcu(ucanSrc, (mUcan) => {
      sekilOlcu(qonmusSrc, (mQon) => {
        const olcuYerlestir = (el, m, fotoEn, X, Y, aci, olcek, sahe) => {
          if (tip === 'duz' || tip === 'opus') {
            const w = fotoEn * olcek;
            el.style.width = w + 'px';
            el.style.height = 'auto';
            el.style.left = X + 'px';
            el.style.top = Y + 'px';
            el.style.transform = `translate(-50%,-50%) rotate(${aci}deg)`;
          } else {
            const k = Math.sqrt(sahe * fotoEn * fotoEn / (m.dolu * m.nw * m.nh));
            const w = m.nw * k, h = m.nh * k;
            const gx = m.gx * w, gy = m.gy * h;
            el.style.width = w + 'px';
            el.style.height = h + 'px';
            el.style.transformOrigin = `${gx}px ${gy}px`;
            el.style.transform = `translate(${X - gx}px,${Y - gy}px) rotate(${aci}deg) scale(${olcek})`;
          }
        };

        const qon = (solurmu) => {
          const hEl = avatarTap(alanUid);
          if (!hEl || !gorunur(hEl)) return;
          const r = hEl.getBoundingClientRect();
          const yer = document.createElement('img');
          yer.src = qonmusSrc;
          yer.alt = '';
          yer.draggable = false;
          yer.__no = no;
          yer.dataset.hediyyeId = cfg.id;
          yer.setAttribute('data-yapisan-uid', alanUid);
          yer.style.cssText =
            `position:fixed;left:0;top:0;pointer-events:none;z-index:${tip === 'opus' ? 55 : 45};` +
            `max-width:none;max-height:none;margin:0;opacity:1;`;

          const ezikCarp = cfg.ezikOlcek || 1;
          const qonSahe = 0.122 * ezikCarp * ezikCarp;
          const qonOlcek = tip === 'opus' ? 0.307 : (tip === 'duz' ? (cfg.olcu || 0.33) * 0.90 : (cfg.ezikSekil ? 1 : (cfg.sonOlcek || 0.70)));

          const pozisyon = (rect, X, Y) => olcuYerlestir(yer, mQon, rect.width, X, Y, sonAci, qonOlcek, qonSahe);
          pozisyon(r, r.left + r.width * rx, r.top + r.height * ry);
          if (herHansiPencereAciqdirmi()) yer.style.visibility = 'hidden';
          document.body.appendChild(yer);

          izleElaveEt(yer, alanUid, rx, ry, pozisyon);

          if (solurmu) {
            tekSoldur(yer, 3.0);
          } else {
            solsun(alanUid, { istisnaTip: cfg.id, saniye: 3.0, istisnaEl: yer });
            if (tip === 'opus') {
              solmaPlanla(alanUid, 'opus');
              const hamisi = [...document.querySelectorAll(`[data-yapisan-uid="${alanUid}"][data-hediyye-id="opus"]`)]
                .filter((e) => !e.__solur).sort((a, b) => (a.__no || 0) - (b.__no || 0));
              while (hamisi.length > 5) tekSoldur(hamisi.shift(), 2.5);
            } else {
              solmaPlanla(alanUid, cfg.id);
            }
          }
        };

        if (opts.oturmus) return qon(false);

        const img = document.createElement('img');
        img.src = ucanSrc;
        img.alt = '';
        img.draggable = false;
        img.__no = no;
        img.__ucur = true;
        img.dataset.hediyyeId = cfg.id;
        img.setAttribute('data-yapisan-uid', alanUid);
        img.style.cssText =
          'position:fixed;left:0;top:0;z-index:60;pointer-events:none;will-change:transform,opacity;' +
          'max-width:none;max-height:none;margin:0;opacity:1;';
        if (herHansiPencereAciqdirmi()) img.style.visibility = 'hidden';
        document.body.appendChild(img);

        const sesGecikmeAt = tip === 'opus' ? 480 : (tip === 'firlanan' ? 280 : 0);
        const sesGecikmeDus = tip === 'opus' ? ucusMs + 300 : ucusMs + 130;
        if (!opts.sessiz) {
          if (baslangicMs <= sesGecikmeAt + 300) sesCal(cfg.sesAt, sesGecikmeAt - baslangicMs);
          if (baslangicMs <= sesGecikmeDus + 300) sesCal(cfg.sesDus, sesGecikmeDus - baslangicMs);
        }

        let t0 = null;
        let sonHr = ilkHedef && ilkHedef.getBoundingClientRect ? ilkHedef.getBoundingClientRect() : null;

        const kadr = (ts) => {
          if (!img.isConnected) return;
          if (t0 === null) t0 = ts - baslangicMs;
          const ms = ts - t0;
          const tau = clamp(ms / ucusMs, 0, 1);
          const p = 1 - Math.pow(1 - tau, ucusUstu);

          if (herHansiPencereAciqdirmi()) {
            img.style.visibility = 'hidden';
            if (tau < 1) return requestAnimationFrame(kadr);
            if (img.parentNode) img.parentNode.removeChild(img);
            return;
          }

          const hEl = avatarTap(alanUid);
          if (hEl && gorunur(hEl)) {
            sonHr = hEl.getBoundingClientRect();
            img.style.visibility = 'visible';
          } else if (!sonHr) {
            img.style.visibility = 'hidden';
          }

          if (!sonHr) {
            if (tau < 1) return requestAnimationFrame(kadr);
            if (img.parentNode) img.parentNode.removeChild(img);
            return;
          }

          const hx = sonHr.left + sonHr.width * rx;
          const hy = sonHr.top + sonHr.height * ry;
          const x = lerp(sabitBaslangic.x, hx, p);
          const y = lerp(sabitBaslangic.y, hy, p);

          let sc;
          if (tip === 'opus') {
            const k = clamp((tau - 0.67) / 0.29, 0, 1);
            sc = lerp(0.42, 0.307, k);
          } else if (tip === 'duz') {
            const k = clamp((tau - 0.65) / 0.27, 0, 1);
            sc = (cfg.olcu || 0.33) * (1 - 0.10 * k);
          } else {
            const pop = 0.62 + 0.38 * (1 - Math.pow(1 - clamp(ms / 850, 0, 1), 2));
            const k = clamp((p - 0.88) / 0.12, 0, 1);
            sc = pop * (1 - (1 - (cfg.sonOlcek || 0.70)) * k);
          }

          olcuYerlestir(img, mUcan, sonHr.width, x, y, lerp(basAci, sonAci, tip === 'opus' ? tau : p), sc, 0.122);

          if (tau < 1) {
            requestAnimationFrame(kadr);
          } else {
            const solurmu = !!img.__solacaq;
            if (img.parentNode) img.parentNode.removeChild(img);
            qon(solurmu);
          }
        };
        requestAnimationFrame(kadr);
      });
    });

    return { rx, ry, aci: sonAci, sekil: sec.idx };
  }

  return { oynat, solsun, temizleUid, temizleHamisi };
})();

/* ==================== ZONA 3: KƏNAR ALT / İÇKİLƏR (Kokteyl, Viski, Süd, Şərab, Kofe, Çay) ==================== */
const KenarAlt = (() => {
  const qalan = {};
  const UREK_SVG =
    '<svg viewBox="0 0 32 29" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><linearGradient id="kuG" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#ffa95a"/><stop offset="1" stop-color="#f1650c"/></linearGradient></defs>' +
    '<path d="M16 28C16 28 2 18.5 2 9.5C2 5 5.4 2 9.2 2C12 2 14.6 3.6 16 6C17.4 3.6 20 2 22.8 2C26.6 2 30 5 30 9.5C30 18.5 16 28 16 28Z" fill="url(#kuG)"/>' +
    '<ellipse cx="9.5" cy="8" rx="3" ry="2" fill="#fff" opacity=".35"/></svg>';

  const noqte = (el, ox, oy) => {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    return { x: cx + ox * r.width, y: r.top + r.height / 2 + oy * r.height, w: r.width, h: r.height, r };
  };

  function oynat(cfg, kimdenUid, kimeUid, opts = {}) {
    const alanUid = String(kimeUid);
    const ilkHedef = avatarTap(alanUid);
    if (!ilkHedef) return;

    const now = performance.now();
    const dolmaVar = cfg.effekt === 'dolma' && !!cfg.bosSekil;
    const ucanSrc = cfg.ucanSekil || cfg.sekil;

    const wrap = document.createElement('div');
    wrap.dataset.hediyyeId = cfg.id;
    wrap.style.cssText = 'position:fixed;left:0;top:0;z-index:60;pointer-events:none;visibility:hidden;';

    const img = document.createElement('img');
    img.src = ucanSrc;
    img.alt = '';
    img.draggable = false;
    img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;';

    let bosImg = null;
    if (dolmaVar) {
      bosImg = document.createElement('img');
      bosImg.src = cfg.bosSekil;
      bosImg.alt = '';
      bosImg.draggable = false;
      bosImg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;';
      wrap.appendChild(bosImg);
    }
    wrap.appendChild(img);
    document.body.appendChild(wrap);

    // endi = içki artıq çatıb (qonub). Uçan içkilər solmur, yalnız qonanlar solur.
    const yeniSp = { el: wrap, sol0: null, urek: null, olu: false, endi: false };
    (qalan[alanUid] || []).forEach((sp) => {
      if (sp.sol0 === null && sp.endi) sp.sol0 = now;
    });
    (qalan[alanUid] = qalan[alanUid] || []).push(yeniSp);

    const g = avatarTap(kimdenUid);
    const sabitBas = (g && gorunur(g)) ? noqte(g, 0.16, -0.30) : { x: innerWidth / 2, y: innerHeight * 0.65 };

    const baslangicMs = opts.oturmus ? 6000 : (opts.baslangic || 0) * 1000;
    if (baslangicMs < 500 && !opts.oturmus) sesCal(cfg.sesAt);

    let t0 = null, enmeOldu = opts.oturmus || false;
    yeniSp.endi = enmeOldu;
    let sonAr = gorunur(ilkHedef) ? ilkHedef.getBoundingClientRect() : null;

    const bitir = () => {
      yeniSp.olu = true;
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      if (yeniSp.urek && yeniSp.urek.el.parentNode) yeniSp.urek.el.parentNode.removeChild(yeniSp.urek.el);
      const l = qalan[alanUid];
      if (l) { const ix = l.indexOf(yeniSp); if (ix >= 0) l.splice(ix, 1); }
    };

    sekilOlcu(ucanSrc, () => {});

    const kadr = (ts) => {
      if (yeniSp.olu || !wrap.isConnected) return bitir();
      if (t0 === null) t0 = ts - baslangicMs;
      const ms = ts - t0;

      if (!document.querySelector(`.yer.dolu[data-uid="${alanUid}"]`) && !document.querySelector(`.orta[data-uid="${alanUid}"]`)) {
        return bitir();
      }

      if (herHansiPencereAciqdirmi()) {
        wrap.style.visibility = 'hidden';
        if (yeniSp.urek) yeniSp.urek.el.style.visibility = 'hidden';
        return requestAnimationFrame(kadr);
      }

      let alpha = 1;
      if (yeniSp.sol0 !== null) {
        alpha = clamp(1 - (ts - yeniSp.sol0) / 1000, 0, 1);
        if (alpha <= 0) return bitir();
      }

      const a = avatarTap(alanUid);
      if (a && gorunur(a)) {
        sonAr = a.getBoundingClientRect();
      } else if (!sonAr) {
        wrap.style.visibility = 'hidden';
        if (yeniSp.urek) yeniSp.urek.el.style.visibility = 'hidden';
        return requestAnimationFrame(kadr);
      }

      const avW = sonAr.width;
      const avH = sonAr.height;

      const m = olcuKesh[ucanSrc];
      const nisbet = (m && m.hazir && m.nw && m.nh)
        ? (m.nw / m.nh)
        : ((img.naturalWidth && img.naturalHeight) ? (img.naturalWidth / img.naturalHeight) : (519 / 730));
      const gorunenH = (m && m.hazir && m.bh) ? m.bh : 0.88;
      const gorunenW = (m && m.hazir && m.bw) ? m.bw : 0.72;
      const altBosluq = (m && m.hazir) ? (1 - m.maxY) : 0.05;

      const hedefBoy = cfg.boy || 0.62;
      let h = (avH * hedefBoy) / gorunenH;
      let w = h * nisbet;

      if (w * gorunenW > avW * 0.56) {
        w = (avW * 0.56) / gorunenW;
        h = w / nisbet;
      }

      const s = clamp(ms / 4600, 0, 1);
      const p = Math.sin(s * Math.PI / 2);
      const k = clamp((s - 0.6) / 0.4, 0, 1);
      const miqyas = lerp(1.16, 1.0, k);
      w *= miqyas;
      h *= miqyas;

      const sonX = sonAr.left + avW * (cfg.ofsetX ?? 1.07);
      const sonAltY = sonAr.bottom + avH * (cfg.ofsetY ?? 0.015);
      const sonY = sonAltY - h * (1 - altBosluq) + h / 2;

      const cx = lerp(sabitBas.x, sonX, p);
      const cy = lerp(sabitBas.y, sonY, p);

      if (dolmaVar) {
        const dolma = clamp((s - 0.30) / 0.70, 0, 1);
        const y0 = (m && m.hazir) ? m.minY : 0.06;
        const y1 = (m && m.hazir) ? m.maxY : 0.94;
        const kesikFaiz = (y0 + (1 - dolma) * (y1 - y0)) * 100;
        const ustKesik = clamp(Math.round(kesikFaiz), 0, 100);
        img.style.clipPath = ustKesik > 0 ? `inset(${ustKesik}% 0 0 0)` : 'none';
        if (bosImg) bosImg.style.opacity = ustKesik > 0 ? '1' : '0';
      }

      wrap.style.width = w + 'px';
      wrap.style.height = h + 'px';
      wrap.style.opacity = alpha;
      wrap.style.visibility = 'visible';
      wrap.style.transform = `translate(${cx - w / 2}px,${cy - h / 2}px)`;

      if (!enmeOldu && ms >= 4900) {
        enmeOldu = true;
        yeniSp.endi = true;
        // Özündən sonra yeni içki atılıbsa, çatan kimi solmağa başlasın
        const lst = qalan[alanUid] || [];
        if (yeniSp.sol0 === null && lst.indexOf(yeniSp) < lst.length - 1) {
          yeniSp.sol0 = ts;
        }
        sesCal(cfg.sesDus);
        if ((cfg.urekBonus || 0) > 0) {
          const he = document.createElement('div');
          he.dataset.hediyyeId = cfg.id;
          he.innerHTML = UREK_SVG;
          he.style.cssText = 'position:fixed;left:0;top:0;z-index:65;pointer-events:none;';
          document.body.appendChild(he);
          yeniSp.urek = { el: he, t0: ts };
        }
      }

      if (yeniSp.urek) {
        const q = clamp((ts - yeniSp.urek.t0) / 900, 0, 1);
        if (q >= 1) {
          if (yeniSp.urek.el.parentNode) yeniSp.urek.el.parentNode.removeChild(yeniSp.urek.el);
          yeniSp.urek = null;
        } else {
          const uw = avW * 0.18;
          const uy = (sonY - h * 0.35) - 0.30 * avW * Math.sin(q * Math.PI / 2);
          const ue = yeniSp.urek.el;
          ue.style.width = uw + 'px';
          ue.style.height = (uw * 29 / 32) + 'px';
          ue.style.opacity = (q < 0.4 ? 1 : 1 - (q - 0.4) / 0.6) * alpha;
          ue.style.visibility = 'visible';
          ue.style.transform = `translate(${sonX - uw / 2}px,${uy - uw * 29 / 64}px)`;
        }
      }
      requestAnimationFrame(kadr);
    };
    requestAnimationFrame(kadr);
  }

  function temizleUid(uid) {
    const l = qalan[String(uid)];
    if (!l) return;
    l.forEach((sp) => {
      sp.olu = true;
      if (sp.el && sp.el.parentNode) sp.el.parentNode.removeChild(sp.el);
      if (sp.urek && sp.urek.el && sp.urek.el.parentNode) sp.urek.el.parentNode.removeChild(sp.urek.el);
    });
    delete qalan[String(uid)];
  }

  function temizleHamisi() {
    Object.keys(qalan).forEach((uid) => temizleUid(uid));
  }

  return { oynat, temizleUid, temizleHamisi };
})();

/* ==================== FIREBASE SİNXRONU VƏ GÖNDƏRMƏ ==================== */
const goruldu = new Set();
const KATALOG_MAP = Object.fromEntries(HEDIYYE_KATALOQ.map((h) => [h.id, h]));
let aktivOturmusUidler = new Set();
let oturacaqlarYuklendi = false;
let onDisconnectQurulub = false;

function uidHediyyeleriniTemizle(uid, bazadanSil = false) {
  const s = String(uid);
  SekilUstu.temizleUid(s);
  BasUstu.temizleUid(s);
  KenarAlt.temizleUid(s);
  [...goruldu].forEach((k) => {
    if (k.startsWith(`bas_${s}_`) || k.startsWith(`kenar_${s}_`) || k.startsWith(`${s}_`)) {
      goruldu.delete(k);
    }
  });
  if (bazadanSil) {
    remove(ref(rtdb, `${YAPISAN_YOL}/${s}`)).catch(() => {});
  }
}

function butunHediyyeleriTemizle() {
  SekilUstu.temizleHamisi();
  BasUstu.temizleHamisi();
  KenarAlt.temizleHamisi();
  goruldu.clear();
}

function gonder(cfg, hedefOyuncu, opts = {}) {
  const alanUid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
  if (!alanUid) return Promise.resolve();
  const gonderenUid = opts.kimdenUid != null ? String(opts.kimdenUid) : menimUid();
  if (cfg.tip === 'opus' && alanUid === gonderenUid) return Promise.resolve();

  const say = opts.say || 1;
  const lokal = !!opts.yalnizLokal;
  let dayandi = false;

  for (let i = 0; i < say; i++) {
    const isheSal = () => {
      if (dayandi) return;

      if (cfg.zona === 'bas_ustu') {
        const paketId = yeniPaketId('b_');
        const ac = `bas_${alanUid}_${paketId}`;
        goruldu.add(ac);
        BasUstu.oynat(cfg, gonderenUid, alanUid);
        if (!lokal) {
          set(ref(rtdb, `${YAPISAN_YOL}/${alanUid}/basUstu`), {
            id: cfg.id, paketId, kimden: gonderenUid || '', vaxt: serverTimestamp()
          }).catch(() => {});
        }
        if (!lokal) {
          urekEmeliyyat(gonderenUid, alanUid, cfg.qiymet || 0, cfg.urekBonus || 0).then((ok) => {
            if (!ok) {
              dayandi = true;
              BasUstu.temizleUid(alanUid);
              remove(ref(rtdb, `${YAPISAN_YOL}/${alanUid}/basUstu`)).catch(() => {});
            }
          });
        }
      } else if (cfg.zona === 'kenar_alt') {
        const paketId = yeniPaketId('k_');
        const ac = `kenar_${alanUid}_${paketId}`;
        goruldu.add(ac);
        KenarAlt.oynat(cfg, gonderenUid, alanUid);
        if (!lokal) {
          set(ref(rtdb, `${YAPISAN_YOL}/${alanUid}/kenarAlt`), {
            id: cfg.id, paketId, kimden: gonderenUid || '', vaxt: serverTimestamp()
          }).catch(() => {});
        }
        if (!lokal) {
          urekEmeliyyat(gonderenUid, alanUid, cfg.qiymet || 0, cfg.urekBonus || 0).then((ok) => {
            if (!ok) {
              dayandi = true;
              KenarAlt.temizleUid(alanUid);
              remove(ref(rtdb, `${YAPISAN_YOL}/${alanUid}/kenarAlt`)).catch(() => {});
            }
          });
        }
      } else {
        const paketId = yeniPaketId('s_');
        const ac = `${alanUid}_${cfg.id}_${paketId}`;
        goruldu.add(ac);
        const p = SekilUstu.oynat(cfg, gonderenUid, alanUid) || {};
        if (!lokal) {
          set(ref(rtdb, `${YAPISAN_YOL}/${alanUid}/${cfg.id}/${paketId}`), {
            id: paketId, kimden: gonderenUid || '',
            sekil: p.sekil || 0, rx: p.rx, ry: p.ry, aci: p.aci,
            vaxt: serverTimestamp()
          }).catch(() => {});

          if (cfg.tip === 'opus') {
            setTimeout(() => {
              if (document.querySelector(`.yer.dolu[data-uid="${alanUid}"]`)) {
                rtTransaction(ref(rtdb, `${OPUS_YOL}/${alanUid}`), (v) => (Number(v) || 0) + 1, { applyLocally: false }).catch(() => {});
              }
            }, 4870);
          }
        }
      }
    };

    if (i === 0) isheSal();
    else setTimeout(isheSal, i * 240);
  }
  return Promise.resolve();
}

/* -------------------- Oturacaq İzləməsi (Yalnız masadan çıxanda təmizləmə) -------------------- */
onValue(ref(rtdb, OTUR_YOL), (snap) => {
  const oturacaqlar = snap.val() || {};
  const yeniOturmus = new Set();

  Object.values(oturacaqlar).forEach((o) => {
    if (o && o.uid) yeniOturmus.add(String(o.uid));
  });

  aktivOturmusUidler.forEach((uid) => {
    if (!yeniOturmus.has(uid)) {
      uidHediyyeleriniTemizle(uid, true);
    }
  });

  aktivOturmusUidler = yeniOturmus;
  oturacaqlarYuklendi = true;

  const me = menimUid();
  if (me && !onDisconnectQurulub) {
    onDisconnectQurulub = true;
    onDisconnect(ref(rtdb, `${YAPISAN_YOL}/${me}`)).remove().catch(() => {});
  }
});

/* -------------------- Canlı Dinləyici -------------------- */
let ilkOxuma = false;
onValue(ref(rtdb, YAPISAN_YOL), (snap) => {
  const data = snap.val() || {};
  const aktivBasUstu = new Set();
  const aktivKenarAlt = new Set();
  const nowMs = serverVaxt();

  Object.keys(data).forEach((uid) => {
    const sUid = String(uid);
    const uNode = data[uid] || {};

    if (oturacaqlarYuklendi && !aktivOturmusUidler.has(sUid)) {
      uidHediyyeleriniTemizle(sUid, true);
      return;
    }

    if (uNode.basUstu && uNode.basUstu.vaxt) {
      const b = uNode.basUstu;
      const cfg = KATALOG_MAP[b.id];
      const ac = `bas_${sUid}_${b.paketId || b.vaxt}`;
      aktivBasUstu.add(sUid);
      if (cfg && !goruldu.has(ac)) {
        goruldu.add(ac);
        const yas = Math.max(0, (nowMs - Number(b.vaxt)) / 1000);
        BasUstu.oynat(cfg, b.kimden, sUid, yas >= 5.2 ? { oturmus: true } : { baslangic: yas });
      }
    }

    if (uNode.kenarAlt && uNode.kenarAlt.vaxt) {
      const ka = uNode.kenarAlt;
      const cfg = KATALOG_MAP[ka.id];
      const ac = `kenar_${sUid}_${ka.paketId || ka.vaxt}`;
      aktivKenarAlt.add(sUid);
      if (cfg && !goruldu.has(ac)) {
        goruldu.add(ac);
        const yas = Math.max(0, (nowMs - Number(ka.vaxt)) / 1000);
        KenarAlt.oynat(cfg, ka.kimden, sUid, yas >= 5.2 ? { oturmus: true } : { baslangic: yas });
      }
    }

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
        const yas = Math.max(0, (nowMs - Number(g.vaxt)) / 1000);

        if (paketId !== sonId && yas > 30) {
          remove(ref(rtdb, `${YAPISAN_YOL}/${sUid}/${tip}/${paketId}`)).catch(() => {});
          return;
        }
        if (goruldu.has(ac)) return;
        goruldu.add(ac);

        if (ilkOxuma && yas < 6) {
          SekilUstu.solsun(sUid, { istisnaTip: tip, saniye: 3.0 });
        }
        SekilUstu.oynat(cfg, g.kimden, sUid, {
          sekil: g.sekil, rx: g.rx, ry: g.ry, aci: g.aci,
          oturmus: yas >= 5.5, baslangic: yas
        });
      });
    });
  });

  goruldu.forEach((ac) => {
    if (ac.startsWith('bas_')) {
      const uid = ac.split('_')[1];
      if (!aktivBasUstu.has(uid)) { goruldu.delete(ac); BasUstu.temizleUid(uid); }
    } else if (ac.startsWith('kenar_')) {
      const uid = ac.split('_')[1];
      if (!aktivKenarAlt.has(uid)) { goruldu.delete(ac); KenarAlt.temizleUid(uid); }
    }
  });
  ilkOxuma = true;
});

window.addEventListener('oyuncuYerDeyisdi', (e) => {
  if (e.detail && e.detail.uid && !e.detail.qorundu) {
    uidHediyyeleriniTemizle(e.detail.uid, true);
  }
});

window.addEventListener('beforeunload', () => {
  const me = menimUid();
  if (me) remove(ref(rtdb, `${YAPISAN_YOL}/${me}`)).catch(() => {});
  butunHediyyeleriTemizle();
});

window.HediyyeMuherrikTemizle = butunHediyyeleriTemizle;

/* ==================== PƏNCƏRƏYƏ QEYDİYYAT + ÖNCƏDƏN KEŞ ==================== */
function hamsiniQeydiyyatEt() {
  HEDIYYE_KATALOQ.forEach((cfg) => {
    if (cfg.sekil) sekilOlcu(cfg.sekil, () => {});
    if (cfg.ucanSekil && cfg.ucanSekil !== cfg.sekil) sekilOlcu(cfg.ucanSekil, () => {});
    if (cfg.bosSekil) sekilOlcu(cfg.bosSekil, () => {});

    const obyekt = {
      id: cfg.id,
      ad: cfg.ad,
      qiymet: cfg.qiymet,
      sira: cfg.sira,
      sekil: cfg.sekil,
      sekilUstu: cfg.zona === 'sekil_ustu',
      gonder: (oyuncu, opts) => gonder(cfg, oyuncu, opts)
    };
    window.HEDIYYELER = window.HEDIYYELER || {};
    window.HEDIYYELER[cfg.id] = obyekt;
    if (typeof window.HediyyeElaveEt === 'function') {
      window.HediyyeElaveEt(obyekt);
    } else {
      (window.HediyyelerBaza = window.HediyyelerBaza || []).push(obyekt);
    }
  });
}

if (typeof window.HediyyeElaveEt === 'function') {
  hamsiniQeydiyyatEt();
} else {
  hamsiniQeydiyyatEt();
  let cehd = 0;
  const iv = setInterval(() => {
    if (typeof window.HediyyeElaveEt === 'function') {
      HEDIYYE_KATALOQ.forEach((cfg) => window.HediyyeElaveEt(window.HEDIYYELER[cfg.id]));
      clearInterval(iv);
    } else if (++cehd > 50) clearInterval(iv);
  }, 200);
        }
