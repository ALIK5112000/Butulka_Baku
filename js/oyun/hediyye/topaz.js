/* topaz.js — "Topaz" hədiyyəsi
   • Masadakı bütün oyunçulara Firebase ilə canlı görünür
   • Oyunçu ortaya (.orta) çıxanda da, yerinə qayıdanda da topaz onun fotosunu izləyir
   • Oyunçu yer dəyişəndə və ya masadan çıxanda hamıda silinir
   • Çoxlu atılanda hamısı qalır, ən əvvəl atılandan başlayaraq tədricən solur
   • Opus, pomidor və ya gül atılanda topaz tədricən solur */
(function () {
  'use strict';

  var TOPAZ = {
    id: 'topaz',
    ad: 'Topaz',
    baha: 1,
    qiymet: 1,
    sira: 6,
    sekil: 'images/hediyye/topaz_dair_firuze.png',
    sekiller: [
      // dairə
      'images/hediyye/topaz_dair_benovse.png',
      'images/hediyye/topaz_dair_firuze.png',
      'images/hediyye/topaz_dair_mavi.png',
      'images/hediyye/topaz_dair_pembe.png',
      'images/hediyye/topaz_dair_qirmizi.png',
      'images/hediyye/topaz_dair_yasil.png',
      // romb
      'images/hediyye/topaz_romb_benovse.png',
      'images/hediyye/topaz_romb_firuze.png',
      'images/hediyye/topaz_romb_mavi.png',
      'images/hediyye/topaz_romb_pembe.png',
      'images/hediyye/topaz_romb_qirmizi.png',
      'images/hediyye/topaz_romb_yasil.png',
      // ürək
      'images/hediyye/topaz_urek_benovse.png',
      'images/hediyye/topaz_urek_firuze.png',
      'images/hediyye/topaz_urek_mavi.png',
      'images/hediyye/topaz_urek_pembe.png',
      'images/hediyye/topaz_urek_qirmizi.png',
      'images/hediyye/topaz_urek_yasil.png'
    ],
    sesAt: 'sesler/topaz.mp3',
    sesDus: 'sesler/topaz_dusme.mp3',

    uçuşSaniye: 4.9,
    olcu: 0.32,
    sonOlcuCarpani: 0.90,
    kicilmeBaslama: 3.2,
    kicilmeBitme: 4.5,

    yerMinX: 0.18, yerMaxX: 0.82,
    yerMinY: 0.18, yerMaxY: 0.82,

    maksQalan: 5,           // şəkildə eyni anda qalan maksimum topaz sayı (6-cı gələndə ən köhnə 1-ci solur)
    kohneSolmaSaniye: 1.8,  // ən köhnə topazın tədricən solma müddəti
    omurSaniye: 22,         // heç nə atılmasa belə hər topaz öz növbəsi ilə tədricən solur
    digerSolmaSaniye: 3.5,
    solduranlar: ['opus', 'pomidor', 'gul']
  };

  var sonSekil = -1;
  var db = null;
  var serverOfset = 0;
  var goruldu = {};       // açar -> true
  var qonmuslar = [];     // ekranda qonmuş topazları canlı izləmək üçün siyahı
  var izleRaf = 0;
  var gozleyenYazilar = [];

  function serverVaxt() { return Date.now() + serverOfset; }
  function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function tesaduficiIndex() {
    var n = TOPAZ.sekiller.length, i;
    if (n === 1) return 0;
    do { i = Math.floor(Math.random() * n); } while (i === sonSekil);
    sonSekil = i;
    return i;
  }
  TOPAZ.sekiller.forEach(function (s) { var im = new Image(); im.src = s; });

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

  // Qonmuş topazları oyunçu ortaya çıxanda / yerinə qayıdanda canlı izlət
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
      var son = r.width * TOPAZ.olcu * TOPAZ.sonOlcuCarpani;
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

  // Tək bir topaz elementini yavaşca soldurub silir
  function tekTopaziSoldur(el, saniye) {
    if (!el || el.__solur) return;
    el.__solur = true;
    saniye = saniye || TOPAZ.kohneSolmaSaniye;
    el.style.transition = 'opacity ' + saniye + 's linear';
    el.style.opacity = '0';
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, saniye * 1000 + 60);
  }

  // Bütün topazları ən əvvəl atılandan başlayaraq ardıcıl (pilləli) soldurur
  function topazSolsun(uid, saniye) {
    if (!uid) return;
    var s = String(uid);
    var list = document.querySelectorAll('.hediyye-topaz-qonmus[data-topaz-uid="' + s + '"]');
    var novbe = 0;
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.__solur) continue;
      (function (target, gecikme) {
        setTimeout(function () {
          tekTopaziSoldur(target, saniye || TOPAZ.kohneSolmaSaniye);
        }, gecikme);
      })(el, novbe * 350);
      novbe++;
    }
  }

  // Yalnız limit (maksQalan) aşanda ən əvvəl atılan topazı tədricən soldurur
  function enKohneTopaziSoldur(uid) {
    if (!uid) return;
    var s = String(uid);
    var aktivler = [];
    var list = document.querySelectorAll('.hediyye-topaz-qonmus[data-topaz-uid="' + s + '"]');
    for (var i = 0; i < list.length; i++) {
      if (!list[i].__solur) aktivler.push(list[i]);
    }
    while (aktivler.length > TOPAZ.maksQalan) {
      var enKohne = aktivler.shift();
      tekTopaziSoldur(enKohne, TOPAZ.kohneSolmaSaniye);
    }
  }

  function topazSilDerhal(uid) {
    if (!uid) return;
    var s = String(uid);
    var list = document.querySelectorAll('.hediyye-topaz-qonmus[data-topaz-uid="' + s + '"]');
    for (var i = 0; i < list.length; i++) {
      if (list[i].parentNode) list[i].parentNode.removeChild(list[i]);
    }
  }

  function topazGonder(gonderen, alan, opts) {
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
      var sekil = TOPAZ.sekiller[sekilIdx] || TOPAZ.sekil;
      var boyuk = (a0.w || 80) * TOPAZ.olcu;
      var rx = (opts.rx != null) ? opts.rx : rnd(TOPAZ.yerMinX, TOPAZ.yerMaxX);
      var ry = (opts.ry != null) ? opts.ry : rnd(TOPAZ.yerMinY, TOPAZ.yerMaxY);

      function hedef() {
        var a = merkez(alanHazirki());
        return { x: a.r.left + a.w * rx, y: a.r.top + a.h * ry, a: a };
      }

      function qon(sessiz) {
        var h = hedef();

        var son = (h.a.w || 80) * TOPAZ.olcu * TOPAZ.sonOlcuCarpani;
        var yer = document.createElement('img');
        yer.className = 'hediyye-topaz-qonmus';
        if (alanUid) {
          yer.setAttribute('data-topaz-uid', alanUid);
          yer.setAttribute('data-yapisan-uid', alanUid);
        }
        yer.src = sekil;
        yer.alt = '';
        yer.draggable = false;
        yer.style.cssText =
          'position:fixed;pointer-events:none;z-index:45;object-fit:contain;' +
          'width:' + son + 'px;height:' + son + 'px;' +
          'left:' + h.x + 'px;top:' + h.y + 'px;' +
          'transform:translate(-50%,-50%);opacity:1;';
        document.body.appendChild(yer);

        if (alanUid) {
          izlemeyeElaveEt(yer, alanUid, rx, ry);
          enKohneTopaziSoldur(alanUid);
          // Şəkildəki başqa növ hədiyyələri (pomidor, gül, öpüş və s.) tədricən soldur
          if (window.SekilHediyyeSolsun) {
            document.querySelectorAll('[data-yapisan-uid="' + String(alanUid) + '"]:not(.hediyye-topaz-qonmus)').forEach(function (el, idx) {
              if (el.__solur) return;
              el.__solur = true;
              setTimeout(function () {
                el.style.transition = 'opacity 2.5s linear';
                el.style.opacity = '0';
                setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2560);
              }, idx * 350);
            });
          }
        }

        // Hər topaz öz növbəsi ilə ömrü bitəndə tədricən solsun
        setTimeout(function () {
          tekTopaziSoldur(yer, TOPAZ.kohneSolmaSaniye);
        }, TOPAZ.omurSaniye * 1000);

        if (!sessiz) sesCal(TOPAZ.sesDus);
        resolve();
      }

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

      sesCal(TOPAZ.sesAt);

      var t0 = null;
      var dur = TOPAZ.uçuşSaniye * 1000;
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
        var k = clamp((s - TOPAZ.kicilmeBaslama) / (TOPAZ.kicilmeBitme - TOPAZ.kicilmeBaslama), 0, 1);
        var scale = 1 - (1 - TOPAZ.sonOlcuCarpani) * k;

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
  function yaz(alanUid, gonderenUid, p, paketId) {
    var uidStr = String(alanUid);
    var acar = uidStr + '_' + paketId;
    goruldu[acar] = true;

    if (!db) {
      gozleyenYazilar.push({ alanUid: uidStr, gonderenUid: gonderenUid, p: p, paketId: paketId });
      return;
    }

    var itemRef = db.ref(db.rtdb, db.yol + '/' + uidStr + '/topaz/' + paketId);
    db.set(itemRef, {
      id: paketId,
      kimden: gonderenUid ? String(gonderenUid) : '',
      sekil: p.sekil,
      rx: p.rx,
      ry: p.ry,
      vaxt: db.serverTimestamp()
    }).catch(function (e) { console.warn('Topaz: bazaya yazılmadı', e); });

    setTimeout(function () {
      if (db) db.remove(itemRef).catch(function () {});
    }, (TOPAZ.omurSaniye + TOPAZ.kohneSolmaSaniye + 2) * 1000);
  }

  function bazadanGoster(uid, paketId, g, deneme) {
    deneme = deneme || 0;
    var uidStr = String(uid);
    var kime = avatarTap(uidStr);
    if (!kime) {
      if (deneme < 25) setTimeout(function () { bazadanGoster(uidStr, paketId, g, deneme + 1); }, 300);
      return;
    }

    var yas = typeof g.vaxt === 'number' ? Math.max(0, (serverVaxt() - g.vaxt) / 1000) : 0;
    if (yas >= TOPAZ.omurSaniye) return;

    var opt = {
      sekil: g.sekil,
      rx: g.rx,
      ry: g.ry
    };
    if (yas >= TOPAZ.uçuşSaniye + 0.5) opt.oturmus = true;
    else opt.baslangic = yas;

    topazGonder(g.kimden || uidStr, uidStr, opt);
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      var aktivUidler = {};

      Object.keys(data).forEach(function (uid) {
        var topazNode = data[uid] && data[uid].topaz;
        if (!topazNode) return;
        aktivUidler[uid] = true;

        // Köhnə tək-obyekt formatı ilə uyğunluq
        if (topazNode.vaxt) {
          var tekAcar = uid + '_' + (topazNode.id || topazNode.vaxt);
          if (!goruldu[tekAcar]) {
            goruldu[tekAcar] = true;
            bazadanGoster(uid, topazNode.id || topazNode.vaxt, topazNode, 0);
          }
          return;
        }

        // Çoxlu topaz siyahısı (xronoloji ardıcıllıqla)
        var paketler = Object.keys(topazNode).sort();
        paketler.forEach(function (paketId) {
          var g = topazNode[paketId];
          if (!g || !g.vaxt) return;
          var acar = uid + '_' + paketId;
          if (goruldu[acar]) return;
          goruldu[acar] = true;
          bazadanGoster(uid, paketId, g, 0);
        });
      });

      // Oyunçu yer dəyişəndə və ya masadan çıxanda bazadan silinir -> hamıda silinsin
      Object.keys(goruldu).forEach(function (acar) {
        var uid = acar.split('_')[0];
        if (!aktivUidler[uid]) {
          delete goruldu[acar];
          topazSilDerhal(uid);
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
      serverTimestamp: m[2].serverTimestamp,
      yol: 'masalar/' + m[1].MASA_NOMRESI + '/hediyyeYapisan'
    };
    dinle();

    while (gozleyenYazilar.length > 0) {
      var item = gozleyenYazilar.shift();
      yaz(item.alanUid, item.gonderenUid, item.p, item.paketId);
    }
  }).catch(function (e) {
    console.warn('Topaz: Firebase sinxronu qoşulmadı', e);
  });

  TOPAZ.gonder = function (hedefOyuncu, opts) {
    var uid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
    if (!uid) return Promise.resolve();
    var say = (opts && opts.say) || 1;
    var gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();

    for (var i = 0; i < say; i++) {
      (function (n) {
        setTimeout(function () {
          var p = {
            sekil: tesaduficiIndex(),
            rx: rnd(TOPAZ.yerMinX, TOPAZ.yerMaxX),
            ry: rnd(TOPAZ.yerMinY, TOPAZ.yerMaxY)
          };
          var paketId = Date.now() + '_' + n + '_' + Math.random().toString(36).slice(2, 6);
          if (!(opts && opts.yalnizLokal)) yaz(uid, gonderenUid, p, paketId);
          topazGonder(gonderenUid || uid, uid, p);
        }, n * 400);
      })(i);
    }
    return Promise.resolve();
  };

  TOPAZ.goster = function (d) {
    if (!d || !d.alan) return Promise.resolve();
    return topazGonder(d.gonderen || d.alan, d.alan, { sekil: d.sekil, rx: d.rx, ry: d.ry });
  };

  // Opus / pomidor / gül atılanda topaz solsun
  function digeriniSar(h) {
    if (!h || h.id === 'topaz' || h.__topazSarilmis || typeof h.gonder !== 'function') return h;
    if (TOPAZ.solduranlar.indexOf(h.id) < 0 && h.sekilUstu !== true) return h;
    var orig = h.gonder;
    h.gonder = function (hedefOyuncu) {
      if (hedefOyuncu && hedefOyuncu.uid) {
        var u = String(hedefOyuncu.uid);
        topazSolsun(u, TOPAZ.digerSolmaSaniye);
        if (db) {
          setTimeout(function () {
            db.remove(db.ref(db.rtdb, db.yol + '/' + u + '/topaz')).catch(function () {});
          }, (TOPAZ.digerSolmaSaniye + 1) * 1000);
        }
      }
      return orig.apply(this, arguments);
    };
    h.__topazSarilmis = true;
    return h;
  }

  (window.HediyyelerBaza || []).forEach(digeriniSar);

  var origElave = window.HediyyeElaveEt;
  if (typeof origElave === 'function' && !origElave.__topazSarilmis) {
    window.HediyyeElaveEt = function (h) {
      digeriniSar(h);
      return origElave.apply(this, arguments);
    };
    window.HediyyeElaveEt.__topazSarilmis = true;
  }

  if (typeof window.HediyyeElaveEt === 'function') window.HediyyeElaveEt(TOPAZ);

  window.TOPAZ_HEDIYYE = TOPAZ;
  window.topazGonder = topazGonder;
  window.topazSolsun = topazSolsun;
})();
