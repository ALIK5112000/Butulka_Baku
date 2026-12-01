/*
 * tac.js  -  "Tac" (Crown) hediyyesi
 * Qiymet: 3 ürək.  Video ölçülərindən birebir götürülüb (1080px en referansı).
 */
(function (global) {
  'use strict';

  var REF_W = 1080; // videonun en ölçüsü - bütün px dəyərləri buna görədir
  var AV_REF = 180; // avatarın 1080 en referansında eni (avatarın eni ölçülə bilməyəndə ehtiyat)

  var CONFIG = {
    id: 'tac',
    ad: 'Tac',
    qiymet: 3,                                   // pəncərədə ❤ 3
    sekil: 'images/hediyye/tac.png',
    sesUcus: 'sesler/tac_ucus.mp3',
    sesDusme: 'sesler/tac_dusme.mp3',

    // --- hədiyyə pəncərəsi (5 sütunlu grid, hüceyrə 216px) ---
    pencere: {
      huceyreEni: 216, huceyreHund: 280,
      ikonEni: 170, ikonHund: 156,               // ikon ölçüsü
      ikonTop: 8,                                // hüceyrənin üstündən məsafə
      urekOlcu: 48, qiymetFont: 46               // ❤ və rəqəm
    },

    // --- uçuş ---
    baslangicOfset: [-15, -14],                  // göndərənin avatar mərkəzindən
    bitisOfset: [-0.021, -0.018],
    uctuSesGecikme: 0.20,                        // uçuş səsi başlama (san)
    dusmeSesGecikme: 5.10,                       // düşmə səsi (san)
    ucusMuddeti: 4.95,                           // san  (3.75s -> 8.70s videoda)

    // --- oyunçuda qalma ---
    qalmaMuddeti: 0,                             // 0 = həmişə qalır (yeni tac gələnə / oyunçu çıxana qədər); >0 = san
    solmaMuddeti: 1.0,                           // sonra yavaş-yavaş itir (san)
    bitisOlcu: 0.469, bitisBucaq: -45,
    yelleme: 0, yellemePeriod: 2.4,              // yuxarı-aşağı yırğalanma (px, san). 0 = sabit durur

    // --- oyunçunu izləmə ---
    izle: { sicrayis: 1.0, suret: 16, muddet: 0.3 },
    yokGecikme: 1,                               // oyunçunun yeri tamam yoxdursa, tac bu qədər san sonra silinir

    // Butulka fırlananda ortadakı foto
    ortaSecici: ['.orta[data-uid="{uid}"] .foto', '.orta[data-uid="{uid}"]'],

    // --- ulduz izi ---
    iz: { saniyede: 30, omur: 1.2, min: 14, max: 34 },
    partlayis: { saniyede: 70, omur: 0.55, min: 30, max: 60, muddet: 0.75, yayilma: 40 },
    reng: ['#ffff4d', '#a8ffd0', '#ffc2d9', '#d6ff4d', '#7dffe0']
  };

  var KF = [
    [0.00, 0.0000, 104, -1.8],
    [0.25, 0.0921, 128, -5.8],
    [0.50, 0.1922, 129, -10.0],
    [0.75, 0.2795, 129, -13.8],
    [1.00, 0.3684, 129, -18.1],
    [1.25, 0.4460, 129, -21.3],
    [1.50, 0.5137, 130, -23.6],
    [1.75, 0.5817, 129, -26.7],
    [2.00, 0.6447, 130, -28.7],
    [2.25, 0.7054, 129, -31.8],
    [2.50, 0.7569, 129, -35.4],
    [2.75, 0.8037, 129, -38.2],
    [3.00, 0.8376, 129, -39.5],
    [3.25, 0.8758, 128, -40.8],
    [3.50, 0.9085, 126, -41.5],
    [3.75, 0.9366, 117, -42.1],
    [4.00, 0.9582, 111, -44.0],
    [4.25, 0.9757, 105, -45.0],
    [4.50, 0.9876, 102, -47.2],
    [4.75, 0.9952, 99, -45.6],
    [4.95, 1.0000, 98, -45]
  ];

  var img = null, imgHazir = false;
  var sesler = {};
  var canvas = null, ctx = null, dpr = 1, raf = 0;
  var aktiv = [];

  function yukle() {
    if (!img) {
      img = new Image();
      img.onload = function () { imgHazir = true; };
      img.src = CONFIG.sekil;
    }
    ['sesUcus', 'sesDusme'].forEach(function (k) {
      if (!sesler[k]) { sesler[k] = new Audio(CONFIG[k]); sesler[k].preload = 'auto'; }
    });
  }

  function ses(k) {
    try {
      var a = sesler[k]; if (!a) return;
      var c = a.cloneNode(); c.volume = 1; c.play().catch(function () {});
    } catch (e) {}
  }

  function rect(x) {
    if (!x) return { left: 0, top: 0, width: 0, height: 0 };
    if (x.getBoundingClientRect) return x.getBoundingClientRect();
    if (x.width != null) return x;
    return { left: x.x, top: x.y, width: 0, height: 0 };
  }

  function qurCanvas() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:9990';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    olcu();
    global.addEventListener('resize', olcu);
  }
  function olcu() {
    dpr = global.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  }

  function lerp(a, b, t) { return a + (b - a) * t; }

  function numune(t) {
    if (t <= KF[0][0]) return KF[0];
    for (var i = 1; i < KF.length; i++) {
      if (t <= KF[i][0]) {
        var a = KF[i - 1], b = KF[i], u = (t - a[0]) / (b[0] - a[0]);
        return [t, lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)];
      }
    }
    return KF[KF.length - 1];
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function ulduz(x, y, r, rot, rengi, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
    ctx.fillStyle = rengi;
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4, rr = (i % 2 === 0) ? r : r * 0.38;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function dogur(h, x, y, k, olc, omur, rangler, yay) {
    h.ulduzlar.push({
      x: x + rnd(-yay, yay), y: y + rnd(-yay, yay), t: 0, omur: omur * rnd(0.8, 1.15),
      r: rnd(olc.min, olc.max) * k * 0.5, rot: rnd(0, 6.28), sp: rnd(-2, 2),
      c: rangler[(Math.random() * rangler.length) | 0]
    });
  }

  function gonder(opt) {
    yukle(); qurCanvas();
    var C = CONFIG;
    var k = innerWidth / REF_W;
    var a = rect(opt.kimden), b = rect(opt.kime);
    var minAv = AV_REF * k * 0.65;
    var aw = b.width >= minAv ? b.width : AV_REF * k;
    var t0 = opt.baslangic || 0;
    if (opt.oturmus) t0 = C.ucusMuddeti + C.partlayis.muddet + 0.1;
    var h = {
      k: k,
      sx: a.left + a.width / 2 + C.baslangicOfset[0] * k,
      sy: a.top + a.height / 2 + C.baslangicOfset[1] * k,
      ex: b.left + C.bitisOfset[0] * aw,
      ey: b.top + C.bitisOfset[1] * aw,
      hedef: opt.kime, uid: opt.kimeUid, yok: 0, t: t0, ulduzlar: [], emitAcc: 0, burstAcc: 0,
      s1: t0 > C.uctuSesGecikme, s2: t0 > C.dusmeSesGecikme,
      fadeBaslat: null, olu: false, resolve: null,
      av: aw, px: null, py: null,
      kimeEl: null, snap: true
    };
    aktiv.forEach(function (o) {
      if ((h.uid != null ? o.uid === h.uid : o.hedef === h.hedef) && o.t >= C.ucusMuddeti && o.fadeBaslat == null) {
        o.fadeBaslat = o.t + 0.5;
      }
    });
    aktiv.push(h);
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(dongu); }
    return new Promise(function (res) { h.resolve = res; });
  }

  var last = 0;
  function dongu(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);

    for (var i = aktiv.length - 1; i >= 0; i--) {
      var h = aktiv[i]; h.t += dt;
      ciz(h, dt);
      if (h.olu) { aktiv.splice(i, 1); h.resolve && h.resolve(); }
    }
    if (aktiv.length) raf = requestAnimationFrame(dongu);
    else { raf = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  function ciz(h, dt) {
    var C = CONFIG, k = h.k, t = h.t, T = C.ucusMuddeti;
    var minAv = AV_REF * k * 0.65; // Hədiyyə ikonunun enini avatar eni sanmasın deyə minimum hədd

    var kimeEl = h.uid != null ? avatarGorunen(h.uid) : h.hedef;
    if (kimeEl && kimeEl.isConnected !== false) {
      if (h.kimeEl !== kimeEl) { h.kimeEl = kimeEl; h.snap = true; }
      var br = rect(kimeEl);
      if (br.width >= minAv || h.uid == null) {
        h.av = br.width >= minAv ? br.width : AV_REF * k;
        h.ex = br.left + C.bitisOfset[0] * h.av;
        h.ey = br.top + C.bitisOfset[1] * h.av;
        h.yok = 0;
      }
    } else if (h.uid != null) {
      if (yerTap(h.uid)) {
        h.yok = 0;
      } else {
        h.yok += dt;
        if (h.yok > C.yokGecikme) { h.olu = true; return; }
      }
    }

    if (!h.s1 && t >= C.uctuSesGecikme) { h.s1 = true; ses('sesUcus'); }
    if (!h.s2 && t >= C.dusmeSesGecikme) { h.s2 = true; ses('sesDusme'); }

    var x, y, w, rot, alpha = 1;
    var qeyd = t < T ? numune(t) : null;

    if (qeyd) {
      x = lerp(h.sx, h.ex, qeyd[1]); y = lerp(h.sy, h.ey, qeyd[1]);
      w = qeyd[2] * k * lerp(1, (C.bitisOlcu * h.av) / (KF[KF.length - 1][2] * k), qeyd[1]);
      rot = lerp(qeyd[3], C.bitisBucaq, qeyd[1] * qeyd[1]);
      h.emitAcc += dt * C.iz.saniyede;
      while (h.emitAcc >= 1) { h.emitAcc--; dogur(h, x, y, k, C.iz, C.iz.omur, C.reng, 2 * k); }
    } else {
      var q = t - T;
      var tx = h.ex, ty = h.ey + Math.sin(q * 6.2832 / C.yellemePeriod) * C.yelleme * k;

      if (h.px == null || h.snap) { h.px = tx; h.py = ty; h.tx = tx; h.ty = ty; h.gl = 0; h.snap = false; }
      if (Math.sqrt((tx - h.tx) * (tx - h.tx) + (ty - h.ty) * (ty - h.ty)) > C.izle.sicrayis * h.av) h.gl = C.izle.muddet;
      h.tx = tx; h.ty = ty;
      if (h.gl > 0) {
        h.gl -= dt;
        var f = 1 - Math.exp(-dt * C.izle.suret);
        h.px += (tx - h.px) * f; h.py += (ty - h.py) * f;
      } else {
        h.px = tx; h.py = ty;
      }
      x = h.px; y = h.py;

      w = C.bitisOlcu * h.av; rot = C.bitisBucaq;
      if (q < C.partlayis.muddet) {
        h.burstAcc += dt * C.partlayis.saniyede;
        while (h.burstAcc >= 1) {
          h.burstAcc--; dogur(h, x, y, k, C.partlayis, C.partlayis.omur, C.reng, C.partlayis.yayilma * k);
        }
      }
      var fb = h.fadeBaslat != null ? h.fadeBaslat : (C.qalmaMuddeti > 0 ? T + C.qalmaMuddeti : Infinity);
      if (t > fb) alpha = Math.max(0, 1 - (t - fb) / C.solmaMuddeti);
      if (alpha <= 0 && !h.ulduzlar.length) { h.olu = true; return; }
    }

    for (var i = h.ulduzlar.length - 1; i >= 0; i--) {
      var s = h.ulduzlar[i]; s.t += dt;
      if (s.t >= s.omur) { h.ulduzlar.splice(i, 1); continue; }
      var fs = 1 - s.t / s.omur;
      ulduz(s.x, s.y, s.r * Math.pow(fs, 0.8), s.rot + s.t * s.sp, s.c, Math.min(1, fs * 1.6));
    }

    if (imgHazir && alpha > 0) {
      var hh = w * img.height / img.width;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y); ctx.rotate(rot * Math.PI / 180);
      ctx.drawImage(img, -w / 2, -hh / 2, w, hh);
      ctx.restore();
    }
    if (!qeyd && alpha <= 0 && !h.ulduzlar.length) h.olu = true;
  }

  function temizle(hedef) {
    aktiv.forEach(function (h) {
      if (hedef == null || h.hedef === hedef) h.olu = true;
    });
  }

  function temizleUid(uid) {
    aktiv.forEach(function (h) {
      if (h.uid != null && String(h.uid) === String(uid)) h.olu = true;
    });
  }

  function pencereKarti(k) {
    k = k || 1;
    var P = CONFIG.pencere;
    var d = document.createElement('div');
    d.className = 'hediyye-kart hediyye-' + CONFIG.id;
    d.style.cssText = 'position:relative;display:flex;flex-direction:column;align-items:center;' +
      'width:' + P.huceyreEni * k + 'px;height:' + P.huceyreHund * k + 'px;box-sizing:border-box;' +
      'padding-top:' + P.ikonTop * k + 'px;cursor:pointer;';
    var im = document.createElement('img');
    im.src = CONFIG.sekil; im.alt = CONFIG.ad; im.draggable = false;
    im.style.cssText = 'width:' + P.ikonEni * k + 'px;height:' + P.ikonHund * k + 'px;object-fit:contain;';
    var q = document.createElement('div');
    q.style.cssText = 'margin-top:auto;margin-bottom:' + 12 * k + 'px;display:flex;align-items:center;' +
      'gap:' + 12 * k + 'px;font:700 ' + P.qiymetFont * k + 'px/1 Roboto,Arial,sans-serif;color:#000;';
    q.innerHTML = '<svg width="' + P.urekOlcu * k + '" height="' + P.urekOlcu * 0.9 * k +
      '" viewBox="0 0 24 22"><defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#f07a30"/><stop offset="1" stop-color="#d9501c"/></linearGradient></defs>' +
      '<path d="M12 21C5 15.5 1 12 1 7.2 1 4 3.4 1.5 6.5 1.5c2 0 4 1 5.5 3 1.5-2 3.500-3 5.500-3C20.600 1.500 23 4 23 7.200 23 12 19 15.500 12 21z" fill="url(#tg)"/></svg>' +
      '<span>' + CONFIG.qiymet + '</span>';
    d.appendChild(im); d.appendChild(q);
    d.addEventListener('click', function () {
      d.dispatchEvent(new CustomEvent('hediyye-sec', { bubbles: true, detail: { id: CONFIG.id, qiymet: CONFIG.qiymet } }));
    });
    return d;
  }

  var Tac = {
    config: CONFIG,
    gonder: gonder,
    temizle: temizle,
    temizleUid: temizleUid,
    pencereKarti: pencereKarti,
    yukle: yukle
  };

  global.Tac = Tac;
  global.HEDIYYELER = global.HEDIYYELER || {};
  global.HEDIYYELER[CONFIG.id] = Tac;

  function menimUid() {
    try {
      var c = JSON.parse(localStorage.getItem('currentUser'));
      return c && c.docId ? String(c.docId) : null;
    } catch (e) { return null; }
  }
  function yerTap(uid) {
    if (uid == null) return null;
    return document.querySelector('.yer.dolu[data-uid="' + String(uid).replace(/"/g, '') + '"]');
  }

  // DÜZƏLİŞ: .foto konteynerini prioritet götürür ki, içərisinə əlavə olunan gül/stiker <img>-lərini avatar sanmasın
  function avatarOf(el) {
    if (!el) return null;
    if (el.classList && el.classList.contains('foto')) return el;
    return el.querySelector('.foto') || el;
  }

  function gorunur(el) {
    if (!el || el.isConnected === false) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return false;
    var op = 1, p = el, n = 0;
    while (p && n++ < 8) {
      var cs = global.getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      var o = parseFloat(cs.opacity);
      if (!isNaN(o)) op *= o;
      if (op < 0.05) return false;
      p = p.parentElement;
    }
    return true;
  }

  function sekilUrl(el) {
    if (!el) return '';
    if (el.tagName === 'IMG') return el.currentSrc || el.src || '';
    var b = (el.style && el.style.backgroundImage) || global.getComputedStyle(el).backgroundImage || '';
    var m = /url\((['"]?)(.*?)\1\)/.exec(b);
    return m ? m[2] : '';
  }
  function eyniSekil(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length < 8 || b.length < 8) return false;
    return a.slice(-b.length) === b || b.slice(-a.length) === a;
  }

  function ortaSekildenTap(uid) {
    var yer = yerTap(uid);
    if (!yer) return null;
    var yerSekil = sekilUrl(yer.querySelector('.foto'));
    if (!yerSekil) return null;
    var list = document.querySelectorAll('#masa .orta');
    for (var j = list.length - 1; j >= 0; j--) {
      var av = avatarOf(list[j]);
      if (gorunur(av) && eyniSekil(sekilUrl(av), yerSekil)) return av;
    }
    return null;
  }

  function avatarGorunen(uid) {
    if (uid == null) return null;
    var s = String(uid).replace(/"/g, '');
    var i, av, list;

    for (i = 0; i < CONFIG.ortaSecici.length; i++) {
      list = document.querySelectorAll(CONFIG.ortaSecici[i].replace(/\{uid\}/g, s));
      for (var j = list.length - 1; j >= 0; j--) {
        av = avatarOf(list[j]);
        if (gorunur(av)) return av;
      }
    }

    av = ortaSekildenTap(s);
    if (av) return av;

    var secilen = null;
    list = document.querySelectorAll('.yer[data-uid="' + s + '"]');
    for (i = 0; i < list.length; i++) {
      av = avatarOf(list[i]);
      if (gorunur(av)) secilen = av;
    }
    return secilen;
  }

  function avatarUid(uid) {
    return avatarGorunen(uid) || avatarOf(yerTap(uid));
  }

  // ---------------- Firebase: tacı masadakı hamıya göstər ----------------
  var db = null;
  var serverOfset = 0;
  var goruldu = {};

  function serverVaxt() { return Date.now() + serverOfset; }

  function yaz(alanUid, gonderenUid, vaxt) {
    goruldu[String(alanUid)] = vaxt;
    if (!db) return;
    db.set(db.ref(db.rtdb, db.yol + '/' + alanUid + '/tac'), { kimden: gonderenUid || '', vaxt: vaxt })
      .catch(function (e) { console.warn('Tac: bazaya yazılmadı', e); });
  }

  function goster(uid, kimdenUid, vaxt, deneme) {
    deneme = deneme || 0;
    var kime = avatarUid(uid);
    if (!kime) {
      if (deneme < 20) setTimeout(function () { goster(uid, kimdenUid, vaxt, deneme + 1); }, 300);
      return;
    }
    if (goruldu[String(uid)] !== vaxt) return;
    var yas = Math.max(0, (serverVaxt() - vaxt) / 1000);
    var kimden = avatarUid(kimdenUid) ||
      { left: innerWidth / 2, top: innerHeight * 0.6, width: 0, height: 0 };
    var opt = { kimden: kimden, kime: kime, kimeUid: uid };
    if (yas >= CONFIG.ucusMuddeti + 0.5) opt.oturmus = true;
    else opt.baslangic = yas;
    gonder(opt);
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      Object.keys(data).forEach(function (uid) {
        var t = data[uid] && data[uid].tac;
        if (!t || !t.vaxt) return;
        if (goruldu[uid] === t.vaxt) return;
        goruldu[uid] = t.vaxt;
        goster(uid, t.kimden, t.vaxt, 0);
      });
      Object.keys(goruldu).forEach(function (uid) {
        if (!(data[uid] && data[uid].tac)) {
          delete goruldu[uid];
          temizleUid(uid);
        }
      });
    });
  }

  Promise.all([
    import('../../core/firebase.js'),
    import('../../core/config.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js')
  ]).then(function (m) {
    db = {
      rtdb: m[0].rtdb,
      ref: m[2].ref,
      set: m[2].set,
      onValue: m[2].onValue,
      yol: 'masalar/' + m[1].MASA_NOMRESI + '/hediyyeYapisan'
    };
    dinle();
  }).catch(function (e) {
    console.warn('Tac: Firebase sinxronu qoşulmadı (yalnız öz ekranında görünəcək)', e);
  });

  function hediyyeGonder(oyuncu, opts) {
    var say = (opts && opts.say) || 1;
    var kimeUid = oyuncu && oyuncu.uid;
    var kime = avatarUid(kimeUid);
    if (!kime) { console.warn('Tac: alan oyunçunun yeri tapılmadı', oyuncu); return; }
    var gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();
    var kimden = avatarUid(gonderenUid) ||
      { left: innerWidth / 2, top: innerHeight * 0.6, width: 0, height: 0 };
    for (var i = 0; i < say; i++) {
      (function (n) {
        setTimeout(function () {
          var vaxt = serverVaxt();
          gonder({ kimden: kimden, kime: kime, kimeUid: kimeUid });
          if (!(opts && opts.yalnizLokal)) yaz(kimeUid, gonderenUid, vaxt);
        }, n * 600);
      })(i);
    }
  }

  Tac.uidGonder = function (kimdenUid, kimeUid, say) {
    hediyyeGonder({ uid: kimeUid }, { kimdenUid: kimdenUid, say: say || 1, yalnizLokal: true });
  };

  var qeyd = {
    id: CONFIG.id,
    ad: CONFIG.ad,
    sira: 6,
    sekil: CONFIG.sekil,
    qiymet: CONFIG.qiymet,
    gonder: hediyyeGonder
  };
  yukle();
  if (typeof global.HediyyeElaveEt === 'function') global.HediyyeElaveEt(qeyd);
  else (global.HediyyelerBaza = global.HediyyelerBaza || []).push(qeyd);
})(typeof window !== 'undefined' ? window : this);
