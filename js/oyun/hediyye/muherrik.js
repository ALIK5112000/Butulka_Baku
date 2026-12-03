// js/oyun/hediyye/muherrik.js
import './kataloq.js';

(function () {
  'use strict';

  const ZONA_AYARLARI = {
    papaqlar: {
      sabitX: 0.20, sabitY: 0.14, // Sol yuxarı künc
      defaultOlcu: 0.46,
      ucusSaniye: 4.5,
      kalmaSaniye: 18,
      omurSaniye: 45,
      tekQalsin: true // Yeni papaq/tac gələndə köhnəsi solur
    },
    ickiler: {
      sabitX: 0.82, sabitY: 0.84, // Sağ aşağı künc
      defaultOlcu: 0.42,
      ucusSaniye: 4.5,
      kalmaSaniye: 18,
      omurSaniye: 45,
      tekQalsin: true // Yeni içki gələndə köhnəsi solur
    },
    sekil_ustu: {
      minX: 0.20, maxX: 0.80,
      minY: 0.20, maxY: 0.80,
      defaultOlcu: 0.35,
      ucusSaniye: 4.9,
      kalmaSaniye: 12,
      omurSaniye: 30,
      tekQalsin: false // 12 san sonra sonuncusu qalır
    }
  };

  let db = null;
  let serverOfset = 0;
  const goruldu = {};
  const qonmuslar = [];
  let izleRaf = 0;
  const gozleyenYazilar = [];
  const solmaPlanlari = {};
  let ilkBazaOxundu = false;
  let atilmaSayi = 0;

  function serverVaxt() { return Date.now() + serverOfset; }
  function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function sesCal(src) {
    if (!src) return;
    try {
      const a = new Audio(src);
      a.volume = 1;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }

  function menimUid() {
    try {
      const c = JSON.parse(localStorage.getItem('currentUser'));
      return c && c.docId ? String(c.docId) : null;
    } catch (e) { return null; }
  }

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
      const cs = window.getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
      p = p.parentElement;
    }
    return true;
  }

  function sekilUrl(el) {
    if (!el) return '';
    if (el.tagName === 'IMG') return el.currentSrc || el.src || '';
    const b = (el.style && el.style.backgroundImage) || window.getComputedStyle(el).backgroundImage || '';
    const m = /url\((['"]?)(.*?)\1\)/.exec(b);
    return m ? m[2] : '';
  }

  function eyniSekil(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length < 8 || b.length < 8) return false;
    return a.slice(-b.length) === b || b.slice(-a.length) === a;
  }

  function avatarTap(uid) {
    if (!uid) return null;
    const s = String(uid).replace(/"/g, '');

    const ortaList = document.querySelectorAll('.orta[data-uid="' + s + '"]');
    for (let i = ortaList.length - 1; i >= 0; i--) {
      const ofoto = fotoOf(ortaList[i]);
      if (gorunur(ofoto)) return ofoto;
    }

    const yerEl = document.querySelector('.yer.dolu[data-uid="' + s + '"]');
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

    const yerList = document.querySelectorAll('.yer[data-uid="' + s + '"]');
    for (let k = yerList.length - 1; k >= 0; k--) {
      const yf = fotoOf(yerList[k]);
      if (gorunur(yf)) return yf;
    }

    return yerEl ? fotoOf(yerEl) : null;
  }

  function merkez(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, r: r };
  }

  function izleDongu() {
    for (let i = qonmuslar.length - 1; i >= 0; i--) {
      const item = qonmuslar[i];
      if (!item.el || !item.el.isConnected) {
        qonmuslar.splice(i, 1);
        continue;
      }
      const hedefEl = avatarTap(item.uid);
      if (!hedefEl || !gorunur(hedefEl)) {
        item.el.style.visibility = 'hidden';
        continue;
      }
      const r = hedefEl.getBoundingClientRect();
      const son = r.width * item.olcu * 0.92;
      item.el.style.visibility = 'visible';
      item.el.style.width = son + 'px';
      item.el.style.height = son + 'px';
      item.el.style.left = (r.left + r.width * item.rx) + 'px';
      item.el.style.top = (r.top + r.height * item.ry) + 'px';
    }
    if (qonmuslar.length > 0) {
      izleRaf = requestAnimationFrame(izleDongu);
    } else {
      izleRaf = 0;
    }
  }

  function izlemeyeElaveEt(el, uid, rx, ry, olcu) {
    qonmuslar.push({ el, uid: String(uid), rx, ry, olcu });
    if (!izleRaf) izleRaf = requestAnimationFrame(izleDongu);
  }

  function tekSoldur(el, saniye) {
    if (!el || el.__solur) return;
    el.__solur = true;
    saniye = saniye || 1.8;
    el.style.opacity = '1';
    el.style.transition = 'opacity ' + saniye + 's linear';
    void el.offsetWidth;
    requestAnimationFrame(() => { el.style.opacity = '0'; });
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, saniye * 1000 + 80);
  }

  // Yalnız eyni zonadakı hədiyyələri soldurur (papaq içkiyə toxunmur)
  function zonaSolsun(uid, zona, saniye, sonuSaxla) {
    if (!uid) return;
    const s = String(uid);
    const planAcar = s + '_' + zona;
    if (solmaPlanlari[planAcar]) { clearTimeout(solmaPlanlari[planAcar]); delete solmaPlanlari[planAcar]; }

    const list = document.querySelectorAll(`[data-kat-uid="${s}"][data-kat-zona="${zona}"]`);
    const aktiv = [];
    for (let i = 0; i < list.length; i++) {
      if (!list[i].__solur && !list[i].__solacaq) aktiv.push(list[i]);
    }
    aktiv.sort((a, b) => (a.__no || 0) - (b.__no || 0));
    if (sonuSaxla && aktiv.length) aktiv.pop();
    if (!aktiv.length) return;

    aktiv.forEach((el, idx) => {
      if (el.dataset.ucur === '1') {
        el.__solacaq = true;
      } else {
        setTimeout(() => tekSoldur(el, saniye || 1.8), idx * 150);
      }
    });
  }

  function solmaPlanla(uid, zona, kalmaSaniye) {
    const s = String(uid);
    const planAcar = s + '_' + zona;
    if (solmaPlanlari[planAcar]) clearTimeout(solmaPlanlari[planAcar]);
    solmaPlanlari[planAcar] = setTimeout(() => {
      delete solmaPlanlari[planAcar];
      zonaSolsun(s, zona, 1.8, true);
    }, kalmaSaniye * 1000);
  }

  function hediyyeUcur(cfg, gonderen, alan, opts) {
    return new Promise((resolve) => {
      opts = opts || {};
      const zAyar = ZONA_AYARLARI[cfg.zona] || ZONA_AYARLARI.sekil_ustu;
      const alanUid = (typeof alan === 'string') ? alan : null;
      let alanSon = (typeof alan === 'string') ? avatarTap(alan) : fotoOf(alan);
      const gonderenEl = (typeof gonderen === 'string') ? avatarTap(gonderen) : fotoOf(gonderen);

      if (!alanSon) return resolve();

      const no = ++atilmaSayi;
      const g = gonderenEl ? merkez(gonderenEl) : { x: innerWidth / 2, y: innerHeight * 0.65, w: 60, h: 60 };

      function alanHazirki() {
        if (alanUid) {
          const t = avatarTap(alanUid);
          if (t) alanSon = t;
        }
        return alanSon;
      }

      const a0 = merkez(alanSon);
      const olcu = cfg.olcu || zAyar.defaultOlcu;
      const boyuk = (a0.w || 80) * olcu;

      // Koordinat: papaq və içki sabit küncə, şəkil-üstü isə mərkəz ətrafına
      const rx = (opts.rx != null) ? opts.rx : (zAyar.sabitX != null ? zAyar.sabitX : rnd(zAyar.minX, zAyar.maxX));
      const ry = (opts.ry != null) ? opts.ry : (zAyar.sabitY != null ? zAyar.sabitY : rnd(zAyar.minY, zAyar.maxY));

      function hedef() {
        const a = merkez(alanHazirki());
        return { x: a.r.left + a.w * rx, y: a.r.top + a.h * ry, a };
      }

      // Papaq və içkilər üst-üstə qalaqlanmasın deyə eyni zonadakı köhnəni soldur
      if (alanUid && zAyar.tekQalsin && !opts.oturmus) {
        zonaSolsun(alanUid, cfg.zona, 1.0, false);
      }

      function qon(sessiz, evvelkiSolur) {
        const h = hedef();
        const son = (h.a.w || 80) * olcu * 0.92;
        const yer = document.createElement('img');
        yer.__no = no;
        if (alanUid) {
          yer.setAttribute('data-kat-uid', alanUid);
          yer.setAttribute('data-kat-zona', cfg.zona);
          if (cfg.zona === 'sekil_ustu') yer.setAttribute('data-yapisan-uid', alanUid);
        }
        yer.src = cfg.sekil;
        yer.alt = '';
        yer.draggable = false;
        // Papaq və içki şəklin üstündə daha yuxarı z-index-də dursun
        const zIdx = cfg.zona === 'sekil_ustu' ? 45 : 48;
        yer.style.cssText =
          `position:fixed;pointer-events:none;z-index:${zIdx};object-fit:contain;` +
          `width:${son}px;height:${son}px;left:${h.x}px;top:${h.y}px;` +
          `transform:translate(-50%,-50%);opacity:1;`;
        document.body.appendChild(yer);

        if (alanUid) {
          izlemeyeElaveEt(yer, alanUid, rx, ry, olcu);
          if (evvelkiSolur) {
            tekSoldur(yer, 2.5);
          } else {
            solmaPlanla(alanUid, cfg.zona, zAyar.kalmaSaniye);
          }
        }
        if (!sessiz) sesCal(cfg.sesDus);
        resolve();
      }

      if (opts.oturmus) {
        qon(true, false);
        return;
      }

      const img = document.createElement('img');
      img.__no = no;
      img.dataset.ucur = '1';
      if (alanUid) {
        img.setAttribute('data-kat-uid', alanUid);
        img.setAttribute('data-kat-zona', cfg.zona);
      }
      img.src = cfg.sekil;
      img.alt = '';
      img.draggable = false;
      img.style.cssText =
        `position:fixed;left:0;top:0;z-index:99999;pointer-events:none;` +
        `width:${boyuk}px;height:${boyuk}px;object-fit:contain;` +
        `will-change:transform;opacity:1;transform:translate(${g.x - boyuk / 2}px,${g.y - boyuk / 2}px);`;
      document.body.appendChild(img);

      sesCal(cfg.sesAt);

      let t0 = null;
      const dur = (cfg.ucusSaniye || zAyar.ucusSaniye) * 1000;
      const baslangicMs = (opts.baslangic || 0) * 1000;

      function kadr(ts) {
        if (t0 === null) t0 = ts - baslangicMs;
        const ms = ts - t0;
        const p = clamp(ms / dur, 0, 1);
        const e = easeOutQuad(p);
        const h = hedef();

        const cx = g.x + (h.x - g.x) * e;
        const cy = g.y + (h.y - g.y) * e;
        const scale = 1 - 0.08 * clamp((p - 0.65) / 0.35, 0, 1);

        img.style.transform = `translate(${cx - boyuk / 2}px,${cy - boyuk / 2}px) scale(${scale})`;

        if (p < 1) {
          requestAnimationFrame(kadr);
        } else {
          const solurmu = !!img.__solacaq;
          if (img.parentNode) img.parentNode.removeChild(img);
          qon(false, solurmu);
        }
      }
      requestAnimationFrame(kadr);
    });
  }

  // ---------------- Firebase Sinxronizasiya ----------------
  function yaz(hediyyeId, alanUid, gonderenUid, p, paketId) {
    const uidStr = String(alanUid);
    goruldu[uidStr + '_' + hediyyeId + '_' + paketId] = true;

    if (!db) {
      gozleyenYazilar.push({ hediyyeId, alanUid: uidStr, gonderenUid, p, paketId });
      return;
    }

    const itemRef = db.ref(db.rtdb, `${db.yol}/${uidStr}/${hediyyeId}/${paketId}`);
    db.set(itemRef, {
      id: paketId,
      kimden: gonderenUid ? String(gonderenUid) : '',
      rx: p.rx,
      ry: p.ry,
      vaxt: db.serverTimestamp()
    }).catch((e) => console.warn('Hədiyyə bazaya yazılmadı:', e));
  }

  function bazadanGoster(cfg, uid, paketId, g, deneme, son) {
    deneme = deneme || 0;
    const uidStr = String(uid);
    const kime = avatarTap(uidStr);
    if (!kime) {
      if (deneme < 25) setTimeout(() => bazadanGoster(cfg, uidStr, paketId, g, deneme + 1, son), 300);
      return;
    }

    const zAyar = ZONA_AYARLARI[cfg.zona] || ZONA_AYARLARI.sekil_ustu;
    const yas = typeof g.vaxt === 'number' ? Math.max(0, (serverVaxt() - g.vaxt) / 1000) : 0;
    if (yas >= zAyar.omurSaniye && !son) return;

    const opt = { rx: g.rx, ry: g.ry };
    if (son && yas >= zAyar.omurSaniye) opt.oturmus = true;
    else if (yas >= zAyar.ucusSaniye + 0.5) opt.oturmus = true;
    else opt.baslangic = yas;

    hediyyeUcur(cfg, g.kimden || uidStr, uidStr, opt);
  }

  function dinle(kataloqMap) {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), (s) => { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), (snap) => {
      const data = snap.val() || {};

      Object.keys(data).forEach((uid) => {
        const uNode = data[uid] || {};

        Object.keys(uNode).forEach((hediyyeId) => {
          const cfg = kataloqMap[hediyyeId];
          if (!cfg) return; // köhnə ayrıca fayllara (gul, opus, pomidor) toxunmur

          const node = uNode[hediyyeId];
          if (!node || typeof node !== 'object') return;

          const zAyar = ZONA_AYARLARI[cfg.zona] || ZONA_AYARLARI.sekil_ustu;
          const paketIdler = Object.keys(node).sort();
          const sonId = paketIdler[paketIdler.length - 1];

          paketIdler.forEach((paketId) => {
            const g = node[paketId];
            if (!g || !g.vaxt) return;
            const acar = `${uid}_${hediyyeId}_${paketId}`;

            if (paketId !== sonId && typeof g.vaxt === 'number' &&
                (serverVaxt() - g.vaxt) / 1000 > zAyar.omurSaniye) {
              db.remove(db.ref(db.rtdb, `${db.yol}/${uid}/${hediyyeId}/${paketId}`)).catch(() => {});
              return;
            }

            if (goruldu[acar]) return;
            goruldu[acar] = true;
            bazadanGoster(cfg, uid, paketId, g, 0, paketId === sonId);
          });
        });
      });

      ilkBazaOxundu = true;
    });
  }

  // ---------------- Kataloqdakı Bütün Hədiyyələri Oyuna Qeyd Et ----------------
  function baslat() {
    const siyahi = window.HEDIYYE_KATALOQ || [];
    const kataloqMap = {};

    siyahi.forEach((cfg) => {
      kataloqMap[cfg.id] = cfg;
      const im = new Image();
      im.src = cfg.sekil;

      const zAyar = ZONA_AYARLARI[cfg.zona] || ZONA_AYARLARI.sekil_ustu;

      cfg.sekilUstu = (cfg.zona === 'sekil_ustu');
      cfg.gonder = function (hedefOyuncu, opts) {
        const uid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
        if (!uid) return Promise.resolve();
        const say = (opts && opts.say) || 1;
        const gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();

        for (let i = 0; i < say; i++) {
          setTimeout(() => {
            const p = {
              rx: zAyar.sabitX != null ? zAyar.sabitX : rnd(zAyar.minX, zAyar.maxX),
              ry: zAyar.sabitY != null ? zAyar.sabitY : rnd(zAyar.minY, zAyar.maxY)
            };
            const paketId = `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
            if (!(opts && opts.yalnizLokal)) yaz(cfg.id, uid, gonderenUid, p, paketId);
            hediyyeUcur(cfg, gonderenUid || uid, uid, p);
          }, i * 400);
        }
        return Promise.resolve();
      };

      if (typeof window.HediyyeElaveEt === 'function') {
        window.HediyyeElaveEt(cfg);
      }
    });

    Promise.all([
      import('../../core/firebase.js'),
      import('../../core/config.js'),
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js')
    ]).then((m) => {
      db = {
        rtdb: m[0].rtdb,
        ref: m[2].ref,
        set: m[2].set,
        remove: m[2].remove,
        onValue: m[2].onValue,
        serverTimestamp: m[2].serverTimestamp,
        yol: `masalar/${m[1].MASA_NOMRESI}/hediyyeYapisan`
      };
      dinle(kataloqMap);

      while (gozleyenYazilar.length > 0) {
        const item = gozleyenYazilar.shift();
        yaz(item.hediyyeId, item.alanUid, item.gonderenUid, item.p, item.paketId);
      }
    }).catch((e) => console.warn('Mühərrik Firebase xətası:', e));
  }

  baslat();
})();
