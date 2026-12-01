/* gul.js — "Gül" hədiyyəsi
   • Masadakı bütün oyunçulara Firebase ilə canlı görünür
   • Oyunçu ortaya (.orta) çıxanda da, yerinə qayıdanda da gül onun fotosunu izləyir
   • Oyunçu yer dəyişəndə və ya masadan çıxanda hamıda silinir
   • Opus və ya pomidor atılanda gül tədricən solur */
(function () {
  'use strict';

  var GUL = {
    id: 'gul',
    ad: 'Gül',
    baha: 1,
    qiymet: 1,
    sira: 5,
    sekil: 'images/hediyye/gul.png',
    sekiller: [
      'images/hediyye/gul.png',
      'images/hediyye/gul_qirmizi.png',
      'images/hediyye/gul_romashka.png'
    ],
    sesAt: 'sesler/gul.mp3',
    sesDus: 'sesler/gul_dusme.mp3',

    uçuşSaniye: 4.9,
    olcu: 0.345,
    sonOlcuCarpani: 0.90,
    kicilmeBaslama: 3.2,
    kicilmeBitme: 4.5,

    yerMinX: 0.18, yerMaxX: 0.82,
    yerMinY: 0.18, yerMaxY: 0.82,

    kohneSolmaSaniye: 1.2,
    digerSolmaSaniye: 3.5,
    solduranlar: ['opus', 'pomidor']
  };

  var songul = -1;
  var db = null;
  var serverOfset = 0;
  var goruldu = {};       // alanUid -> vaxt
  var qonmuslar = [];     // ekranda qonmuş gülləri canlı izləmək üçün siyahı
  var izleRaf = 0;

  function serverVaxt() { return Date.now() + serverOfset; }
  function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function tesaduficiIndex() {
    var n = GUL.sekiller.length, i;
    if (n === 1) return 0;
    do { i = Math.floor(Math.random() * n); } while (i === songul);
    songul = i;
    return i;
  }
  GUL.sekiller.forEach(function (s) { var im = new Image(); im.src = s; });

  function sesCal(src) {
    try {
      var a = new Audio(src);
      a.volume = 1;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function menimUid() {
    try {
      var c = JSON.parse(localStorage.getItem('currentUser'));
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
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return false;
    var p = el, n = 0;
    while (p && n++ < 8) {
      var cs = window.getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
      p = p.parentElement;
    }
    return true;
  }

  function sekilUrl(el) {
    if (!el) return '';
    if (el.tagName === 'IMG') return el.currentSrc || el.src || '';
    var b = (el.style && el.style.backgroundImage) || window.getComputedStyle(el).backgroundImage || '';
    var m = /url\((['"]?)(.*?)\1\)/.exec(b);
    return m ? m[2] : '';
  }

  function eyniSekil(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length < 8 || b.length < 8) return false;
    return a.slice(-b.length) === b || b.slice(-a.length) === a;
  }

  // Oyunçunun İNDİKİ görünən fotosu: ortaya (.orta) çıxıbsa ortadakı foto, yoxsa öz yerindəki .foto
  function avatarTap(uid) {
    if (!uid) return null;
    var s = String(uid).replace(/"/g, '');

    // 1) Ortada data-uid ilə olan oyunçu
    var ortaList = document.querySelectorAll('.orta[data-uid="' + s + '"]');
    for (var i = ortaList.length - 1; i >= 0; i--) {
      var ofoto = fotoOf(ortaList[i]);
      if (gorunur(ofoto)) return ofoto;
    }

    // 2) Ortada data-uid yoxdursa, şəklinə görə .orta içindən tap
    var yerEl = document.querySelector('.yer.dolu[data-uid="' + s + '"]');
    if (yerEl) {
      var yerSekil = sekilUrl(fotoOf(yerEl));
      if (yerSekil) {
        var butunOrta = document.querySelectorAll('#masa .orta');
        for (var j = butunOrta.length - 1; j >= 0; j--) {
          var mf = fotoOf(butunOrta[j]);
          if (gorunur(mf) && eyniSekil(sekilUrl(mf), yerSekil)) return mf;
        }
      }
    }

    // 3) Öz oturduğu yerin .foto elementi
    var yerList = document.querySelectorAll('.yer[data-uid="' + s + '"]');
    for (var k = yerList.length - 1; k >= 0; k--) {
      var yf = fotoOf(yerList[k]);
      if (gorunur(yf)) return yf;
    }

    return yerEl ? fotoOf(yerEl) : null;
  }

  function merkez(el) {
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, r: r };
  }

  // Qonmuş gülləri oyunçu ortaya çıxanda / yerinə qayıdanda canlı izlət
  function izleDongu() {
    for (var i = qonmuslar.length - 1; i >= 0; i--) {
      var item = qonmuslar[i];
      if (!item.el || !item.el.isConnected) {
        qonmuslar.splice(i, 1);
        continue;
      }
      var hedefEl = avatarTap(item.uid);
      if (!hedefEl || !gorunur(hedefEl)) {
        item.el.style.visibility = 'hidden';
        continue;
      }
      var r = hedefEl.getBoundingClientRect();
      var son = r.width * GUL.olcu * GUL.sonOlcuCarpani;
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

  function izlemeyeElaveEt(el, uid, rx, ry) {
    qonmuslar.push({ el: el, uid: String(uid), rx: rx, ry: ry });
    if (!izleRaf) izleRaf = requestAnimationFrame(izleDongu);
  }

  function gulSolsun(uid, saniye) {
    if (!uid) return;
    var s = String(uid);
    var list = document.querySelectorAll('.hediyye-gul-qonmus[data-gul-uid="' + s + '"]');
    for (var i = 0; i < list.length; i++) {
      (function (el) {
        if (el.__solur) return;
        el.__solur = true;
        el.style.transition = 'opacity ' + saniye + 's linear';
        el.style.opacity = '0';
        setTimeout(function () {
          if (el.parentNode) el.parentNode.removeChild(el);
        }, saniye * 1000 + 60);
      })(list[i]);
    }
  }

  function gulSilDerhal(uid) {
    if (!uid) return;
    var s = String(uid);
    var list = document.querySelectorAll('.hediyye-gul-qonmus[data-gul-uid="' + s + '"]');
    for (var i = 0; i < list.length; i++) {
      if (list[i].parentNode) list[i].parentNode.removeChild(list[i]);
    }
  }

  function gulGonder(gonderen, alan, opts) {
    return new Promise(function (resolve) {
      opts = opts || {};
      var alanUid = (typeof alan === 'string') ? alan : null;
      var alanSon = (typeof alan === 'string') ? avatarTap(alan) : fotoOf(alan);
      var gonderenEl = (typeof gonderen === 'string') ? avatarTap(gonderen) : fotoOf(gonderen);

      if (!alanSon) return resolve();

      var g = gonderenEl
        ? merkez(gonderenEl)
        : { x: innerWidth / 2, y: innerHeight * 0.65, w: 60, h: 60 };

      function alanHazirki() {
        if (alanUid) {
          var t = avatarTap(alanUid);
          if (t) alanSon = t;
        }
        return alanSon;
      }

      var a0 = merkez(alanSon);
      var sekilIdx = (opts.sekil != null) ? opts.sekil : tesaduficiIndex();
      var sekil = GUL.sekiller[sekilIdx] || GUL.sekil;
      var boyuk = (a0.w || 80) * GUL.olcu;
      var rx = (opts.rx != null) ? opts.rx : rnd(GUL.yerMinX, GUL.yerMaxX);
      var ry = (opts.ry != null) ? opts.ry : rnd(GUL.yerMinY, GUL.yerMaxY);

      function hedef() {
        var a = merkez(alanHazirki());
        return { x: a.r.left + a.w * rx, y: a.r.top + a.h * ry, a: a };
      }

      function qon(sessiz) {
        var h = hedef();
        if (alanUid) gulSolsun(alanUid, GUL.kohneSolmaSaniye);

        var son = (h.a.w || 80) * GUL.olcu * GUL.sonOlcuCarpani;
        var yer = document.createElement('img');
        yer.className = 'hediyye-gul-qonmus';
        if (alanUid) yer.setAttribute('data-gul-uid', alanUid);
        yer.src = sekil;
        yer.alt = '';
        yer.draggable = false;
        yer.style.cssText =
          'position:fixed;pointer-events:none;z-index:45;object-fit:contain;' +
          'width:' + son + 'px;height:' + son + 'px;' +
          'left:' + h.x + 'px;top:' + h.y + 'px;' +
          'transform:translate(-50%,-50%);';
        document.body.appendChild(yer);

        if (alanUid) izlemeyeElaveEt(yer, alanUid, rx, ry);
        if (!sessiz) sesCal(GUL.sesDus);
        resolve();
      }

      // Köhnə güldürsə (otağa təzə girəndə) uçuşsuz birbaşa yerləşdir
      if (opts.oturmus) {
        qon(true);
        return;
      }

      var img = document.createElement('img');
      img.src = sekil;
      img.alt = '';
      img.draggable = false;
      img.style.cssText =
        'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;' +
        'width:' + boyuk + 'px;height:' + boyuk + 'px;object-fit:contain;' +
        'will-change:transform;transform:translate(' + (g.x - boyuk / 2) + 'px,' + (g.y - boyuk / 2) + 'px);';
      document.body.appendChild(img);

      sesCal(GUL.sesAt);

      var t0 = null;
      var dur = GUL.uçuşSaniye * 1000;
      var baslangicMs = (opts.baslangic || 0) * 1000;

      function kadr(ts) {
        if (t0 === null) t0 = ts - baslangicMs;
        var ms = ts - t0;
        var p = clamp(ms / dur, 0, 1);
        var e = easeOutQuad(p);
        var h = hedef();

        var cx = g.x + (h.x - g.x) * e;
        var cy = g.y + (h.y - g.y) * e;

        var s = ms / 1000;
        var k = clamp((s - GUL.kicilmeBaslama) / (GUL.kicilmeBitme - GUL.kicilmeBaslama), 0, 1);
        var scale = 1 - (1 - GUL.sonOlcuCarpani) * k;

        img.style.transform =
          'translate(' + (cx - boyuk / 2) + 'px,' + (cy - boyuk / 2) + 'px) scale(' + scale + ')';

        if (p < 1) {
          requestAnimationFrame(kadr);
        } else {
          if (img.parentNode) img.parentNode.removeChild(img);
          qon(false);
        }
      }

      requestAnimationFrame(kadr);
    });
  }

  // ---------------- Firebase: masadakı hamıya göstər ----------------
  function yaz(alanUid, gonderenUid, p, vaxt) {
    goruldu[String(alanUid)] = vaxt;
    if (!db) return;
    db.set(db.ref(db.rtdb, db.yol + '/' + alanUid + '/gul'), {
      kimden: gonderenUid || '',
      sekil: p.sekil,
      rx: p.rx,
      ry: p.ry,
      vaxt: vaxt
    }).catch(function (e) { console.warn('Gül: bazaya yazılmadı', e); });
  }

  function bazadanGoster(uid, g, deneme) {
    deneme = deneme || 0;
    var kime = avatarTap(uid);
    if (!kime) {
      if (deneme < 25) setTimeout(function () { bazadanGoster(uid, g, deneme + 1); }, 300);
      return;
    }
    if (goruldu[String(uid)] !== g.vaxt) return;
    var yas = Math.max(0, (serverVaxt() - g.vaxt) / 1000);
    var opt = {
      sekil: g.sekil,
      rx: g.rx,
      ry: g.ry
    };
    if (yas >= GUL.uçuşSaniye + 0.5) opt.oturmus = true;
    else opt.baslangic = yas;

    gulGonder(g.kimden || uid, uid, opt);
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      Object.keys(data).forEach(function (uid) {
        var g = data[uid] && data[uid].gul;
        if (!g || !g.vaxt) return;
        if (goruldu[uid] === g.vaxt) return;
        goruldu[uid] = g.vaxt;
        bazadanGoster(uid, g, 0);
      });
      // Oyunçu yer dəyişəndə və ya masadan çıxanda bazadan silinir -> hamıda silinsin
      Object.keys(goruldu).forEach(function (uid) {
        if (!(data[uid] && data[uid].gul)) {
          delete goruldu[uid];
          gulSilDerhal(uid);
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
      remove: m[2].remove,
      onValue: m[2].onValue,
      yol: 'masalar/' + m[1].MASA_NOMRESI + '/hediyyeYapisan'
    };
    dinle();
  }).catch(function (e) {
    console.warn('Gül: Firebase sinxronu qoşulmadı', e);
  });

  GUL.gonder = function (hedefOyuncu, opts) {
    var uid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
    if (!uid) return Promise.resolve();
    var say = (opts && opts.say) || 1;
    var gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();

    for (var i = 0; i < say; i++) {
      (function (n) {
        setTimeout(function () {
          var p = {
            sekil: tesaduficiIndex(),
            rx: rnd(GUL.yerMinX, GUL.yerMaxX),
            ry: rnd(GUL.yerMinY, GUL.yerMaxY)
          };
          var vaxt = serverVaxt();
          if (!(opts && opts.yalnizLokal)) yaz(uid, gonderenUid, p, vaxt);
          gulGonder(gonderenUid || uid, uid, p);
        }, n * 400);
      })(i);
    }
    return Promise.resolve();
  };

  GUL.goster = function (d) {
    if (!d || !d.alan) return Promise.resolve();
    return gulGonder(d.gonderen || d.alan, d.alan, { sekil: d.sekil, rx: d.rx, ry: d.ry });
  };

  function digeriniSar(h) {
    if (!h || h.id === 'gul' || h.__gulSarilmis || typeof h.gonder !== 'function') return h;
    if (GUL.solduranlar.indexOf(h.id) < 0 && h.sekilUstu !== true) return h;
    var orig = h.gonder;
    h.gonder = function (hedefOyuncu) {
      if (hedefOyuncu && hedefOyuncu.uid) {
        var u = String(hedefOyuncu.uid);
        gulSolsun(u, GUL.digerSolmaSaniye);
        if (db) {
          setTimeout(function () {
            db.remove(db.ref(db.rtdb, db.yol + '/' + u + '/gul')).catch(function () {});
          }, GUL.digerSolmaSaniye * 1000);
        }
      }
      return orig.apply(this, arguments);
    };
    h.__gulSarilmis = true;
    return h;
  }

  (window.HediyyelerBaza || []).forEach(digeriniSar);

  var origElave = window.HediyyeElaveEt;
  if (typeof origElave === 'function' && !origElave.__gulSarilmis) {
    window.HediyyeElaveEt = function (h) {
      digeriniSar(h);
      return origElave.apply(this, arguments);
    };
    window.HediyyeElaveEt.__gulSarilmis = true;
  }

  if (typeof window.HediyyeElaveEt === 'function') window.HediyyeElaveEt(GUL);

  window.GUL_HEDIYYE = GUL;
  window.gulGonder = gulGonder;
  window.gulSolsun = gulSolsun;
})();
